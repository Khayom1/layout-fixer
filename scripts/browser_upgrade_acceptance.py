#!/usr/bin/env python3
"""Real staged service-worker upgrade from an exact previous shell, loopback only."""
import argparse
import functools
import hashlib
import http.server
from pathlib import Path
import shutil
import tempfile
import threading
from browser_acceptance import Driver, Handler, verify, wait_for

SHELL=("index.html","app.js","layout_fixer_detection.js","manifest.webmanifest",
       "sw.js","assets/icon.svg","assets/layout-fixer-hero.svg")
LEGACY="layout-fixer-v4-3"
REVISION="6"


def copy_shell(root,app):
    for name in SHELL:
        target=app/name
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(root/name,target)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def digest(driver,url,cache_name=None):
    return driver.call("POST","/execute/async",{"script":"""
        const [url,cacheName]=arguments,done=arguments[arguments.length-1];
        (async()=>{
          const r=cacheName ? await (await caches.open(cacheName)).match(url) : await fetch(url);
          if(!r || !r.ok){done(null);return;}
          const bytes=await r.arrayBuffer();
          const value=await crypto.subtle.digest('SHA-256',bytes);
          done([...new Uint8Array(value)].map(x=>x.toString(16).padStart(2,'0')).join(''));
        })().catch(e=>done(null));
    ""","args":[url,cache_name]})


def register_update(driver):
    # Install observer before asking the browser itself to check for a changed worker.
    result=driver.call("POST","/execute/async",{"script":"""
        const done=arguments[arguments.length-1];
        (async()=>{
          const reg=await navigator.serviceWorker.getRegistration();
          window.fixtureStates=[];
          reg.addEventListener('updatefound',()=>{
            const installing=reg.installing;
            if(!installing)return;
            window.fixtureStates.push(installing.state);
            installing.addEventListener('statechange',()=>window.fixtureStates.push(installing.state));
          },{once:true});
          try{await reg.update();done(true);}catch(e){done(String(e));}
        })().catch(e=>done(String(e)));
    ""","args":[]})
    print("Explicit service worker update:",result,flush=True)


def run(previous,root):
    verify(sha(previous/"sw.js")!=sha(root/"sw.js"),"previous and candidate workers differ")
    verify('layout-fixer-v4-3' in (previous/"sw.js").read_text() and
           'SHELL_REVISION = "6"' in (root/"sw.js").read_text(),"exact legacy and new revision")
    verify(sha(previous/"app.js")!=sha(root/"app.js"),"composed editor assets differ")
    with tempfile.TemporaryDirectory(prefix="layout-upgrade-") as temporary:
        work=Path(temporary);site=work/"site";app=site/"app"
        app.mkdir(parents=True);(work/"downloads").mkdir()
        copy_shell(previous,app)
        (site/"neutral.html").write_text("<!doctype html><title>Neutral fixture</title>",encoding="utf-8")
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=site))
        server.drop_connections=False;server.dropped_paths=[]
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        origin=f"http://127.0.0.1:{server.server_port}"
        driver=None
        try:
            driver=Driver(work)
            driver.call("POST","/goog/cdp/execute",{"cmd":"Network.enable","params":{}})
            driver.call("POST","/goog/cdp/execute",{"cmd":"Network.setCacheDisabled","params":{"cacheDisabled":True}})
            driver.goto(origin+"/app/index.html")
            verify(driver.call("POST","/execute/async",{"script":"const done=arguments[arguments.length-1];navigator.serviceWorker.ready.then(r=>done(!!r.active));","args":[]}),
                   "previous legacy service worker active")
            if not driver.js("return !!navigator.serviceWorker.controller"):
                driver.goto(origin+"/app/index.html")
            wait_for(lambda:driver.js("return !!navigator.serviceWorker.controller"),"legacy controlled tab")
            app_url=origin+"/app/app.js";index_url=origin+"/app/index.html"
            verify(digest(driver,app_url,LEGACY)==sha(previous/"app.js"),"previous cached app exact bytes")
            verify(digest(driver,app_url)==sha(previous/"app.js"),"previous controller serves its original app")
            old_handle=driver.call("GET","/window")
            new_cache=driver.js("return 'layout-fixer-shell:'+encodeURIComponent(new URL('./',location.href).href)+':6'")

            # Attempt upgrade with one missing precache asset. Keep the old tab open.
            copy_shell(root,app)
            missing=app/"assets/layout-fixer-hero.svg"
            missing.unlink()
            register_update(driver)
            wait_for(lambda:driver.js("return (window.fixtureStates||[]).includes('redundant')"),"failed install becomes redundant",seconds=20)
            verify(driver.call("POST","/execute/async",{"script":"""
                const done=arguments[arguments.length-1];navigator.serviceWorker.getRegistration()
                 .then(r=>done(!!r.active&&!r.installing&&!r.waiting));
            ""","args":[]}),"failed precache leaves previous active worker and no waiting worker")
            verify(digest(driver,app_url)==sha(previous/"app.js"),"failed install retains previous working app")
            verify(driver.call("POST","/execute/async",{"script":"""
                const done=arguments[arguments.length-1],name=arguments[0];
                (async()=>{if(!await caches.has(name)){done(true);return;}
                  done((await (await caches.open(name)).keys()).length===0)})().catch(()=>done(false));
            ""","args":[new_cache]}),"failed precache never exposes partial candidate assets")

            shutil.copyfile(root/"assets/layout-fixer-hero.svg",missing)
            register_update(driver)
            wait_for(lambda:driver.call("POST","/execute/async",{"script":"""
                const done=arguments[arguments.length-1];navigator.serviceWorker.getRegistration()
                  .then(r=>done(!!r.waiting&&r.waiting.state==='installed'));
            ""","args":[]}),"complete candidate waits while old tab is controlled",seconds=25)
            verify(digest(driver,app_url,new_cache)==sha(root/"app.js") and
                   digest(driver,index_url,new_cache)==sha(root/"index.html"),"waiting candidate contains exact new app and HTML")
            verify(digest(driver,app_url)==sha(previous/"app.js"),"old controlled tab still serves old app")

            # A neutral tab keeps the browser open but cannot keep the app worker active.
            neutral=driver.call("POST","/window/new",{"type":"tab"})["handle"]
            driver.call("POST","/window",{"handle":neutral});driver.goto(origin+"/neutral.html")
            verify(driver.js("return !navigator.serviceWorker.controller"),"neutral tab is outside service-worker scope")
            driver.call("POST","/window",{"handle":old_handle});driver.call("DELETE","/window")
            driver.call("POST","/window",{"handle":neutral})
            wait_for(lambda:driver.call("POST","/execute/async",{"script":"""
                const done=arguments[arguments.length-1];navigator.serviceWorker.getRegistration('/app/')
                  .then(r=>done(!!r.active&&r.active.state==='activated'&&!r.waiting&&!r.installing));
            ""","args":[]}),"new worker activates after last old controlled tab closes",seconds=25)
            driver.goto(index_url)
            wait_for(lambda:driver.js("return !!navigator.serviceWorker.controller"),"new controlled tab")
            verify(digest(driver,app_url)==sha(root/"app.js") and digest(driver,index_url)==sha(root/"index.html"),
                   "new controlled tab serves exact coherent candidate app and HTML")
            verify(driver.js("return !!document.getElementById('reviewControls') && !document.getElementById('reviewControls').hidden"),
                   "new composed editor review controls load")
            verify(driver.call("POST","/execute/async",{"script":"const done=arguments[arguments.length-1];caches.has(arguments[0]).then(done);","args":[LEGACY]}),"unscoped legacy cache left intact")
            # Same-worker negative control: change origin shell bytes, not worker bytes.
            with (app/"index.html").open("a",encoding="utf-8") as f:
                f.write("\n<!-- isolated changed origin; unchanged worker -->\n")
            verify(sha(app/"index.html")!=sha(root/"index.html"),"negative control changes origin HTML only")
            verify(digest(driver,index_url)==sha(root/"index.html"),"unchanged worker does not mix new origin HTML into pinned cache")
        finally:
            if driver:driver.close()
            server.shutdown();server.server_close();thread.join(timeout=5)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--previous-root",type=Path,required=True)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    args=parser.parse_args()
    run(args.previous_root.resolve(),args.root.resolve())
