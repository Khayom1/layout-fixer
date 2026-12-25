"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { webcrypto, createHash } = require("node:crypto");

const repo = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(repo, "sw.js"), "utf8");
const origin = "https://layout.example";
const unavailable = new Error("offline");
const expectedScripts = [
    "layout_fixer_detection.js", "app.js",
    "physical-loader.9b814ef1c7cdb15c.js", "lossless-panel.879304d4153fccde.js",
];
const expectedAssets = [
    "./", "./index.html", "./app.js", "./layout_fixer_detection.js",
    "./lossless-worker.d47dea7070e50e09.js", "./lossless-panel.879304d4153fccde.js",
    "./manifest.webmanifest", "./assets/icon.svg", "./assets/layout-fixer-hero.svg",
    "./physical-panel.f6139654f4154c94.js", "./physical-loader.9b814ef1c7cdb15c.js",
];
const pins = JSON.parse(source.match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
const fileFor = value => value === "./" ? "index.html" : value.slice(2);
const actualFile = name => fs.readFileSync(path.join(repo, name));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const bytes = async response => Buffer.from(await response.arrayBuffer());
const asText = async response => (await bytes(response)).toString("utf8");

const makeSource = revision => source.replace(/const SHELL_REVISION = "[^"]+";/, 'const SHELL_REVISION = "' + revision + '";');

function createStorage() {
    const entries = new Map();
    return { entries, api: {
        async open(name) {
            if (!entries.has(name)) entries.set(name, new Map());
            const cache = entries.get(name);
            return {
                async match(key) { return cache.get(key.url || key)?.clone(); },
                async addAll() { throw new Error("Use a worker fixture for install."); },
            };
        },
        async match(request) {
            for (const value of entries.values()) {
                const data = value.get(request.url || request);
                if (data !== undefined) return data.clone();
            }
        },
        async keys() { return [...entries.keys()]; },
        async delete(key) { return entries.delete(key); },
    } };
}

function worker(storage, mount, revision, resource, { checkReload = false, network, fixturePins = false, sourceOverride, wrongUrl } = {}) {
    const scope = new URL(mount, origin);
    const handlers = {};
    let skip = 0, claims = 0, attempts = 0;
    let candidate = sourceOverride || makeSource(revision);
    if (fixturePins) {
        // Synthetic version bodies require their own matching pins; production pin tests never use this.
        const fixture = Object.fromEntries(expectedAssets.map(p => [p, hash(resource(fileFor(p)))]));
        candidate = candidate.replace(/const SHELL_DIGESTS = new Map\(Object.entries\(\{[\s\S]*?\}\).map/,
            "const SHELL_DIGESTS = new Map(Object.entries(" + JSON.stringify(fixture) + ").map");
    }
    vm.runInNewContext(candidate, {
        URL, Request, Response, Uint8Array, crypto: webcrypto,
        self: {
            registration: { scope: scope.href }, location: { origin },
            addEventListener(type, fn) { handlers[type] = fn; },
            skipWaiting() { skip++; },
            clients: { claim() { claims++; } },
        },
        caches: {
            ...storage.api,
            async open(name) {
                const cache = await storage.api.open(name);
                return { ...cache, async addAll(requests) {
                    const pending = [];
                    for (const request of requests) {
                        if (checkReload) assert.equal(request.cache, "reload");
                        const url = new URL(request.url || request, scope);
                        pending.push([url.href, new Response(wrongUrl && url.href===new URL(wrongUrl,scope).href ? "wrong deployed HTTP 200 bytes" : resource(url.pathname.slice(mount.length) || "index.html"))]);
                    }
                    for (const [url, value] of pending) storage.entries.get(name).set(url, value);
                } };
            },
        },
        async fetch(request) { attempts++; if(network)return network(request); throw unavailable; },
    });
    const life = name => {
        let result;
        handlers[name]({ waitUntil(value) { result = value; } });
        assert.ok(result);
        return result;
    };
    return {
        install: () => life("install"), activate: () => life("activate"),
        request(input, mode = "cors", method = "GET") {
            let result;
            handlers.fetch({
                request: { url: new URL(input, scope).href, mode, method },
                respondWith(value) { result = value; },
            });
            return result;
        },
        counts: () => [skip, claims, attempts],
    };
}

for (const mount of ["/", "/layout-fixer/"]) {
    test("precached shell, manifest and declared icons work at " + mount, async () => {
        const w = worker(createStorage(), mount, "fixture", file => fs.readFileSync(path.join(repo, file)), { checkReload: true });
        await w.install();
        await w.activate();
        const html = await asText(await w.request("./?source=test", "navigate"));
        const manifestLink = html.match(/<link\s+rel="manifest"\s+href="([^"]+)"/);
        assert.ok(manifestLink);
        const manifest = JSON.parse(await asText(await w.request(manifestLink[1])));
        assert.ok(manifest.icons.length > 0);
        for (const { src, type } of manifest.icons) {
            const content = await bytes(await w.request(src, "no-cors"));
            assert.deepEqual(content, fs.readFileSync(path.join(repo, src)));
            if (type === "image/svg+xml") assert.match(content.toString("utf8"), /<svg\b[^>]*\bviewBox="[^"]+"/);
        }
        assert.deepEqual(w.counts(), [0, 0, 0]);
    });
}

test("installing a new release does not change old pages; activate only cleans its own scope", async () => {
    const store = createStorage();
    const legacy = new Map([[origin + "/layout-fixer/app.js", new Response("legacy script")]]);
    store.entries.set("layout-fixer-v4-3", legacy);
    const old = worker(store, "/layout-fixer/", "old", file => "old " + file, { fixturePins: true });
    const next = worker(store, "/layout-fixer/", "next", file => "next " + file, { fixturePins: true });
    const sibling = worker(store, "/other/", "other", file => "other " + file, { fixturePins: true });
    await old.install();
    await old.activate();
    await sibling.install();
    await sibling.activate();
    await next.install();
    assert.equal(await asText(await old.request("./", "navigate")), "old index.html");
    assert.equal(await asText(await old.request("app.js")), "old app.js");
    assert.equal(await asText(await next.request("app.js")), "next app.js");
    assert.deepEqual(next.counts(), [0, 0, 0]);
    // The browser activates only after clients of the prior worker are gone.
    await next.activate();
    assert.equal(store.entries.size, 3);
    assert.equal(store.entries.get("layout-fixer-v4-3"), legacy);
    assert.equal(await asText(await next.request("./", "navigate")), "next index.html");
    assert.equal(await asText(await sibling.request("app.js")), "other app.js");
    assert.deepEqual(next.counts(), [0, 0, 0]);
});

test("offline fallback is scoped and only for navigation", async () => {
    const store = createStorage();
    const w = worker(store, "/layout-fixer/", "next", file => file, { fixturePins: true });
    // A pre-install worker cannot actually control a page. Exercise the missing-cache
    // request on a separate fixture because opening a cache can create the name.
    const unstaged = worker(createStorage(), "/layout-fixer/", "next", file => file, { fixturePins:true });
    await assert.rejects(unstaged.request("unknown", "navigate"), error => error === unavailable);
    await w.install();
    assert.equal(await asText(await w.request("unknown", "navigate")), "index.html");
    assert.equal(w.request("missing.js"), undefined);
    assert.equal(w.request("missing.svg", "no-cors"), undefined);
    assert.equal(w.request("/layout-fixer-sibling/page", "navigate"), undefined);
    assert.equal(w.request("https://other.example/asset.js"), undefined);
    assert.equal(w.request("./", "cors", "POST"), undefined);
});

test("a missing pinned asset cannot borrow bytes from another release or the network", async () => {
    const store = createStorage();
    store.entries.set("layout-fixer-v4-3", new Map([[origin + "/app.js", new Response("legacy script")]]));
    const missing = worker(store, "/", "missing", file => file);
    const result = await missing.request("app.js");
    assert.equal(result.type, "error");
    assert.deepEqual(missing.counts(), [0, 0, 0]);
});

test("failed install does not mutate the last good release or force activation", async () => {
    const store = createStorage();
    const good = worker(store, "/", "good", actualFile);
    const broken = worker(store, "/", "broken", file => {
        if (file === "app.js") throw unavailable;
        return actualFile(file);
    });
    await good.install();
    await assert.rejects(broken.install(), error => error === unavailable);
    assert.deepEqual(await bytes(await good.request("app.js")), actualFile("app.js"));
    assert.deepEqual(broken.counts(), [0, 0, 0]);
});

test("a reachable server's 404 or 503 navigation response is not replaced by the offline shell", async () => {
    const requests = [];
    const pages = new Map([
        ["/layout-fixer/a/missing", new Response("missing on server", { status: 404 })],
        ["/layout-fixer/a/maintenance", new Response("server maintenance", { status: 503 })],
    ]);
    const w = worker(createStorage(), "/layout-fixer/", "http-errors", file => file, {
        fixturePins: true, network(request) {
            const pathname = new URL(request.url).pathname;
            requests.push(pathname);
            if (!pages.has(pathname)) throw unavailable;
            return pages.get(pathname);
        },
    });
    await w.install();
    for (const [url, expected] of pages) {
        const observed = await w.request(url, "navigate");
        assert.equal(observed, expected);
        assert.equal(observed.status, expected.status);
    }
    assert.equal(await asText(await w.request("/layout-fixer/network-unavailable", "navigate")), "index.html");
    assert.deepEqual(requests, ["/layout-fixer/a/missing", "/layout-fixer/a/maintenance", "/layout-fixer/network-unavailable"]);
});

for (const mount of ["/", "/layout-fixer/"]) {
    test("rejected nested navigation links to the pinned editor at " + mount, async () => {
        const w = worker(createStorage(), mount, "nested", file => fs.readFileSync(path.join(repo, file)));
        const scope = new URL(mount, origin);
        const unstaged = worker(createStorage(), mount, "nested", actualFile);
        await assert.rejects(unstaged.request("a/b", "navigate"), error => error === unavailable);
        await w.install();
        for (const route of ["a/b", "a/"]) {
            const response = await w.request(route, "navigate");
            assert.equal(response.status, 503);
            assert.match(response.headers.get("content-type"), /^text\/html/);
            const page = await response.text();
            assert.doesNotMatch(page, /<script\b|<textarea\b/);
            const link = page.match(/<a href="([^"]+)"/);
            assert.ok(link);
            const destination = new URL(link[1], new URL(route, scope));
            assert.equal(destination.href, new URL("index.html", scope).href);
            const editor = await asText(await w.request(destination.href, "navigate"));
            const scripts = [...editor.matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
            assert.deepEqual(scripts, expectedScripts);
            for (const src of scripts) {
                const loaded = await bytes(await w.request(new URL(src, destination).href));
                assert.deepEqual(loaded, fs.readFileSync(path.join(repo, src)));
            }
        }
        for (const route of ["./", "unknown"]) {
            assert.deepEqual(await bytes(await w.request(route, "navigate")), actualFile("index.html"));
        }
    });
}

test("actual exact eleven pins, ten distinct files, HTML and lazy dependency references", () => {
    assert.deepEqual(Object.keys(pins), expectedAssets);
    assert.equal(new Set(expectedAssets.map(fileFor)).size, 10);
    for (const [name, digest] of Object.entries(pins)) assert.equal(hash(actualFile(fileFor(name))), digest, name);
    const html = actualFile("index.html").toString("utf8");
    assert.deepEqual([...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]), expectedScripts);
    assert.ok(actualFile(expectedScripts[3]).toString("utf8").includes(fileFor(expectedAssets[4])));
    assert.ok(actualFile(expectedScripts[2]).toString("utf8").includes(fileFor(expectedAssets[9])));
});
for (const mount of ["/", "/layout-fixer/"]) {
    test("wrong HTTP 200 bytes for every pinned URL fail closed at " + mount, async () => {
        const store = createStorage();
        const old = worker(store, mount, "old", f => "older " + f, { fixturePins:true });
        await old.install(); await old.activate();
        const originalKeys = [...store.entries.keys()];
        // Root and index have identical bytes but separate request paths: inject by request URL.
        for (const target of expectedAssets) {
            const bad = worker(store, mount, "new", actualFile, { wrongUrl:target });
            await assert.rejects(bad.install(), /Pinned shell content mismatch/, target);
            assert.deepEqual([...store.entries.keys()], originalKeys);
            assert.equal(await asText(await old.request("app.js")), "older app.js");
        }
        const good = worker(store, mount, "new", actualFile);
        await good.install();
        for (const [asset, pin] of Object.entries(pins))
            assert.equal(hash(await bytes(await good.request(asset))), pin, asset);
        assert.equal(await asText(await old.request("app.js")), "older app.js");
        await assert.rejects(worker(store, mount, "new", actualFile).install(), /already exists/);
        assert.equal(hash(await bytes(await good.request("app.js"))), pins["./app.js"]);
        await good.activate();
        assert.equal(store.entries.size, 1);
        assert.deepEqual(good.counts(), [0,0,0]);
    });
}
test("incomplete pin set rejects install before staging cache", async () => {
    const store = createStorage();
    const incomplete = makeSource("incomplete").replace(/"\.\/lossless-panel\.[a-f0-9]+\.js": "[a-f0-9]+",?\n/, "");
    assert.notEqual(incomplete, makeSource("incomplete"));
    await assert.rejects(worker(store,"/","incomplete",actualFile,{sourceOverride:incomplete}).install(), /Incomplete pinned shell digest set/);
    assert.equal(store.entries.size,0);
});
