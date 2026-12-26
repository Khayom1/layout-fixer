#!/usr/bin/env python3
"""Real Chromium/WebDriver acceptance, loopback-only synthetic inputs, no packages."""
import argparse
import functools
import http.server
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request
import uuid


def wait_for(check, label, seconds=20):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        result = check()
        if result:
            return result
        time.sleep(.15)
    raise AssertionError("Timed out: " + label)


def verify(condition, label):
    if not condition:
        raise AssertionError(label)
    print("PASS:", label, flush=True)


class Driver:
    def __init__(self, work):
        self.work = work
        driver = shutil.which("chromedriver")
        if not driver and os.getenv("CHROMEWEBDRIVER"):
            driver = str(Path(os.environ["CHROMEWEBDRIVER"]) / "chromedriver")
        if not driver or not Path(driver).is_file():
            raise RuntimeError("ChromeDriver is required; no download or substitute is attempted")
        chrome = shutil.which("google-chrome") or shutil.which("chromium")
        if not chrome:
            raise RuntimeError("Chrome or Chromium is required")
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        self.origin = f"http://127.0.0.1:{port}"
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        self.log = (work / "driver.log").open("w")
        self.process = subprocess.Popen([driver, f"--port={port}"], stdout=self.log, stderr=subprocess.STDOUT)
        self.session = None
        try:
            def ready():
                if self.process.poll() is not None:
                    raise RuntimeError("ChromeDriver stopped")
                try:
                    return self.request("GET", "/status").get("ready")
                except (OSError, urllib.error.URLError):
                    return False
            wait_for(ready, "ChromeDriver startup")
            payload = self.request("POST", "/session", {"capabilities": {"alwaysMatch": {
                "browserName": "chrome", "goog:loggingPrefs": {"performance": "ALL", "browser": "ALL"}, "goog:chromeOptions": {"binary": chrome,
                "args": ["--headless=new", "--window-size=1280,800", "--no-first-run",
                         "--disable-background-networking", "--disable-sync",
                         f"--user-data-dir={work / 'profile'}"],
                "prefs": {"download.default_directory": str(work / "downloads"),
                          "download.prompt_for_download": False}},
                "timeouts": {"implicit": 0, "pageLoad": 30000, "script": 30000}
            }}})
            self.session = payload["sessionId"]
            print("Browser:", payload["capabilities"]["browserVersion"], flush=True)
        except BaseException:
            self.close()
            raise

    def request(self, method, path, data=None):
        req = urllib.request.Request(self.origin + path, method=method,
            data=json.dumps(data).encode() if data is not None else None,
            headers={"Content-Type": "application/json"})
        try:
            with self.opener.open(req, timeout=40) as response:
                return json.load(response)["value"]
        except urllib.error.HTTPError as error:
            try:
                failure = json.load(error).get("value", {})
                detail = failure.get("message", "") if isinstance(failure, dict) else str(failure)
            except (ValueError, OSError):
                detail = ""
            raise RuntimeError(f"WebDriver {method} {path}: HTTP {error.code}: {detail[:1000]}") from error

    def call(self, method, path, data=None):
        return self.request(method, f"/session/{self.session}{path}", data)

    def js(self, script, *args):
        return self.call("POST", "/execute/sync", {"script": script, "args": args})

    def goto(self, url):
        self.call("POST", "/url", {"url": url})

    def click(self, selector):
        item = self.call("POST", "/element", {"using": "css selector", "value": selector})
        ident = item["element-6066-11e4-a52e-4f735466cecf"]
        self.call("POST", f"/element/{ident}/click", {})

    def close(self):
        if self.session:
            try:
                self.call("DELETE", "")
            except Exception:
                pass
        self.process.terminate()
        try:
            self.process.wait(timeout=8)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()
        self.log.close()


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.server.drop_connections:
            # An explicit transport failure, not an HTTP status code.
            self.server.dropped_paths.append(self.path)
            self.close_connection = True
            try:
                self.connection.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            self.connection.close()
            return
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *_):
        pass


def input_text(driver, value):
    driver.js("""const e=document.getElementById('source');e.value=arguments[0];
        e.dispatchEvent(new Event('input',{bubbles:true}));""", value)


def result(driver):
    return driver.js("return document.getElementById('result').value")


def browser_checks(driver, origin, work, expect_review):
    driver.goto(origin + "/app/")
    # This worker intentionally does not claim an already loaded page.
    ready = "return !!navigator.serviceWorker.controller"
    verify(driver.call("POST", "/execute/async", {"script": """
        const done=arguments[arguments.length-1];
        navigator.serviceWorker.ready.then(reg=>done(!!reg.active),()=>done(false));
    """, "args": []}), "service worker reached active state")
    if not driver.js(ready):
        driver.goto(origin + "/app/index.html")
    verify(wait_for(lambda: driver.js(ready), "controlled page"), "real browser controlled by installed service worker")
    verify(driver.js("return navigator.serviceWorker.controller.scriptURL") == origin + "/app/sw.js",
           "worker confined to fixture origin and scope")
    cached=driver.call("POST","/execute/async",{"script":"""
        const done=arguments[arguments.length-1];
        caches.match(arguments[0]).then(async r=>done({present:!!r,body:r?(await r.text()).includes('id="source"'):false}),()=>done({present:false}));
    ""","args":[origin+"/app/index.html"]})
    verify(cached.get("present") and cached.get("body"),"active cache contains the exact editor shell")
    input_text(driver, "руддщ")
    driver.click("#ruEn")
    driver.click("#convertBtn")
    verify(result(driver) == "hello", "actual editor conversion")
    driver.click("#downloadBtn")
    download = work / "downloads" / "layout-fixed.txt"
    wait_for(download.is_file, "actual browser download")
    verify(download.read_bytes() == b"hello", "download filename and bytes")
    if not expect_review:
        return
    verify(driver.js("return !document.getElementById('reviewControls').hidden"),
           "composed range-review controls present")
    verify(driver.js("return document.getElementById('historyMode').value==='off' && !document.querySelector('.history-item') && localStorage.getItem('layout-fixer-history-v41')===null"),
           "fresh browser defaults to Off without raw local storage")
    # Use actual browser selection and WebDriver clicks, never the user's clipboard.
    input_text(driver, "prefix руддщ suffix")
    driver.js("const e=document.getElementById('source');e.focus();e.setSelectionRange(7,12,'backward')")
    driver.click("#previewSelectionBtn")
    verify(driver.js("return !document.getElementById('reviewPanel').hidden && document.getElementById('reviewAfter').textContent==='hello' && document.getElementById('source').value==='prefix руддщ suffix'"),
           "native selection preview leaves source unchanged")
    verify(driver.js("return document.activeElement.id")== "reviewTitle", "preview focuses review heading")
    driver.click("#applyReviewBtn")
    verify(driver.js("return document.getElementById('source').value==='prefix hello suffix'"),
           "explicit range replacement preserves surrounding text")
    driver.click("#undoReviewBtn")
    verify(driver.js("const e=document.getElementById('source');return e.value==='prefix руддщ suffix' && e.selectionStart===7 && e.selectionEnd===12 && e.selectionDirection==='backward'"),
           "undo restores exact source and selection")
    verify(driver.js("return localStorage.getItem('layout-fixer-history-v41')===null"), "review writes no raw history")
    # File API in a real browser, not an OS picker. No personal content.
    driver.js("""const real=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){};try{document.querySelector('#importBtn').click()}finally{HTMLInputElement.prototype.click=real;}
      const p=document.getElementById('fileInput');const d=new DataTransfer();
        d.items.add(new File([new Uint8Array([0xff,0xfe])],'invalid.txt'));p.files=d.files;
        p.dispatchEvent(new Event('change',{bubbles:true}));""")
    wait_for(lambda: driver.js("return document.getElementById('toast').textContent.includes('not valid UTF-8')"), "strict byte rejection")
    verify(driver.js("return document.getElementById('source').value==='prefix руддщ suffix'"), "invalid File bytes preserve editor")


def navigation_diagnostic(driver, url):
    print("Offline navigation DOM:", driver.js("""
        const n=performance.getEntriesByType('navigation')[0];
        return {url:location.href, title:document.title, ready:document.readyState,
          text:(document.body?.innerText||'').slice(0,500),status:n?.responseStatus??null,
          controller:navigator.serviceWorker?.controller?.scriptURL??null}
    """), flush=True)
    try:
        events=[json.loads(entry["message"])["message"] for entry in driver.call("POST","/log",{"type":"performance"})]
        requests={e["params"]["requestId"] for e in events
                  if e["method"]=="Network.requestWillBeSent" and e["params"]["request"]["url"]==url}
        for event in events:
            p=event.get("params",{})
            if event["method"]=="Network.responseReceived" and p.get("requestId") in requests:
                response=p["response"]
                print("Offline document response:", {k:response.get(k) for k in ("url","status","fromServiceWorker","mimeType")},flush=True)
            if event["method"]=="Network.loadingFailed" and p.get("requestId") in requests:
                print("Offline document error:",p.get("errorText"),flush=True)
    except (RuntimeError,KeyError,ValueError) as error:
        print("Browser network diagnostic unavailable:",type(error).__name__,flush=True)


def offline_checks(driver, origin, expect_review, phase):
    # Unique navigation cannot reuse a previously visited HTTP error.
    target=origin + "/app/missing/" + phase + "-" + uuid.uuid4().hex
    driver.goto(target)
    try:
        wait_for(lambda:driver.js("return !!document.body && document.body.innerText.includes('This page is unavailable offline.')"), "rendered nested offline notice",seconds=6)
    except AssertionError:
        navigation_diagnostic(driver,target)
        raise
    verify(driver.js("return document.body.innerText.includes('This page is unavailable offline.')"),
           "nested offline navigation shows a fallback notice")
    verify(driver.js("return document.querySelector('a').href")==origin+"/app/index.html",
           "offline fallback link returns to scoped editor")
    driver.click("a")
    input_text(driver, "руддщ")
    driver.click("#ruEn")
    driver.click("#convertBtn")
    verify(result(driver)=="hello", "real offline shell and conversion scripts work")
    if expect_review:
        input_text(driver, "и\u0304")
        driver.click("#tgEn")
        driver.click("#convertBtn")
        verify(result(driver)=="~i", "composed offline canonical Tajik conversion")
        verify(driver.js("return document.getElementById('source').value==='и\\u0304'"),
               "canonical conversion preserves raw source")


def run(root, expect_review):
    with tempfile.TemporaryDirectory(prefix="layout-browser-") as temporary:
        work=Path(temporary)
        app=work/"site"/"app"
        app.mkdir(parents=True)
        (work/"downloads").mkdir()
        # Only the exact application shell is served; repository metadata and code
        # outside the browser entry point stay out of the loopback site.
        for name in ("index.html","app.js","layout_fixer_detection.js","manifest.webmanifest",
                     "sw.js","assets/icon.svg","assets/icon-maskable.62549ebe808aa271.svg","assets/layout-fixer-hero.svg","physical-loader.99375f82275cebda.js","physical-panel.1cd8ebde2e536873.js","lossless-panel.ef501f4fc9a01da3.js","lossless-worker.d47dea7070e50e09.js"):
            target=app/name
            target.parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(root/name,target)
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),
            functools.partial(Handler,directory=work/"site"))
        server.drop_connections=False
        server.dropped_paths=[]
        origin=f"http://127.0.0.1:{server.server_port}"
        thread=threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        driver=None
        stopped=False
        try:
            driver=Driver(work)
            driver.call("POST","/goog/cdp/execute",{"cmd":"Network.enable","params":{}})
            driver.call("POST","/goog/cdp/execute",{"cmd":"Network.setCacheDisabled","params":{"cacheDisabled":True}})
            browser_checks(driver,origin,work,expect_review)
            # A real HTTP 404 must never be recast as an offline condition.
            missing=origin+"/app/missing/online-"+uuid.uuid4().hex
            driver.goto(missing)
            verify(driver.js("const n=performance.getEntriesByType('navigation')[0];return n.responseStatus===404 && !document.body.innerText.includes('This page is unavailable offline.')"),
                   "online missing resource stays HTTP 404")
            driver.goto(origin+"/app/index.html")
            server.drop_connections=True
            offline_checks(driver,origin,expect_review,"transport-drop")
            verify(any("/app/missing/transport-drop-" in path for path in server.dropped_paths),
                   "fixture observed and dropped the actual navigation request")
            server.shutdown();server.server_close();thread.join(timeout=5);stopped=True
            try:
                connection=socket.create_connection(("127.0.0.1",server.server_port),timeout=1)
            except OSError:
                print("PASS: disposable HTTP origin is unreachable",flush=True)
            else:
                connection.close()
                raise AssertionError("Fixture origin unexpectedly still accepts connections")
            offline_checks(driver,origin,expect_review,"stopped-origin")
        finally:
            if not stopped:
                server.shutdown();server.server_close();thread.join(timeout=5)
            if driver:
                driver.close()


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--expect-review",action="store_true")
    args=parser.parse_args()
    run(args.root.resolve(),args.expect_review)
