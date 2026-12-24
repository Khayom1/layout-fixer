#!/usr/bin/env python3
"""Small stdlib ChromeDriver client for isolated browser fixtures."""
import json
import math
import os
from pathlib import Path
import shutil
import socket
import subprocess
import time
import urllib.error
import urllib.request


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


