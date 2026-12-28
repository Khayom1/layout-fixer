#!/usr/bin/env python3
"""Small stdlib ChromeDriver client for isolated browser fixtures."""
import base64
import hashlib
import json
import re
import math
import os
from pathlib import Path
import shutil
import socket
import subprocess
import time
import urllib.error
import urllib.request


def stage_current_shell(root, target, *, include_worker):
    """Stage only the exact current pinned shell, never retained old assets."""
    worker=(root/"sw.js").read_bytes()
    source=worker.decode("utf-8")
    shell=re.search(r"const APP_SHELL = (\[[\s\S]*?\])\.map",source)
    pins=re.search(r"const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map",source)
    if not shell or not pins:
        raise AssertionError("Missing current shell declarations")
    def unique_pairs(pairs):
        result=dict(pairs)
        if len(result)!=len(pairs):
            raise AssertionError("Duplicate shell digest route")
        return result
    routes=json.loads(shell.group(1))
    digests=json.loads(pins.group(1),object_pairs_hook=unique_pairs)
    fixed={"./","./index.html","./app.js",
           "./manifest.webmanifest","./assets/icon.svg","./assets/layout-fixer-hero.svg"}
    patterns=(r"\./layout_fixer_detection\.[0-9a-f]{16}\.js",
              r"\./physical-loader\.[0-9a-f]{16}\.js",
              r"\./physical-panel\.[0-9a-f]{16}\.js",
              r"\./lossless-panel\.[0-9a-f]{16}\.js",
              r"\./lossless-worker\.[0-9a-f]{16}\.js",
              r"\./assets/icon-maskable\.[0-9a-f]{16}\.svg")
    if len(routes)!=12 or routes!=list(digests) or not fixed.issubset(digests):
        raise AssertionError("Invalid current shell route closure")
    immutable=[]
    for pattern in patterns:
        found=[route for route in routes if re.fullmatch(pattern,route)]
        if len(found)!=1:
            raise AssertionError("Missing or ambiguous immutable shell route")
        immutable.append(found[0])
    if set(routes)!=fixed|set(immutable):
        raise AssertionError("Unexpected current shell path")
    bodies={}
    for route in routes:
        name=route[2:] or "index.html"
        raw=(root/name).read_bytes()
        digest=hashlib.sha256(raw).hexdigest()
        if digest!=digests[route]:
            raise AssertionError("Current shell digest mismatch: "+route)
        if route in immutable and name.split(".")[-2]!=digest[:16]:
            raise AssertionError("Immutable filename digest mismatch: "+route)
        bodies[name]=raw
    detector,loader,panel,lossless_panel,lossless_worker,_=(route[2:] for route in immutable)
    html=bodies["index.html"].decode("utf-8")
    scripts=re.findall(r'<script\s+src="([^"]+)"',html)
    if scripts!=[detector,"app.js",loader,lossless_panel]:
        raise AssertionError("Current HTML script closure differs from pinned shell")
    # The basic editor also supports direct local file URLs. An essential script
    # with cross-origin SRI can be blocked on opaque file origins. Preserve the
    # existing classic deferred script; the installed graph pins its exact bytes.
    detector_tag=f'<script src="{detector}" defer>'
    if html.count(detector_tag)!=1:
        raise AssertionError("Current detector URL/order mismatch")
    loader_source=bodies[loader].decode("utf-8")
    binding=re.findall(r"script\.src=new URL\('([^']+)',document\.baseURI\)\.href",loader_source)
    sri="sha256-"+base64.b64encode(hashlib.sha256(bodies[panel]).digest()).decode("ascii")
    if binding!=[panel] or re.findall(r"script\.integrity='([^']+)'",loader_source)!=[sri]:
        raise AssertionError("Current loader panel URL or SRI mismatch")
    if lossless_worker not in bodies[lossless_panel].decode("utf-8"):
        raise AssertionError("Current lossless worker missing from pinned panel")
    if include_worker:
        bodies["sw.js"]=worker
    for name,raw in bodies.items():
        out=target/name;out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(raw)
    verify(len(bodies)==(12 if include_worker else 11),
           "exact current pinned fixture shell (worker "+("included" if include_worker else "omitted")+")")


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
    def __init__(self, work, page_zoom=1.0):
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
            prefs = {"download.default_directory": str(work / "downloads"),
                     "download.prompt_for_download": False}
            if page_zoom != 1.0:
                # Chromium stores a logarithmic zoom level per storage partition.
                # The default profile partition has an empty relative path, key "x".
                # This is browser page zoom, not CSS zoom or pinch scale.
                prefs["partition.default_zoom_level"] = {"x": math.log(page_zoom) / math.log(1.2)}
            payload = self.request("POST", "/session", {"capabilities": {"alwaysMatch": {
                "browserName": "chrome", "unhandledPromptBehavior": "ignore", "goog:chromeOptions": {"binary": chrome,
                "args": ["--headless=new", "--window-size=1280,800", "--no-first-run",
                         "--disable-background-networking", "--disable-sync",
                         "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
                         f"--user-data-dir={work / 'profile'}"],
                "prefs": prefs},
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

    def element(self, selector):
        item = self.call("POST", "/element", {"using": "css selector", "value": selector})
        return item["element-6066-11e4-a52e-4f735466cecf"]

    def click(self, selector):
        self.call("POST", f"/element/{self.element(selector)}/click", {})

    def type_keys(self, selector, text):
        self.call("POST", f"/element/{self.element(selector)}/value", {"text": text, "value": list(text)})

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


