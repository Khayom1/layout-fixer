"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
const origin = "https://layout.example";
const shell = { contentType: "text/html" };
const script = { contentType: "text/javascript" };
const unavailable = new Error("offline");

function loadWorker({ warm = true } = {}) {
    const handlers = {};
    vm.runInNewContext(source, {
        URL,
        self: {
            location: { origin },
            addEventListener(type, fn) { handlers[type] = fn; },
        },
        caches: {
            async match(item) {
                if (warm && item === "./index.html") return shell;
                if (warm && item?.url === origin + "/app.js") return script;
            },
        },
        async fetch() { throw unavailable; },
    });
    return (url, mode = "cors", method = "GET") => {
        let response;
        handlers.fetch({
            request: { url: new URL(url, origin).href, mode, method },
            respondWith(value) { response = value; },
        });
        return response;
    };
}

test("warm offline navigation falls back to the cached document", async () => {
    assert.equal(await loadWorker()("/workspace", "navigate"), shell);
});

test("warm cached assets still return their own type", async () => {
    assert.equal(await loadWorker()("/app.js"), script);
});

test("uncached scripts and images do not fall back to a document", async () => {
    const request = loadWorker();
    await assert.rejects(request("/missing.js"), (error) => error === unavailable);
    await assert.rejects(request("/missing.svg", "no-cors"), (error) => error === unavailable);
});

test("cold offline navigation preserves the original failure", async () => {
    await assert.rejects(loadWorker({ warm: false })("/", "navigate"), (error) => error === unavailable);
});

test("other origins and non-GET requests stay outside the fetch handler", () => {
    const request = loadWorker();
    assert.equal(request("https://other.example/asset.js"), undefined);
    assert.equal(request("/", "cors", "POST"), undefined);
});

for (const mount of ["/", "/layout-fixer/"]) {
    test("manifest and its declared icons work offline at " + mount, async () => {
        const scope = new URL(mount, origin);
        const entries = new Map();
        const handlers = {};
        let networkAttempts = 0;
        const repo = path.join(__dirname, "..");
        const manifestLink = fs.readFileSync(path.join(repo, "index.html"), "utf8")
            .match(/<link\s+rel="manifest"\s+href="([^"]+)"/);
        assert.ok(manifestLink, "HTML links to a manifest");
        const manifestUrl = new URL(manifestLink[1], scope);

        vm.runInNewContext(source, {
            URL,
            self: {
                location: { origin },
                addEventListener(type, handler) { handlers[type] = handler; },
                skipWaiting() {},
            },
            caches: {
                async open() {
                    return {
                        async addAll(paths) {
                            for (const item of paths) {
                                const url = new URL(item, scope);
                                const file = url.pathname.slice(mount.length) || "index.html";
                                entries.set(url.href, fs.readFileSync(path.join(repo, file)));
                            }
                        },
                    };
                },
                async match(request) { return entries.get(request.url); },
            },
            async fetch() {
                networkAttempts++;
                throw unavailable;
            },
        });

        let installed;
        handlers.install({ waitUntil(value) { installed = value; } });
        assert.ok(installed, "install waits for precache");
        await installed;

        function getOffline(url, mode) {
            let response;
            handlers.fetch({
                request: { url: url.href, mode, method: "GET" },
                respondWith(value) { response = value; },
            });
            assert.ok(response, "worker handles " + url.pathname);
            return response;
        }

        assert.equal(manifestUrl.origin, scope.origin);
        assert.ok(manifestUrl.pathname.startsWith(mount));
        const manifest = JSON.parse((await getOffline(manifestUrl, "cors")).toString("utf8"));
        assert.ok(manifest.icons.length > 0);
        for (const { src, type } of manifest.icons) {
            const url = new URL(src, manifestUrl);
            assert.equal(url.origin, scope.origin);
            assert.ok(url.pathname.startsWith(mount), url.href);
            const content = await getOffline(url, "no-cors");
            const relativePath = url.pathname.slice(mount.length);
            assert.deepEqual(content, fs.readFileSync(path.join(repo, relativePath)));
            if (type === "image/svg+xml") {
                assert.match(content.toString("utf8"), /<svg\b[^>]*\bviewBox="[^"]+"/);
            }
        }
        assert.equal(networkAttempts, 0);
    });
}
