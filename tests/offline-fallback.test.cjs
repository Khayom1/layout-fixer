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
