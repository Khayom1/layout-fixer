#!/usr/bin/env python3
"""Disposable native browser acceptance, local synthetic bytes only. Not executed in this sandbox."""
import argparse
import functools
import hashlib
import http.server
import json
import shutil
import re
import socket
import tempfile
import threading
import time
from pathlib import Path
from chromium_fixture import Driver, wait_for, verify

ROOT=Path(__file__).resolve().parents[1]
SHELL_SOURCE=(ROOT/"sw.js").read_text()
CURRENT_REVISION=re.search(r'^const SHELL_REVISION = "([a-z0-9-]+)";$',SHELL_SOURCE,re.MULTILINE).group(1)
RETIRED_REVISIONS=json.loads(re.search(r'^const RETIRED_REVISIONS = (\[.*?\]);$',SHELL_SOURCE,re.MULTILINE).group(1))
assert CURRENT_REVISION not in RETIRED_REVISIONS
PINS=json.loads(re.search(r"const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map",SHELL_SOURCE).group(1))
LEGACY_FILES=("index.html","app.js","layout_fixer_detection.js","manifest.webmanifest","sw.js","assets/icon.svg","assets/layout-fixer-hero.svg")
NEW_FILES=tuple(dict.fromkeys([path[2:] or "index.html" for path in PINS]+["sw.js"]))
assert len(PINS)==12 and len(NEW_FILES)==12
WORKER=next(x[2:] for x in PINS if "lossless-worker." in x)
PANEL=next(x[2:] for x in PINS if "lossless-panel." in x)
PROFILE=next(x[2:] for x in PINS if "physical-panel." in x)
def copy_shell(src,dst,files):
    for filename in files:
        target=dst/filename
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src/filename,target)
def sha(data):return hashlib.sha256(data).hexdigest()
def async_js(driver,script,*args):
    return driver.call("POST","/execute/async",{"script":script,"args":args})
def controlled(driver):
    return driver.js("return !!navigator.serviceWorker.controller")
def install_states(driver):
    return driver.js("return window.fixtureStates||[]")
def update(driver):
    return async_js(driver,"""
    const done=arguments[arguments.length-1];
    (async()=>{
      const reg=await navigator.serviceWorker.getRegistration();
      window.fixtureStates=[];
      reg.addEventListener('updatefound',()=>{
        const installing=reg.installing;if(!installing)return;
        window.fixtureStates.push(installing.state);
        installing.addEventListener('statechange',()=>window.fixtureStates.push(installing.state));
      },{once:true});
      try{await reg.update();done(true);}catch(e){done(String(e));}
    })().catch(e=>done(String(e)));
    """)
def read_cache_digest(driver,url,cache):
    return async_js(driver,"""
    const [url,cache]=arguments,done=arguments[arguments.length-1];
    (async()=>{const r=await (await caches.open(cache)).match(url);
      if(!r||!r.ok)return done(null);
      const hash=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());
      done([...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join(''));
    })().catch(()=>done(null));
    """,url,cache)
def choose_profile_file(driver,path):
    # WebDriver's file assignment dispatches change without a user opening
    # the platform picker. Arm the actual current HTML input with synthetic
    # activation and prevent only the native dialog in this disposable test.
    driver.js("""const e=document.querySelector('#physicalProfileFile');
      e.addEventListener('click',event=>event.preventDefault(),{once:true});
      e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));""")
    driver.type_keys("#physicalProfileFile",str(path))
def arm_lossless_file(driver):
    # WebDriver assigns a real File without opening the OS chooser; arm the
    # actual current input and suppress only the native dialog in this test.
    driver.js("""const e=document.querySelector('#losslessFile');
      e.addEventListener('click',event=>event.preventDefault(),{once:true});
      e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));""")
def choose_file(driver,path):
    arm_lossless_file(driver)
    driver.type_keys("#losslessFile",str(path))
    verify(driver.js("return !document.querySelector('#losslessStart').disabled"),"armed native File assignment")
def convert_download(driver,work,filename,expected):
    driver.click("#losslessStart")
    wait_for(lambda:driver.js("return !document.querySelector('#losslessDownload').disabled"),"worker output ready")
    verify(not (work/"downloads"/filename).exists(),"no automatic download before explicit click")
    driver.click("#losslessDownload")
    out=work/"downloads"/filename
    wait_for(lambda:out.exists() and not list((work/"downloads").glob("*.crdownload")),"native completed browser download")
    verify(out.read_bytes()==expected,"native downloaded exact bytes")
    return out

class Handler(http.server.SimpleHTTPRequestHandler):
    fault=None
    def do_GET(self):
        # Only the disposable local app.js is touched; exact file bytes with
        # deliberately invalid metadata or a same-origin redirect.
        if self.path.split("?",1)[0]=="/app/app.js" and self.fault:
            if self.fault=="redirect":
                self.send_response(302);self.send_header("Location","/app/layout_fixer_detection.js")
                self.send_header("Content-Length","0");self.end_headers();return
            body=(ROOT/"app.js").read_bytes()
            self.send_response(206 if self.fault=="partial" else 200)
            self.send_header("Content-Type","text/html" if self.fault=="mime" else "text/javascript")
            self.send_header("Content-Length",str(len(body)));self.end_headers();self.wfile.write(body);return
        super().do_GET()
    def log_message(self,*args):pass
    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        super().end_headers()

LANG_KEY="layout-fixer-interface-language-v1"
LOCALES={
    "en":("Interface language","Lossless Tajik files","Open physical keyboard preview","Physical keyboard preview"),
    "ru":("Язык интерфейса","Файлы на таджикском без потерь","Открыть предпросмотр раскладки","Физическая раскладка: предпросмотр"),
    "tg":("Забони интерфейс","Файлҳои тоҷикӣ бе талаф","Кушодани пешнамоиши клавиатура","Пешнамоиши тарҳи физикии клавиатура"),
}
def choose_language(driver,lang):
    driver.js("const el=document.querySelector('#uiLang');el.value=arguments[0];el.dispatchEvent(new Event('change'));",lang)
def assert_language(driver,lang):
    expected=[lang,lang,*LOCALES[lang][:3]]
    wait_for(lambda:driver.js("return [document.documentElement.lang,document.querySelector('#uiLang').value, document.querySelector('#uiLang').getAttribute('aria-label'), document.querySelector('#losslessFileTitle').textContent,document.querySelector('#openPhysicalPanel').textContent]")==expected,f"localized app and lazy panels: {lang}")
    verify(driver.js("return document.querySelector('#auto').getAttribute('aria-pressed')==='true' && document.querySelector('#historyMode').value==='off'"),"AUTO and Off history unchanged")
    marker={"en":"exact UTF-8 bytes","ru":"точных байтов UTF-8","tg":"байтҳои дақиқи UTF-8"}[lang]
    verify(driver.js("""const help=document.querySelector('#ordinaryTxtHelp');
      return !!help && help.getClientRects().length>0 && ['CRLF','CR','LF','BOM','LF-TJ1',arguments[0]].every(x=>help.textContent.includes(x))
      && ['#importBtn','#downloadBtn'].every(id=>document.querySelector(id).getAttribute('aria-describedby')===help.id)""",marker),"localized ordinary TXT byte boundary "+lang)

def run(previous,legacy,upgrade_only,previous_main=False,previous_p30=False):
    for key,digest in PINS.items():
        verify(sha((ROOT/(key[2:] or "index.html")).read_bytes())==digest,"candidate digest "+key)
    old_source=(previous/"sw.js").read_text()
    if previous_main or previous_p30:
        old_revision="prototype-30-clear-confirm" if previous_p30 else "prototype-15-recovered"
        old_worker_blob="e9934ae663b99d3096339df51b70ab8563e4bf31" if previous_p30 else "f622a58adbf5f3c433324375db947a64b22fbfd2"
        verify(not legacy and not (previous_main and previous_p30) and ('SHELL_REVISION = "'+old_revision+'"') in old_source,"exact pinned predecessor worker revision")
        verify(hashlib.sha1(b"blob "+str(len((previous/"sw.js").read_bytes())).encode()+b"\0"+(previous/"sw.js").read_bytes()).hexdigest()==old_worker_blob,"exact pinned predecessor worker bytes")
        old_pins=json.loads(re.search(r"const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map",old_source).group(1))
        old_files=tuple(dict.fromkeys([path[2:] or "index.html" for path in old_pins]+["sw.js"]))
        verify(len(old_pins)==11 and len(old_files)==11,"pinned predecessor shell closure")
        for path,digest in old_pins.items():
            verify(sha((previous/(path[2:] or "index.html")).read_bytes())==digest,"pinned predecessor exact digest "+path)
    else:
        verify(("layout-fixer-v4-3" in old_source) if legacy else ('SHELL_REVISION = "6"' in old_source),"expected previous worker")
        old_files=LEGACY_FILES
        old_revision="6"
    if previous_p30:
        verify(sha((previous/"index.html").read_bytes())!=PINS["./index.html"],"previous P30 HTML differs from candidate")
    else:
        verify(sha((previous/"app.js").read_bytes())!=PINS["./app.js"],"previous app differs from candidate")
    with tempfile.TemporaryDirectory(prefix="layout-file-native-") as tmp:
        work=Path(tmp);site=work/"site";app=site/"app";app.mkdir(parents=True);(work/"downloads").mkdir()
        copy_shell(previous,app,old_files)
        (site/"neutral.html").write_text("<!doctype html><title>Neutral</title>",encoding="utf-8")
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=site))
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        origin=f"http://127.0.0.1:{server.server_port}";url=origin+"/app/index.html"
        driver=None;server_stopped=False
        try:
            driver=Driver(work);driver.goto(url)
            verify(async_js(driver,"const done=arguments[arguments.length-1];navigator.serviceWorker.ready.then(r=>done(!!r.active));"),"old worker ready")
            if not controlled(driver):driver.goto(url)
            wait_for(lambda:controlled(driver),"old controller")
            old_cache="layout-fixer-v4-3" if legacy else driver.js("return 'layout-fixer-shell:'+encodeURIComponent(new URL('./',location.href).href)+':'+arguments[0]",old_revision)
            verify(CURRENT_REVISION!=old_revision,"candidate revision differs from predecessor")
            new_cache=driver.js("return 'layout-fixer-shell:'+encodeURIComponent(new URL('./',location.href).href)+':'+arguments[0]",CURRENT_REVISION)
            verify(new_cache!=old_cache and new_cache.endswith(":"+CURRENT_REVISION),"candidate cache key derives from exact worker revision")
            old_hash=sha((previous/"index.html").read_bytes())
            verify(read_cache_digest(driver,url,old_cache)==old_hash,"old shell exact")
            if previous_main or previous_p30:
                for path,digest in old_pins.items():
                    verify(read_cache_digest(driver,origin+"/app/"+path[2:],old_cache)==digest,"old pinned cache exact "+path)
            copy_shell(ROOT,app,NEW_FILES)
            # A missing entry and wrong HTTP 200 bodies must each fail independently.
            missing=app/"assets/layout-fixer-hero.svg"
            missing.unlink()
            update(driver)
            wait_for(lambda:"redundant" in install_states(driver),"missing asset install rejected")
            wait_for(lambda:async_js(driver,"const [key]=arguments,done=arguments[arguments.length-1];caches.keys().then(k=>done(!k.includes(key)));",new_cache),"missing asset cache removed")
            verify(read_cache_digest(driver,url,old_cache)==old_hash,"old revision retained after missing asset")
            shutil.copyfile(ROOT/"assets/layout-fixer-hero.svg",missing)
            # Reject actual previous-release bytes and unrelated HTTP 200 profile body.
            changed_entry="index.html" if previous_p30 else "app.js"
            wrong_responses=[(changed_entry,(previous/changed_entry).read_bytes()),(PROFILE,b"<!doctype html><title>wrong asset</title>")]
            if previous_p30:
                old_panel=next(path[2:] for path in old_pins if "physical-panel." in path)
                old_loader=next(path[2:] for path in old_pins if "physical-loader." in path)
                new_loader=next(path[2:] for path in PINS if "physical-loader." in path)
                # A valid prior-release bundle/loader is still invalid under the
                # current immutable URL. Preserve the old active graph on failure.
                verify(old_panel!=PROFILE and old_loader!=new_loader,"new physical bundle and loader have distinct immutable names")
                wrong_responses.extend([(PROFILE,(previous/old_panel).read_bytes()),(new_loader,(previous/old_loader).read_bytes())])
                # P32 was never released. Its exact local immutable assets
                # are retained; reconstruct its entry by the single known
                # loader-name change and verify the historical local digest.
                p32_panel="physical-panel.0e9df4f316ca3e27.js"
                p32_loader="physical-loader.a8d07af413ca20ad.js"
                p34_panel="lossless-panel.879304d4153fccde.js"
                p41_html=(ROOT/"tests/fixtures/p41-index.html").read_bytes()
                verify(sha(p41_html)=="d7851c0f2682252ea34ef60eb1f428d6f2fa0fb05c670329f83a095fe87da925","exact unpublished P41 HTML fixture")
                wrong_responses.append(("index.html",p41_html))
                p40_html=(ROOT/"tests/fixtures/p40-index.html").read_bytes()
                verify(sha(p40_html)=="5d478c398bff442bc330c572f5d06654c356771d0f572c67cd09a49fc52d0a9e","exact unpublished P40 HTML fixture")
                wrong_responses.append(("index.html",p40_html))
                p39_html=(ROOT/"tests/fixtures/p39-index.html").read_bytes()
                verify(sha(p39_html)=="d85527c49ba5543b163d82ecab1b879eabec52799aa4f498fd1605ac96d6f906","exact unpublished P39 HTML fixture")
                wrong_responses.append(("index.html",p39_html))
                p38_html=(ROOT/"tests/fixtures/p38-index.html").read_bytes()
                verify(sha(p38_html)=="b3f7ff7dba93350690f10138a03f4520215c70c2f98ef78176531789288e40c2","exact unpublished P38 HTML fixture")
                p38_panel="physical-panel.2dae670f5e6cf010.js"
                p38_loader="physical-loader.69e5a6ea45f3aa0b.js"
                verify(sha((ROOT/p38_panel).read_bytes())=="2dae670f5e6cf0109615d8cfd967827a461b8b9f7ab8c9e11e0d1cd2783fd7c9","exact P38 panel fixture")
                verify(sha((ROOT/p38_loader).read_bytes())=="69e5a6ea45f3aa0ba6aeac7f3a60c864c6e0943e29728a0580314729e219a253","exact P38 loader fixture")
                wrong_responses.extend([("index.html",p38_html),(PROFILE,(ROOT/p38_panel).read_bytes()),(new_loader,(ROOT/p38_loader).read_bytes())])
                p34_html=p38_html.replace(PANEL.encode(),p34_panel.encode())
                verify(sha(p34_html)=="2dc9543a69f210670685d7180fdc5dac82a9fce403f08117ea171ea034feff3e","exact local P34 entry reconstructed")
                verify(sha((ROOT/p34_panel).read_bytes())=="879304d4153fccdedb48d807b5100332c35904f1c08175803c01b2935107ce78","exact retained P34 lossless panel")
                verify(PANEL!=p34_panel,"new lossless immutable URL differs")
                wrong_responses.extend([("index.html",p34_html),(PANEL,(ROOT/p34_panel).read_bytes())])
                p32_html=p34_html.replace(p38_loader.encode(),p32_loader.encode())
                verify(sha(p32_html)=="bdddcf5ee7857d7c03186d657081e6b2fb364745ac502865e3d0aeaf8448c1b9","exact local P32 entry reconstructed")
                verify(sha((ROOT/p32_panel).read_bytes())=="0e9df4f316ca3e2721e0b4a567c52b96f60327f2b4c6fc34c62bd1d6f9d30c30","exact retained P32 panel")
                verify(sha((ROOT/p32_loader).read_bytes())=="a8d07af413ca20adcbcae06bcc8c2f7007bacd827035c4420d3d4193d6782638","exact retained P32 loader")
                wrong_responses.extend([("index.html",p32_html),(PROFILE,(ROOT/p32_panel).read_bytes()),(new_loader,(ROOT/p32_loader).read_bytes())])
                p33_app=(ROOT/"tests/fixtures/p33-app.js").read_bytes()
                verify(sha(p33_app)=="5c1b02028a5d1cd71962debb77cf449b72c89e9ab5820514af9c6dd16efa9839","exact unpublished P33 app fixture")
                wrong_responses.append(("app.js",p33_app))
                p35_app=(ROOT/"tests/fixtures/p35-app.js").read_bytes()
                verify(sha(p35_app)=="b917f45235aef36610845e148a6d90303bf3da974cda71896737a465a0942e4f","exact unpublished P35 app fixture")
                verify(sha(p35_app)!=PINS["./app.js"],"P35 app differs from current app")
                wrong_responses.append(("app.js",p35_app))
                p36_app=(ROOT/"tests/fixtures/p36-app.js").read_bytes()
                p36_manifest=(ROOT/"tests/fixtures/p36-manifest.webmanifest").read_bytes()
                verify(sha(p36_app)=="55d35294b884b31793544766c303f1c624c50d07f6fc54c555a54764e8fb8b3d","exact unpublished P36 app fixture")
                verify(sha(p36_manifest)=="6bb5aeb367d9b4ecf20cb7b1c5ee9823a52d28f24f09d2cbefd6042d84445489","exact unpublished P36 manifest fixture")
                verify(sha(p36_app)!=PINS["./app.js"] and sha(p36_manifest)!=PINS["./manifest.webmanifest"],"P36 app/manifest differ from successor")
                wrong_responses.extend([("app.js",p36_app),("manifest.webmanifest",p36_manifest),("assets/icon-maskable.62549ebe808aa271.svg",(ROOT/"assets/icon.svg").read_bytes())])
                p37_app=(ROOT/"tests/fixtures/p37-app.js").read_bytes()
                verify(sha(p37_app)=="6de22fdc8c6037a339696cf3ffa10f89da1daa98dfb8923c131dccb3cefa79fe","exact unpublished P37 app fixture")
                verify(sha(p37_app)!=PINS["./app.js"],"P37 app differs from successor")
                wrong_responses.append(("app.js",p37_app))
            for filename,wrong in wrong_responses:
                (app/filename).write_bytes(wrong)
                update(driver)
                wait_for(lambda:"redundant" in install_states(driver),"wrong HTTP200 install rejected: "+filename)
                wait_for(lambda:async_js(driver,"const [key]=arguments,done=arguments[arguments.length-1];caches.keys().then(k=>done(!k.includes(key)));",new_cache),"failed cache removed")
                verify(read_cache_digest(driver,url,old_cache)==old_hash,"old revision retained")
                shutil.copyfile(ROOT/filename,app/filename)
            for fault in ("partial","mime","redirect"):
                Handler.fault=fault
                try:
                    update(driver)
                    wait_for(lambda:"redundant" in install_states(driver),"incorrect response metadata rejected: "+fault)
                    wait_for(lambda:async_js(driver,"const [key]=arguments,done=arguments[arguments.length-1];caches.keys().then(k=>done(!k.includes(key)));",new_cache),"metadata-failed cache removed")
                    verify(read_cache_digest(driver,url,old_cache)==old_hash,"old revision retained after metadata rejection")
                finally: Handler.fault=None
            update(driver)
            wait_for(lambda:async_js(driver,"const done=arguments[arguments.length-1];navigator.serviceWorker.getRegistration().then(r=>done(!!r.waiting&&r.waiting.state==='installed'));"),"correct revision installed/waiting")
            verify(read_cache_digest(driver,url,old_cache)==old_hash,"old tab waits")
            if previous_p30:
                verify(driver.js("return !document.querySelector('#source').hasAttribute('autocorrect')"),"waiting P30 tab keeps previous literal-input HTML")
            for path,digest in PINS.items():
                verify(read_cache_digest(driver,origin+"/app/"+path[2:],new_cache)==digest,"staged correct "+path)
            future_cache=driver.js("return 'layout-fixer-shell:'+encodeURIComponent(new URL('./',location.href).href)+':future-fixture-unknown'")
            verify(async_js(driver,"const done=arguments[arguments.length-1];caches.open(arguments[0]).then(()=>done(true)).catch(()=>done(false));",future_cache),"synthetic future scoped cache prepared")
            driver.goto(origin+"/neutral.html")
            # A neutral page is outside scope; wait until the new revision is active
            # and its activation has removed only the previous scoped cache.
            wait_for(lambda:async_js(driver,"const [url,oldKey,newKey,legacy]=arguments,done=arguments[arguments.length-1];(async()=>{const r=await navigator.serviceWorker.getRegistration(url),keys=await caches.keys();done(!!r?.active&&!r.waiting&&keys.includes(newKey)&&(legacy?keys.includes(oldKey):!keys.includes(oldKey)));})().catch(()=>done(false));",url,old_cache,new_cache,legacy),"new revision activated after last old tab closes; legacy cache retained only when unscoped")
            verify(async_js(driver,"const done=arguments[arguments.length-1];caches.keys().then(k=>done(k.includes(arguments[0])));",future_cache),"activation preserves unknown future scoped cache")
            driver.goto(url)
            wait_for(lambda:driver.js("return !!document.querySelector('#losslessPanel')&&!document.querySelector('#losslessPanel').hidden"),"new panel is enabled")
            wait_for(lambda:controlled(driver),"new controlling worker")
            for path,digest in PINS.items():
                verify(read_cache_digest(driver,origin+"/app/"+path[2:],new_cache)==digest,"activated exact "+path)
            # Same worker, altered origin: the cached editor remains coherent.
            (app/"index.html").write_bytes((ROOT/"index.html").read_bytes()+b"\n<!-- changed origin only -->")
            verify(async_js(driver,"const done=arguments[arguments.length-1];fetch('index.html').then(r=>r.arrayBuffer()).then(b=>crypto.subtle.digest('SHA-256',b)).then(h=>done([...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')))",)==PINS["./index.html"],"unchanged worker serves pinned HTML")
            shutil.copyfile(ROOT/"index.html",app/"index.html")
            if previous_p30:
                verify(driver.js("""return ['source','physicalInput','physicalJson'].every(id=>{
                  const e=document.getElementById(id);return e.getAttribute('autocorrect')==='off'
                    && e.getAttribute('autocapitalize')==='off' && e.getAttribute('autocomplete')==='off'
                    && !e.disabled && !e.readOnly && e.labels.length>0;
                });"""),"activated successor literal-input DOM is coherent")
            if upgrade_only:
                return
            # Each explicit language survives a real same-origin fresh reload.
            for lang in ("ru","en","tg"):
                choose_language(driver,lang)
                assert_language(driver,lang)
                driver.goto(url)
                assert_language(driver,lang)
                verify(driver.js("return localStorage.getItem(arguments[0])===arguments[1] && !localStorage.getItem('layout-fixer-history-v41')",LANG_KEY,lang),"only locale preference persisted")
            # An invalid preference is not rewritten. Test on the isolated origin only.
            driver.js("localStorage.setItem(arguments[0],'constructor')",LANG_KEY)
            driver.goto(url);assert_language(driver,"en")
            verify(driver.js("return localStorage.getItem(arguments[0])==='constructor'",LANG_KEY),"invalid value not rewritten at startup")
            choose_language(driver,"tg")
            # Inject denial of the single synthetic preference key before scripts execute.
            hook=driver.call("POST","/goog/cdp/execute",{"cmd":"Page.addScriptToEvaluateOnNewDocument","params":{"source":"""
              const localeKey='layout-fixer-interface-language-v1';
              const get=Storage.prototype.getItem, set=Storage.prototype.setItem;
              Storage.prototype.getItem=function(k){if(k===localeKey)throw new DOMException('Synthetic denial','SecurityError');return get.call(this,k);};
              Storage.prototype.setItem=function(k,v){if(k===localeKey)throw new DOMException('Synthetic denial','SecurityError');return set.call(this,k,v);};
            """}})
            try:
                driver.goto(url);assert_language(driver,"en")
                choose_language(driver,"ru");assert_language(driver,"ru")
                driver.goto(url);assert_language(driver,"en")
            finally:
                driver.call("POST","/goog/cdp/execute",{"cmd":"Page.removeScriptToEvaluateOnNewDocument","params":{"identifier":hook["identifier"]}})
            driver.goto(url);assert_language(driver,"tg")
            # Explicit recovery on the real loopback origin: a missing script
            # must not borrow deployed bytes from a different revision.
            verify(async_js(driver,"const done=arguments[arguments.length-1];caches.open(arguments[0]).then(c=>c.delete(new URL('app.js',location.href))).then(done).catch(()=>done(false));",new_cache),"remove one synthetic cached dependency")
            driver.goto(url)
            wait_for(lambda:driver.js("return document.body?.textContent.includes('The saved editor is incomplete')"),"ordinary navigation does not repair missing dependency")
            verify(read_cache_digest(driver,origin+"/app/app.js",new_cache) is None,"normal navigation leaves missing dependency unchanged")
            verify(driver.js("return document.querySelector('a').href===location.origin+'/app/index.html?lf-repair=1'&&!document.querySelector('script,textarea')"),"recovery provides explicit same-origin pinned repair link")
            (app/"app.js").write_bytes((previous/"app.js").read_bytes())
            try:
                driver.click("a")
                wait_for(lambda:driver.js("return document.body?.textContent.includes('The saved editor is incomplete')"),"repair refuses different deployed revision")
                verify(read_cache_digest(driver,origin+"/app/app.js",new_cache) is None,"wrong release was not cached")
            finally: shutil.copyfile(ROOT/"app.js",app/"app.js")
            driver.click("a")
            wait_for(lambda:driver.js("return !!document.querySelector('#source')"),"explicit repair recovers editor from correct origin")
            for path,digest in PINS.items():
                verify(read_cache_digest(driver,origin+"/app/"+path[2:],new_cache)==digest,"repaired exact "+path)
            verify(async_js(driver,"const done=arguments[arguments.length-1];caches.keys().then(k=>done(k.includes(arguments[0])));",future_cache),"repair preserves unrelated staged cache")
            driver.goto(url);assert_language(driver,"tg")
            # Actual origin offline; all assets and worker must be pinned.
            server.shutdown();server.server_close();server_stopped=True
            try:
                with socket.create_connection(("127.0.0.1",server.server_port),timeout=1):
                    raise AssertionError("Fixture origin still reachable")
            except OSError:
                print("PASS: fixture origin is unreachable",flush=True)
            driver.goto(url);wait_for(lambda:driver.js("return !!document.querySelector('#losslessPanel')&&!document.querySelector('#losslessPanel').hidden"),"offline panel")
            verify(async_js(driver,"""const done=arguments[arguments.length-1];(async()=>{
              const manifestResponse=await fetch('manifest.webmanifest',{cache:'no-store'}),manifestBytes=await manifestResponse.arrayBuffer();
              const sha=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
              if(manifestResponse.status!==200||await sha(manifestBytes)!==arguments[0])return done(false);
              const manifest=JSON.parse(new TextDecoder().decode(manifestBytes));
              if(manifest.icons.length!==2||manifest.icons[0].purpose!=='any'||manifest.icons[1].purpose!=='maskable'||manifest.icons[1].src!==arguments[1])return done(false);
              for(const [icon,pin] of [[manifest.icons[0],arguments[2]],[manifest.icons[1],arguments[3]]]){
                const r=await fetch(icon.src,{cache:'no-store'});if(r.status!==200||await sha(await r.arrayBuffer())!==pin)return done(false);}
              done(true);
            })().catch(()=>done(false));""",PINS["./manifest.webmanifest"],"assets/icon-maskable.62549ebe808aa271.svg",PINS["./assets/icon.svg"],PINS["./assets/icon-maskable.62549ebe808aa271.svg"]),"offline exact separate generic and maskable manifest icons")
            assert_language(driver,"tg")
            driver.click("#openPhysicalPanel")
            wait_for(lambda:driver.js("return document.querySelector('#physicalHeading').textContent")==LOCALES["tg"][3],"offline lazy profile restored language")
            choose_language(driver,"ru");assert_language(driver,"ru")
            # Actual offline relaunch, then return to English for the existing exact text tests.
            driver.goto(url);assert_language(driver,"ru")
            choose_language(driver,"en");driver.goto(url);assert_language(driver,"en")
            # Ordinary TXT inputs use the browser's native textarea value model,
            # unlike the separate byte-exact codec. Use a disposable local file.
            ordinary_original=work/"ordinary-mixed.txt"
            ordinary_bytes="\ufeffруддщ\r\nцщкдв\rеуые\n😀~".encode("utf-8")
            ordinary_normalized="руддщ\nцщкдв\nеуые\n😀~"
            expected_ordinary="hello\nworld\ntest\n😀~".encode("utf-8")
            ordinary_original.write_bytes(ordinary_bytes)
            ordinary_lf=work/"ordinary-lf.txt";ordinary_lf.write_bytes(ordinary_normalized.encode("utf-8"))
            ordinary_output=work/"downloads"/"layout-fixed.txt"
            storage_before=driver.js("return JSON.stringify(localStorage)")
            for source_path in (ordinary_original,ordinary_lf):
                driver.js("const real=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){};try{document.querySelector('#importBtn').click()}finally{HTMLInputElement.prototype.click=real;}")
                driver.type_keys("#fileInput",str(source_path))
                wait_for(lambda:driver.js("return document.querySelector('#source').value===arguments[0] && document.querySelector('#result').value===''",ordinary_normalized),"ordinary native TXT input normalizes line endings")
                verify(not ordinary_output.exists(),"ordinary file selection does not download")
                driver.click("#ruEn");driver.click("#convertBtn")
                verify(driver.js("return document.querySelector('#result').value===arguments[0]",expected_ordinary.decode("utf-8")),"ordinary exact normalized result")
                driver.click("#downloadBtn")
                wait_for(lambda:ordinary_output.exists() and not list((work/"downloads").glob("*.crdownload")),"ordinary completed download")
                verify(ordinary_output.read_bytes()==expected_ordinary,"ordinary downloaded UTF-8 without original BOM/CR")
                ordinary_output.unlink()
            # Actual ordinary TXT download failures and bounded URL lifetime.
            # Allow prior completed real downloads' startup URLs to expire.
            time.sleep(1.1)
            driver.js("""window.fixtureOrdinaryCreate=URL.createObjectURL;
              URL.createObjectURL=()=>{throw new Error('synthetic URL denial')};""")
            try:
                driver.click("#downloadBtn")
                verify(driver.js("return document.querySelector('#toast').textContent.includes('Download could not be confirmed')"),"ordinary download denial localized")
                verify(not ordinary_output.exists(),"failed ordinary URL allocation creates no file")
            finally:
                driver.js("URL.createObjectURL=window.fixtureOrdinaryCreate")
            # Actual Blob URLs and native anchors, but suppress link activation
            # so the fixture never creates extra files. Exercise the page
            # admission and cleanup in one browser task.
            verify(driver.js("""const button=document.querySelector('#downloadBtn'),originalCreate=URL.createObjectURL,
              originalRevoke=URL.revokeObjectURL,originalClick=HTMLAnchorElement.prototype.click;
              let urls=[],revoked=[],clicks=0;
              URL.createObjectURL=blob=>{const url=originalCreate.call(URL,blob);urls.push(url);return url};
              URL.revokeObjectURL=url=>{revoked.push(url);return originalRevoke.call(URL,url)};
              HTMLAnchorElement.prototype.click=function(){clicks++};
              try{
                for(let i=0;i<5;i++)button.click();
                const bounded=urls.length===4&&clicks===4&&document.querySelector('#toast').textContent.includes('Wait briefly');
                window.dispatchEvent(new Event('pagehide'));button.click();
                const revokedOnce=revoked.length===4&&new Set(revoked).size===4&&urls.length===4;
                window.dispatchEvent(new Event('pageshow'));button.click();
                const fresh=urls.length===5&&clicks===5;
                window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
                return bounded&&revokedOnce&&fresh&&revoked.length===5;
              }finally{URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;HTMLAnchorElement.prototype.click=originalClick;}"""),
              "ordinary native Blob URL bound, exact pagehide cleanup, fresh deliberate download only")
            verify(not ordinary_output.exists(),"synthetic anchor activation creates no file")
            malformed=work/"ordinary-invalid.txt";malformed.write_bytes(b"\xff")
            driver.js("const real=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){};try{document.querySelector('#importBtn').click()}finally{HTMLInputElement.prototype.click=real;}")
            driver.type_keys("#fileInput",str(malformed))
            wait_for(lambda:driver.js("return document.querySelector('#toast').textContent.includes('not valid UTF-8')"),"ordinary invalid UTF-8 rejected")
            verify(driver.js("return [document.querySelector('#source').value,document.querySelector('#result').value]")==[ordinary_normalized,expected_ordinary.decode("utf-8")],"malformed ordinary file preserves editor")
            verify(driver.js("return JSON.stringify(localStorage)")==storage_before,"ordinary file actions leave device history unchanged")
            driver.goto(url);assert_language(driver,"en")
            # No profile script requested by the page until the explicit open.
            verify(driver.js("return !document.querySelector('#openPhysicalPanel').hidden && document.querySelector('#physicalPanel').hidden && !performance.getEntriesByType('resource').some(e=>e.name.endsWith(arguments[0]))",PROFILE),"profile script not eagerly evaluated/requested")
            before=driver.js("return [document.querySelector('#source').value, document.querySelector('#result').value, JSON.stringify(localStorage)]")
            # Fake only the clipboard adapter on this disposable origin. Never read or write the OS clipboard.
            driver.js("""window.fixtureCopy=[];window.fixtureCopyMode='pending';
              Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText(value){
                window.fixtureCopy.push(value);
                if(window.fixtureCopyMode==='deny')return Promise.reject(new DOMException('Synthetic denial','NotAllowedError'));
                if(window.fixtureCopyMode==='success')return Promise.resolve();
                return new Promise((resolve,reject)=>{window.fixtureCopyResolve=resolve;window.fixtureCopyReject=reject});
              }}});""")
            driver.click("#openPhysicalPanel")
            wait_for(lambda:driver.js("return !document.querySelector('#physicalPanel').hidden && document.querySelector('#physicalPanel').open"),"explicit offline profile opens")
            verify(driver.js("return performance.getEntriesByType('resource').some(e=>e.name.endsWith(arguments[0]))",PROFILE),"native lazy script resource observed")
            verify(driver.js("return document.activeElement.id === 'physicalHeading'"),"open focus on summary")
            driver.js("const source=document.querySelector('#physicalInput');source.value='wso-=m';source.dispatchEvent(new Event('input'));const caps=document.querySelector('#physicalCaps');caps.value='off';caps.dispatchEvent(new Event('change'));")
            driver.click("#physicalInspect")
            verify(driver.js("return document.querySelector('#physicalInspectStatus').textContent.includes('Ambiguous: 0') && document.querySelector('#physicalInspectStatus').textContent.includes('Reverse-only risks: 71') && window.fixtureCopy.length===0"),"offline mapping inspection exact known-Caps risks; no clipboard")
            driver.click("#physicalFingerprint")
            wait_for(lambda:driver.js("return document.querySelector('#physicalFingerprintValue').value==='7f11217707d3ebb6257a25e6600a4c67afcb9adef1381dccf7dc0c3bb229cf36'"),"offline explicit fingerprint")
            verify(driver.js("return document.querySelector('#physicalFingerprintValue').readOnly && window.fixtureCopy.length===0"),"read-only fingerprint without clipboard")
            driver.js("const caps=document.querySelector('#physicalCaps');caps.value='unknown';caps.dispatchEvent(new Event('change'));caps.value='off';caps.dispatchEvent(new Event('change'));")
            verify(driver.js("return document.querySelector('#physicalFingerprintValue').value==='' && document.querySelector('#physicalInspectStatus').textContent===''"),"changed profile clears old fingerprint and inspection")
            driver.click("#physicalPreview")
            verify(driver.js("return document.querySelector('#physicalOutput').value")=="қҷҳғӯӣ","native Tajik physical preview")
            verify(driver.js("return window.fixtureCopy.length===0&&document.querySelector('#physicalCopy').getAttribute('aria-disabled')==='false'"),"preview did not use clipboard")
            # Exact real DOM conversion at the 64 KiB boundary, while offline.
            # Independent keyboard-position oracle; timing is a diagnostic only.
            profile_data=json.loads((ROOT/"keyboard_profiles.json").read_text())["profiles"]
            unit="wso-=m!? ABC xyz — ҒӮ Ω العربية 😀 e\u0301\n\t"
            text=unit*(65536//len(unit.encode("utf-8")))+" "*(65536%len(unit.encode("utf-8")))
            assert len(text.encode("utf-8"))==65536
            for caps,states in (("off",("base","shift")),("unknown",("base","shift","caps","capsShift"))):
                targets={}
                for state in states:
                    for glyph,out in zip(profile_data["us"]["states"][state],profile_data["tg"]["states"][state]):
                        targets.setdefault(glyph,set()).add(out)
                expected="".join(next(iter(targets[glyph])) if glyph in targets and len(targets[glyph])==1 else glyph for glyph in text)
                ambiguity=sum(len(targets.get(glyph,()))>1 for glyph in text)
                result=driver.js("""const [text,caps]=arguments,input=document.querySelector('#physicalInput'),mode=document.querySelector('#physicalCaps');
                  input.value=text;input.dispatchEvent(new Event('input'));mode.value=caps;mode.dispatchEvent(new Event('change'));
                  const start=performance.now();document.querySelector('#physicalPreview').click();const elapsed=performance.now()-start;
                  return {output:document.querySelector('#physicalOutput').value,status:document.querySelector('#physicalStatus').textContent,
                    ms:elapsed,clipboard:window.fixtureCopy.length};""",text,caps)
                verify(result["output"]==expected and result["clipboard"]==0 and
                       (result["status"]==f"Ambiguous glyphs preserved: {ambiguity}. Review before using." if ambiguity else result["status"]=="Preview ready. Nothing has been replaced."),
                       f"native offline 64 KiB physical preview {caps}: exact output and ambiguity, no copy")
                print(f"PERF offline physical DOM preview {caps}, 65536 UTF-8 bytes: {result['ms']:.2f} ms (single observation)")
            driver.js("const input=document.querySelector('#physicalInput');input.value='wso-=m';input.dispatchEvent(new Event('input'));const caps=document.querySelector('#physicalCaps');caps.value='off';caps.dispatchEvent(new Event('change'));")
            driver.click("#physicalPreview")
            verify(driver.js("return document.querySelector('#physicalOutput').value")=="қҷҳғӯӣ","restore small preview for explicit copy fixture")
            driver.type_keys("#physicalCopy","\ue007")
            verify(driver.js("return document.activeElement.id==='physicalCopy'"),"keyboard activation retains Copy focus while pending")
            driver.type_keys("#physicalCopy","\ue007")
            verify(driver.js("return window.fixtureCopy.length===1&&window.fixtureCopy[0]==='қҷҳғӯӣ'&&document.querySelector('#physicalCopy').getAttribute('aria-disabled')==='true'"),"explicit copy captured exact synthetic preview")
            driver.js("const input=document.querySelector('#physicalInput');input.value='abc';input.dispatchEvent(new Event('input'));")
            driver.click("#physicalPreview")
            verify(driver.js("return document.querySelector('#physicalCopy').getAttribute('aria-disabled')==='true'&&window.fixtureCopy.length===1"),"old pending copy blocks a second write")
            verify(driver.js("return document.activeElement.id==='physicalPreview'"),"new Preview owns focus")
            driver.js("window.fixtureCopyResolve()")
            wait_for(lambda:driver.js("return document.querySelector('#physicalCopy').getAttribute('aria-disabled')==='false'"),"old copy settled")
            verify(driver.js("return document.querySelector('#physicalCopyStatus').textContent==='' && document.activeElement.id==='physicalPreview'"),"old success does not label new preview or steal focus")
            driver.js("window.fixtureCopyMode='deny'")
            driver.click("#physicalCopy")
            wait_for(lambda:driver.js("return document.querySelector('#physicalCopyStatus').textContent.includes('Could not copy')"),"clipboard denial is visible")
            verify(driver.js("return !!document.querySelector('#physicalOutput').value&&document.querySelector('#physicalCopy').getAttribute('aria-disabled')==='false'"),"denial retains manual copy route")
            driver.js("window.fixtureCopyMode='success'")
            driver.click("#physicalCopy")
            wait_for(lambda:driver.js("return document.querySelector('#physicalCopyStatus').textContent==='Preview copied.'"),"explicit retry succeeds")
            verify(driver.js("return window.fixtureCopy.at(-1)===document.querySelector('#physicalOutput').value"),"only fresh preview copied")
            # Disposable DOM and fake clipboard; visibility is synthetic.
            driver.js("""window.fixturePhysicalHiddenOwn=Object.getOwnPropertyDescriptor(document,'hidden');
              window.fixturePhysicalVisibility=value=>{Object.defineProperty(document,'hidden',{configurable:true,value});document.dispatchEvent(new Event('visibilitychange'))};
              window.fixtureCopyMode='pending';window.fixturePhysicalCopyCount=fixtureCopy.length;
              fixturePhysicalVisibility(true);""")
            try:
                driver.js("document.querySelector('#physicalCopy').click()")
                verify(driver.js("return fixtureCopy.length===fixturePhysicalCopyCount&&document.querySelector('#physicalCopy').getAttribute('aria-disabled')==='true'"),"hidden physical copy starts no adapter request")
                driver.js("fixturePhysicalVisibility(false)")
                driver.click("#physicalCopy")
                verify(driver.js("return fixtureCopy.length===fixturePhysicalCopyCount+1"),"fresh visible physical copy admitted")
                driver.js("""fixturePhysicalVisibility(true);fixturePhysicalVisibility(false);
                  document.querySelector('#physicalCopy').click();""")
                verify(driver.js("return fixtureCopy.length===fixturePhysicalCopyCount+1&&document.querySelector('#physicalCopyStatus').textContent===''&&document.querySelector('#physicalCopy').getAttribute('aria-disabled')==='true'"),"physical visibility ABA revokes status but retains pending flight")
                driver.js("fixtureCopyResolve()")
                wait_for(lambda:driver.js("return document.querySelector('#physicalCopy').getAttribute('aria-disabled')==='false'"),"physical copy adapter settled")
                verify(driver.js("return document.querySelector('#physicalCopyStatus').textContent===''&&document.activeElement.id==='physicalCopy'&&document.querySelector('#physicalOutput').value===fixtureCopy.at(-1)"),"late physical receipt leaves exact preview and focus intact")
                driver.js("window.fixtureCopyMode='success'")
                driver.click("#physicalCopy")
                wait_for(lambda:driver.js("return document.querySelector('#physicalCopyStatus').textContent==='Preview copied.'"),"fresh visible physical retry receives own confirmation")
            finally:
                driver.js("""if(fixturePhysicalHiddenOwn)Object.defineProperty(document,'hidden',fixturePhysicalHiddenOwn);else delete document.hidden;
                  document.dispatchEvent(new Event('visibilitychange'));window.fixtureCopyMode='success';""")
            driver.click("#physicalCustomHeading")
            k=json.loads((ROOT/"keyboard_profiles.json").read_text());rows=dict(k["profiles"]["us"]["states"]);rows["base"]="★"+rows["base"][1:]
            custom=json.dumps({"version":1,"keys":k["keys"],"profiles":[{"id":"synthetic","states":rows}]},ensure_ascii=False,separators=(",",":"))
            profile_path=work/"profile.json";profile_path.write_text(custom,encoding="utf-8")
            # Actual DOM file object on a stale input never stages it.
            driver.js("""const node=document.querySelector('#physicalProfileFile');node.focus();
              node.addEventListener('click',event=>event.preventDefault(),{once:true});
              node.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
              const json=document.querySelector('#physicalJson');json.value='synthetic draft';
              json.dispatchEvent(new Event('input',{bubbles:true}));
              const dt=new DataTransfer();dt.items.add(new File(['stale'],'stale.json',{type:'application/json'}));
              node.files=dt.files;node.dispatchEvent(new Event('change',{bubbles:true}));
              window.oldProfileNode=node;""")
            verify(driver.js("""return document.querySelector('#physicalJson').value==='synthetic draft'&&
              document.querySelector('#physicalProfileFile')!==window.oldProfileNode&&
              document.activeElement.id==='physicalProfileFile'&&document.querySelector('#physicalProfileFile').labels.length>0"""),
              "retired chooser cannot stage stale JSON and fresh labelled input retains focus")
            choose_profile_file(driver,profile_path)
            wait_for(lambda:driver.js("return document.querySelector('#physicalJson').value")==custom,"native file selection staged exact text")
            verify(driver.js("return !Array.from(document.querySelector('#physicalTo').options).some(x=>x.value==='synthetic')"),"staging alone does not import")
            driver.click("#physicalImport")
            wait_for(lambda:driver.js("return Array.from(document.querySelector('#physicalTo').options).some(x=>x.value==='synthetic')"),"explicit profile import")
            driver.js("const to=document.querySelector('#physicalTo');to.value='synthetic';to.dispatchEvent(new Event('change'));const input=document.querySelector('#physicalInput');input.value='`';input.dispatchEvent(new Event('input'));")
            driver.click("#physicalPreview")
            verify(driver.js("return document.querySelector('#physicalOutput').value")=="★","custom key preview")
            duplicate=custom.replace('"version":1','"ver\\u0073ion":2,"version":1',1)
            dup=work/"duplicate.json";dup.write_text(duplicate,encoding="utf-8")
            choose_profile_file(driver,dup)
            wait_for(lambda:driver.js("return document.querySelector('#physicalJson').value")==duplicate,"duplicate JSON staged")
            driver.click("#physicalImport")
            verify(driver.js("return document.querySelector('#physicalOutput').value==='' && document.querySelector('#physicalTo').value==='synthetic' && document.querySelector('#physicalImportStatus').textContent.includes('duplicate fields')"),"duplicate escaped member rejected; prior choice retained")
            driver.click("#physicalPreview")
            verify(driver.js("return document.querySelector('#physicalOutput').value")=="★","prior converter intact")
            verify(driver.js("return [document.querySelector('#source').value, document.querySelector('#result').value, JSON.stringify(localStorage)]")==before,"profile leaves editor and stored history/settings unchanged")

            # Cross-panel synthetic clipboard: the real OS clipboard is never used.
            driver.js("""window.fixtureCopy=[];window.fixtureCopyMode='pending';
              const input=document.querySelector('#source');input.value='руддщ';input.dispatchEvent(new Event('input'));
              document.querySelector('#convertBtn').click();""")
            driver.click("#copyBtn")
            verify(driver.js("return window.fixtureCopy.length===1 && window.fixtureCopy[0]==='hello'"),"explicit editor copy owns document flight")
            driver.click("#physicalCopy")
            verify(driver.js("return window.fixtureCopy.length===1 && document.querySelector('#physicalCopyStatus').textContent.includes('earlier copy request')"),"editor pending blocks physical write without queue")
            driver.js("window.fixtureCopyResolve()")
            wait_for(lambda:driver.js("return document.querySelector('#toast').textContent==='Result copied'"),"editor copy settled")
            driver.click("#physicalCopy")
            verify(driver.js("return window.fixtureCopy.length===2 && window.fixtureCopy[1]==='★'"),"physical retry is explicit after release")
            driver.click("#copyBtn")
            verify(driver.js("return window.fixtureCopy.length===2 && document.querySelector('#toast').textContent.includes('pending')"),"physical pending blocks editor write")
            driver.js("window.fixtureCopyResolve()")
            wait_for(lambda:driver.js("return document.querySelector('#physicalCopyStatus').textContent==='Preview copied.'"),"physical copy settled")
            driver.js("""window.fixtureCopyMode='pending';window.fixtureFallback=0;
              window.fixtureExec=document.execCommand;document.execCommand=()=>{window.fixtureFallback++;return true};""")
            try:
                driver.click("#copyBtn")
                driver.js("document.querySelector('#source').focus();window.fixtureCopyReject(new DOMException('Synthetic denial','NotAllowedError'))")
                wait_for(lambda:driver.js("return document.querySelector('#toast').textContent.includes('Could not copy automatically')"),"late denied editor write shows localized manual fallback")
                verify(driver.js("return document.activeElement.id==='source'&&window.fixtureFallback===0"),"late denial never steals focus or calls OS fallback")
            finally:
                driver.js("document.execCommand=window.fixtureExec")
            driver.click("#clearBtn")
            driver.click("#physicalClear")
            verify(driver.js("return document.querySelector('#physicalJson').value==='' && document.querySelector('#physicalInput').value==='' && document.querySelector('#physicalOutput').value==='' && !Array.from(document.querySelector('#physicalTo').options).some(x=>x.value==='synthetic')"),"explicit clear removes temporary profiles")
            driver.click("#losslessFileTitle")
            # Detached old input with actual DataTransfer/File cannot stage an
            # old selection after the operation changes, or consume a newer arm.
            arm_lossless_file(driver)
            verify(driver.js("""const old=document.querySelector('#losslessFile'),mode=document.querySelector('#losslessMode');
              old.focus();mode.value='decode';mode.dispatchEvent(new Event('change'));
              const fresh=document.querySelector('#losslessFile');
              window.staleLosslessInput=old;
              fresh.addEventListener('click',event=>event.preventDefault(),{once:true});
              fresh.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
              const dt=new DataTransfer();dt.items.add(new File(['LF-TJ1:private'],'old.lf-tj1'));
              old.files=dt.files;old.dispatchEvent(new Event('change',{bubbles:true}));
              return old!==fresh&&document.querySelector('#losslessFile')===fresh
                &&fresh.getAttribute('aria-describedby')==='losslessFileHelp losslessLimit'
                &&document.querySelector('label[for="losslessFile"]')!==null
                &&document.querySelector('#losslessStart').disabled;"""),"old lossless choice cannot consume current native control")
            # Cancel the still-armed exact control before choosing another mode.
            driver.js("""document.querySelector('#losslessFile').dispatchEvent(new Event('cancel'));
              const mode=document.querySelector('#losslessMode');mode.value='encode';mode.dispatchEvent(new Event('change'));""")
            # Armed native File assignment and keyboard activation. Cancel before the
            # file-read completion callback is dispatched, in one browser task.
            cancelled=work/"cancel.txt";cancelled.write_bytes(b"cancel")
            choose_file(driver,cancelled)
            verify(driver.js("""const start=document.querySelector('#losslessStart'),clear=document.querySelector('#losslessClear');
                start.focus();start.click();const moved=document.activeElement===clear;
                clear.click();return moved&&document.activeElement.id==='losslessFile'&&document.querySelector('#losslessDownload').disabled;"""),"focused Start moves to Cancel and explicit Cancel returns to File")
            verify(driver.js("return document.querySelector('#losslessFile').value==='' && document.querySelector('#losslessDownload').disabled"),"cancel clears native selection; no stale download")
            # Native keyboard Enter invokes Start; later completion must not steal focus.
            mixed=work/"mixed.txt";mixed_bytes=ordinary_bytes
            mixed.write_bytes(mixed_bytes);choose_file(driver,mixed)
            driver.type_keys("#losslessStart","\ue007")
            verify(driver.js("return document.activeElement.id==='losslessClear'"),"keyboard Enter focus moves to Cancel")
            driver.js("document.querySelector('#losslessMode').focus()")
            wait_for(lambda:driver.js("return !document.querySelector('#losslessDownload').disabled"),"mixed file ready")
            verify(driver.js("return document.activeElement.id==='losslessMode'"),"completion does not steal focus")
            # Deliberately fail only the synthetic download URL adapter, no real
            # permission changes. Status must remain in the selected language.
            driver.js("window.fixtureOriginalCreate=URL.createObjectURL;URL.createObjectURL=()=>{throw new Error('synthetic download denial')}")
            try:
                driver.click("#losslessDownload")
                verify(driver.js("return document.querySelector('#losslessStatus').textContent.includes('could not start')"),"download failure visible")
                driver.js("const e=document.querySelector('#uiLang');e.value='ru';e.dispatchEvent(new Event('change'))")
                wait_for(lambda:driver.js("return document.documentElement.lang==='ru' && document.querySelector('#losslessStatus').textContent.includes('Не удалось начать')"),"download failure survives Russian language switch")
                driver.js("const e=document.querySelector('#uiLang');e.value='tg';e.dispatchEvent(new Event('change'))")
                wait_for(lambda:driver.js("return document.documentElement.lang==='tg' && document.querySelector('#losslessStatus').textContent.includes('Боргирӣ оғоз нашуд')"),"download failure survives Tajik language switch")
                verify(not list((work/"downloads").iterdir()),"synthetic denied download did not create file")
            finally:
                driver.js("URL.createObjectURL=window.fixtureOriginalCreate;const e=document.querySelector('#uiLang');e.value='en';e.dispatchEvent(new Event('change'))")
            driver.click("#losslessDownload")
            mixed_encoded=work/"downloads"/"layout-fixer.lf-tj1"
            wait_for(lambda:mixed_encoded.exists() and not list((work/"downloads").glob("*.crdownload")),"mixed encoded download")
            verify(mixed_encoded.read_bytes()=="LF-TJ1:\ufeffhello\r\nworld\rtest\n😀~!~".encode("utf-8"),"BOM mixed newline and emoji preserved on encoding")
            driver.js("const e=document.querySelector('#losslessMode');e.value='decode';e.dispatchEvent(new Event('change'))")
            choose_file(driver,mixed_encoded)
            mixed_output=convert_download(driver,work,"layout-fixer.txt",mixed_bytes)
            mixed_encoded.unlink();mixed_output.unlink()
            empty_encoded=work/"empty.lf-tj1";empty_encoded.write_bytes(b"LF-TJ1:");choose_file(driver,empty_encoded)
            empty_output=convert_download(driver,work,"layout-fixer.txt",b"");empty_output.unlink()
            # Let the defined 1-second temporary Blob URL lifetime expire before later downloads.
            time.sleep(1.1)
            driver.js("const e=document.querySelector('#losslessMode');e.value='encode';e.dispatchEvent(new Event('change'))")
            bad=work/"invalid.txt";bad.write_bytes(b"\xff");choose_file(driver,bad);driver.click("#losslessStart")
            wait_for(lambda:driver.js("return document.querySelector('#losslessStatus').textContent.includes('Invalid UTF-8')"),"strict malformed UTF-8 rejected")
            verify(driver.js("return document.querySelector('#losslessDownload').disabled"),"invalid UTF-8 offers no export")
            driver.click("#losslessClear")
            f=work/"sample.txt"
            # Exact expected encoded bytes from candidate pure Python would be a test dependency;
            # use the actual format worst-case known constant as independent fixture.
            f.write_bytes(b"~"*(2*1024*1024));choose_file(driver,f)
            encoded=convert_download(driver,work,"layout-fixer.lf-tj1",b"LF-TJ1:"+b"~!~"*(2*1024*1024))
            driver.js("const e=document.querySelector('#losslessMode');e.value='decode';e.dispatchEvent(new Event('change'));")
            choose_file(driver,encoded)
            convert_download(driver,work,"layout-fixer.txt",b"~"*(2*1024*1024))
            for width in (320,360):
                driver.call("POST","/goog/cdp/execute",{"cmd":"Emulation.setDeviceMetricsOverride","params":{"width":width,"height":800,"deviceScaleFactor":1,"mobile":False}})
                for lang in ("en","ru","tg"):
                    driver.js("const e=document.querySelector('#uiLang');e.value=arguments[0];e.dispatchEvent(new Event('change'));",lang)
                    wait_for(lambda:driver.js("return document.documentElement.lang") == lang,"language switch")
                    verify(driver.js("return document.documentElement.scrollWidth<=innerWidth"),f"no horizontal overflow {width} {lang}")
                    for css in ("#ordinaryTxtHelp","#importBtn","#downloadBtn","#physicalFrom","#physicalTo","#physicalProfileFile","#physicalImport","#physicalPreview","#physicalCopy","#losslessStart"):
                        verify(driver.js("const el=document.querySelector(arguments[0]);el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return r.width>0 && r.left>=0 && r.right<=innerWidth+1;",css),f"control fits {css} {width} {lang}")
            # Informational desktop native timing for full graph verification.
            # Every fetch must return the exact pinned entry; 12 sequential
            # observations are not an A35/mobile/UI latency claim.
            timing=async_js(driver,"""const done=arguments[arguments.length-1];(async()=>{const times=[];
              for(let i=0;i<12;i++){const t=performance.now(),r=await fetch('index.html',{cache:'no-store'}),b=await r.arrayBuffer();
                const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
                if(r.status!==200||hash!==arguments[0])return done(null);times.push(performance.now()-t);}
              done(times);})().catch(()=>done(null));""",PINS["./index.html"])
            verify(isinstance(timing,list) and len(timing)==12 and all(isinstance(v,(int,float)) and v>=0 for v in timing),"12 sequential exact offline full-graph fetch timings")
            ordered=sorted(timing);print(f"INFO desktop offline full-graph fetch + client digest: median {(ordered[5]+ordered[6])/2:.2f} ms, p95 {ordered[-1]:.2f} ms (12 observations)",flush=True)
            # Last test only: corruption/partial eviction in disposable cache.
            verify(async_js(driver,"""const done=arguments[arguments.length-1];(async()=>{const c=await caches.open(arguments[0]),u=new URL('app.js',location.href);
              const original=await c.match(u);await c.put(u,new Response('synthetic corrupt script',{headers:{'Content-Type':'text/javascript'}}));
              let rejected=false;try{await fetch(u)}catch{rejected=true}
              await c.put(u,original);done(rejected);})().catch(()=>done(false));""",new_cache),"corrupt saved script fails closed; exact original restored")
            verify(async_js(driver,"const done=arguments[arguments.length-1];caches.open(arguments[0]).then(c=>c.delete(new URL(arguments[1],location.href))).then(done).catch(()=>done(false));",new_cache,PROFILE),"synthetic missing dependency")
            driver.goto(url)
            wait_for(lambda:driver.js("return document.body?.textContent.includes('The saved editor is incomplete')"),"incomplete shell shows recovery page")
            verify(driver.js("return !document.querySelector('script,textarea')&&document.querySelector('[lang=tg]')&&!!document.querySelector('[lang=ru]')"),"no mixed editor and multilingual recovery")
        finally:
            if driver:driver.close()
            if not server_stopped:server.shutdown();server.server_close()
            thread.join(timeout=2)
if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--previous-root",type=Path,required=True)
    parser.add_argument("--legacy",action="store_true")
    parser.add_argument("--upgrade-only",action="store_true")
    predecessor=parser.add_mutually_exclusive_group()
    predecessor.add_argument("--previous-main",action="store_true")
    predecessor.add_argument("--previous-p30",action="store_true")
    args=parser.parse_args()
    run(args.previous_root.resolve(),args.legacy,args.upgrade_only,args.previous_main,args.previous_p30)
