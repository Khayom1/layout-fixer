#!/usr/bin/env python3
"""Actual merged P42 predecessor upgrade fixture; disposable loopback only."""
import argparse
import functools
import hashlib
import http.server
import json
import re
import socket
import tempfile
import threading
from pathlib import Path

from native_file_acceptance import (
    ROOT, CURRENT_REVISION, RETIRED_REVISIONS, PINS, NEW_FILES, copy_shell,
    sha, async_js, controlled, update, install_states, read_cache_digest,
)
from chromium_fixture import Driver, wait_for, verify

P42_REVISION = "prototype-42-editor-actions"
P42_WORKER_BLOB = "99363ed6a875099c45cea00ddd26547cdcc77246"
P42_FILES = (
    "index.html", "app.js", "layout_fixer_detection.js", "manifest.webmanifest",
    "sw.js", "assets/icon.svg", "assets/layout-fixer-hero.svg",
    "assets/icon-maskable.62549ebe808aa271.svg",
    "lossless-worker.d47dea7070e50e09.js", "lossless-panel.ef501f4fc9a01da3.js",
    "physical-panel.1cd8ebde2e536873.js", "physical-loader.99375f82275cebda.js",
)

def git_blob(raw):
    return hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()

def preflight(previous):
    old_worker = (previous / "sw.js").read_bytes()
    verify(git_blob(old_worker) == P42_WORKER_BLOB, "exact merged P42 worker bytes")
    old_source = old_worker.decode("utf-8")
    verify(re.search(r'^const SHELL_REVISION = "([^"]+)";$', old_source, re.M).group(1) == P42_REVISION,
           "exact merged P42 worker revision")
    old_pins = json.loads(re.search(r"const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map", old_source).group(1))
    verify(len(old_pins) == 12 and set(x[2:] or "index.html" for x in old_pins) | {"sw.js"} == set(P42_FILES),
           "exact P42 twelve URL/unique file closure")
    for key, digest in old_pins.items():
        verify(sha((previous / (key[2:] or "index.html")).read_bytes()) == digest, "old closure pin " + key)
    verify(len(PINS) == 12 and len(NEW_FILES) == 12 and CURRENT_REVISION != P42_REVISION
           and P42_REVISION in RETIRED_REVISIONS, "exact current closure and explicit P42 retirement")
    for key, digest in PINS.items():
        verify(sha((ROOT / (key[2:] or "index.html")).read_bytes()) == digest, "current closure pin " + key)
    # Only distinct, valid wrong historical bodies; map old immutable names to current URLs.
    wrong = [(key[2:], (previous / (key[2:] or "index.html")).read_bytes()) for key in ("./", "./index.html", "./app.js")]
    for prefix in ("physical-panel.", "physical-loader.", "lossless-panel."):
        old_key, = (key for key in old_pins if key.startswith("./" + prefix))
        new_key, = (key for key in PINS if key.startswith("./" + prefix))
        verify(old_key != new_key, "distinct predecessor immutable URL " + prefix)
        wrong.append((new_key[2:], (previous / old_key[2:]).read_bytes()))
    old_key="./layout_fixer_detection.js"
    new_key,=(key for key in PINS if key.startswith("./layout_fixer_detection."))
    verify(old_pins[old_key]=="1ac62dd595cb5fd641014504c3443f9d278cfe30c22f4ee39689576a746fe266" and old_key!=new_key,"distinct retained stable detector and current immutable URL")
    wrong.append((new_key[2:],(previous/old_key[2:]).read_bytes()))
    for path, raw in wrong:
        verify(sha(raw) != PINS["./" + path], "distinct wrong historical body ./" + path)
    return old_pins, wrong

class FaultState:
    def __init__(self):
        self.lock = threading.Lock()
        self.fault = None
        self.delivered = []
    def set(self, path=None, raw=None):
        with self.lock:
            self.fault = None if path is None else (path, raw)
            self.delivered.clear()
    def observe(self):
        with self.lock:
            return list(self.delivered)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, state, **kwargs):
        self.state = state
        super().__init__(*args, **kwargs)
    def do_GET(self):
        path = self.path.split("?", 1)[0]
        with self.state.lock:
            fault = self.state.fault
        if fault is not None and fault[0] == path:
            raw = fault[1]
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript" if path.endswith(".js") else "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            with self.state.lock:
                if self.state.fault is fault:
                    self.state.delivered.append((path, sha(raw)))
            return
        super().do_GET()
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def log_message(self, *args):
        pass

def run(previous):
    old_pins, wrong = preflight(previous)
    with tempfile.TemporaryDirectory(prefix="layout-p42-native-") as tmp:
        work = Path(tmp)
        site = work / "site"
        app = site / "app"
        app.mkdir(parents=True)
        (work / "downloads").mkdir()
        (site / "neutral.html").write_text("<!doctype html><title>Neutral</title>", encoding="utf-8")
        copy_shell(previous, app, P42_FILES)
        state = FaultState()
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=site,state=state))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        origin = f"http://127.0.0.1:{server.server_port}"
        scope = origin + "/app/"
        url = scope + "index.html"
        driver = None
        stopped = False
        try:
            driver = Driver(work)
            driver.goto(url)
            verify(async_js(driver, "const done=arguments[arguments.length-1];navigator.serviceWorker.ready.then(r=>done(!!r.active));"), "P42 registered active")
            if not controlled(driver):
                driver.goto(url)
            wait_for(lambda: controlled(driver), "P42 controlling actual tab")
            prefix = driver.js("return 'layout-fixer-shell:'+encodeURIComponent(new URL('./',location.href).href)+':'")
            old_key, new_key, future_key = (prefix + tag for tag in (P42_REVISION, CURRENT_REVISION, "future-p42-fixture"))
            def exact(pins, key, label):
                for name, digest in pins.items():
                    verify(read_cache_digest(driver, scope + name[2:], key) == digest, label + " " + name)
            def keys():
                return async_js(driver, "const done=arguments[arguments.length-1];caches.keys().then(done)")
            def future_exact():
                return async_js(driver, """const [key,url]=arguments,done=arguments[arguments.length-1];
                  (async()=>{const keys=await caches.keys();if(!keys.includes(key))return done(false);
                  const response=await (await caches.open(key)).match(url);
                  done(!!response&&await response.text()==='future witness')})().catch(()=>done(false));""", future_key, scope + "future-fixture")
            def assert_old():
                verify(old_key in keys() and new_key not in keys() and future_exact(), "failed install preserves old and unrelated future only")
                exact(old_pins, old_key, "old cache after failure")
                verify(async_js(driver, """const done=arguments[arguments.length-1];fetch('app.js').then(r=>r.arrayBuffer())
                  .then(b=>crypto.subtle.digest('SHA-256',b)).then(h=>done([...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join(''))).catch(()=>done(null))""")
                  == old_pins["./app.js"], "old controlling tab still serves exact P42 app")
            exact(old_pins, old_key, "actually installed P42")
            verify(async_js(driver, """const [key,url]=arguments,done=arguments[arguments.length-1];
              caches.open(key).then(c=>c.put(url,new Response('future witness'))).then(()=>done(true)).catch(()=>done(false));""",
              future_key,scope + "future-fixture"), "prepare unrelated future cache before faults")
            copy_shell(ROOT, app, NEW_FILES)
            for path, raw in wrong:
                target = "/app/" + path
                state.set(target, raw)
                try:
                    update(driver)
                    wait_for(lambda: "redundant" in install_states(driver), "wrong exact P42 HTTP 200 refused " + target)
                    wait_for(lambda: new_key not in keys(), "failed current cache removed")
                    wait_for(lambda: (target, sha(raw)) in state.observe(), "actual fault body delivered to browser " + target)
                    assert_old()
                finally:
                    state.set()
            update(driver)
            wait_for(lambda:async_js(driver,"const done=arguments[arguments.length-1];navigator.serviceWorker.getRegistration().then(r=>done(!!r.waiting&&r.waiting.state==='installed'));"),"exact new graph waiting")
            exact(PINS,new_key,"waiting successor")
            exact(old_pins,old_key,"waiting P42")
            verify(future_exact(),"waiting preserves future")
            driver.goto(origin + "/neutral.html")
            wait_for(lambda:async_js(driver,"""const [url,oldKey,newKey]=arguments,done=arguments[arguments.length-1];
              (async()=>{const r=await navigator.serviceWorker.getRegistration(url),k=await caches.keys();
              done(!!r?.active&&r.active.state==='activated'&&!r.waiting&&!k.includes(oldKey)&&k.includes(newKey));})().catch(()=>done(false));""",
              scope,old_key,new_key), "natural activation retires exact P42 after old tab leaves")
            verify(future_exact(),"activation preserves future bytes")
            driver.goto(url)
            wait_for(lambda: controlled(driver),"new controlling tab")
            exact(PINS,new_key,"activated successor")
            verify(async_js(driver,"""const [key,url]=arguments,done=arguments[arguments.length-1];
              caches.open(key).then(async c=>done(await c.delete(url+'index.html')&&await c.delete(url+'app.js'))).catch(()=>done(false));""",new_key,scope),
              "remove two exact cached members for explicit repair")
            driver.goto(url)
            wait_for(lambda:driver.js("return document.body?.textContent.includes('The saved editor is incomplete')"),"ordinary navigation remains recovery")
            verify(read_cache_digest(driver,url,new_key) is None and read_cache_digest(driver,scope+"app.js",new_key) is None,"no implicit repair")
            old_app=(previous/"app.js").read_bytes()
            state.set("/app/app.js",old_app)
            try:
                driver.click("a")
                wait_for(lambda:driver.js("return document.body?.textContent.includes('The saved editor is incomplete')"),"explicit partial repair rejects P42 app")
                wait_for(lambda:("/app/app.js",sha(old_app)) in state.observe(),"wrong P42 app delivered during repair")
                verify(read_cache_digest(driver,url,new_key)==PINS["./index.html"] and read_cache_digest(driver,scope+"app.js",new_key) is None,"partial repair exact entry only, no wrong app")
            finally:
                state.set()
            driver.click("a")
            wait_for(lambda:driver.js("return !!document.querySelector('#source')"),"explicit correct repair")
            exact(PINS,new_key,"repaired exact graph")
            verify(future_exact(),"repair preserves future")
            server.shutdown();server.server_close();stopped=True
            try:
                with socket.create_connection(("127.0.0.1",server.server_port),timeout=1):
                    raise AssertionError("fixture origin still reachable")
            except OSError:
                print("PASS: origin stopped",flush=True)
            driver.goto(url)
            wait_for(lambda:driver.js("return !!document.querySelector('#source')"),"editor available after origin stopped")
            exact(PINS,new_key,"offline cache")
        finally:
            if driver:driver.close()
            if not stopped:server.shutdown();server.server_close()
            thread.join(timeout=2)

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--previous-root",type=Path,required=True)
    parser.add_argument("--preflight-only",action="store_true")
    args=parser.parse_args()
    if args.preflight_only:
        preflight(args.previous_root.resolve())
        print("PASS: exact predecessor/current source preflight only; no browser started")
    else:
        run(args.previous_root.resolve())
