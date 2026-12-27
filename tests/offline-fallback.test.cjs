"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { webcrypto, createHash } = require("node:crypto");

const repo = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(repo, process.env.LF_SW_UNDER_TEST || "sw.js"), "utf8");
const origin = "https://layout.example";
const unavailable = new Error("offline");
const expectedScripts = [
    "layout_fixer_detection.js", "app.js",
    "physical-loader.99375f82275cebda.js", "lossless-panel.ef501f4fc9a01da3.js",
];
const expectedAssets = [
    "./", "./index.html", "./app.js", "./layout_fixer_detection.js",
    "./lossless-worker.d47dea7070e50e09.js", "./lossless-panel.ef501f4fc9a01da3.js",
    "./manifest.webmanifest", "./assets/icon.svg", "./assets/layout-fixer-hero.svg",
    "./physical-panel.1cd8ebde2e536873.js", "./physical-loader.99375f82275cebda.js",
    "./assets/icon-maskable.62549ebe808aa271.svg",
];
const pins = JSON.parse(source.match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
const fileFor = value => value === "./" ? "index.html" : value.slice(2);
const actualFile = name => fs.readFileSync(path.join(repo, name));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const bytes = async response => Buffer.from(await response.arrayBuffer());
const asText = async response => (await bytes(response)).toString("utf8");

// Real Cache API responses retain network URL/status/headers; Node-created
// responses have an empty URL, so explicitly preserve synthetic metadata.
function fixtureResponse(url,body,{status=200,mime,redirected=false,responseUrl=url}={}) {
    const p=new URL(url).pathname;
    const type=mime || (p.endsWith(".js")?"text/javascript":p.endsWith(".webmanifest")?"application/manifest+json":p.endsWith(".svg")?"image/svg+xml":"text/html");
    const response=new Response(body,{status,headers:{"Content-Type":type}});
    Object.defineProperties(response,{url:{value:responseUrl},redirected:{value:redirected},
        clone:{value:()=>fixtureResponse(url,body,{status,mime:type,redirected,responseUrl})}});
    return response;
}

const oldLosslessPanel="lossless-panel.879304d4153fccde.js";
const newLosslessPanel="lossless-panel.ef501f4fc9a01da3.js";
const maskableIcon="assets/icon-maskable.62549ebe808aa271.svg";
const old38Panel="physical-panel.2dae670f5e6cf010.js",old38Loader="physical-loader.69e5a6ea45f3aa0b.js";
const new39Panel="physical-panel.1cd8ebde2e536873.js",new39Loader="physical-loader.99375f82275cebda.js";
function exactP38(){
    const html=actualFile("tests/fixtures/p38-index.html"),raw=actualFile("tests/fixtures/p38-sw.js");
    assert.equal(hash(html),"b3f7ff7dba93350690f10138a03f4520215c70c2f98ef78176531789288e40c2");
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),"916dcfcf6f9315652e34845f5fa058051aae6701");
    return {html,source:raw.toString("utf8")};
}
function exactP37(){
    const app=actualFile("tests/fixtures/p37-app.js");
    assert.equal(hash(app),"6de22fdc8c6037a339696cf3ffa10f89da1daa98dfb8923c131dccb3cefa79fe");
    const previous=exactP38().source.replace("prototype-38-copy-visibility","prototype-37-maskable-ingest")
        .replace(',"prototype-37-maskable-ingest"];','];')
        .replace(pins["./app.js"],hash(app));
    const raw=Buffer.from(previous);
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),
        "133b3adee0dcdbedd8e7d86b6814c1b072c52e04");
    return {app,source:previous};
}
function exactP36(){
    const app=actualFile("tests/fixtures/p36-app.js"),manifest=actualFile("tests/fixtures/p36-manifest.webmanifest");
    assert.equal(hash(app),"55d35294b884b31793544766c303f1c624c50d07f6fc54c555a54764e8fb8b3d");
    assert.equal(hash(manifest),"6bb5aeb367d9b4ecf20cb7b1c5ee9823a52d28f24f09d2cbefd6042d84445489");
    const p37=exactP37();
    const previous=p37.source.replace("prototype-37-maskable-ingest","prototype-36-download-lifetime")
        .replace(',"prototype-36-download-lifetime"];','];')
        .replace(hash(p37.app),hash(app))
        .replace(pins["./manifest.webmanifest"],hash(manifest))
        .replace(',\n  "./'+maskableIcon+'"\n','\n')
        .replace(',\n  "./'+maskableIcon+'": "'+pins["./"+maskableIcon]+'"\n','\n');
    const raw=Buffer.from(previous);
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),
        "288d33d8ad2877871b76c000924e45e8ea0bca7f");
    return {app,manifest,source:previous};
}
function exactP35(){
    const app=actualFile("tests/fixtures/p35-app.js");
    assert.equal(hash(app),"b917f45235aef36610845e148a6d90303bf3da974cda71896737a465a0942e4f");
    const p36=exactP36();
    const previous=p36.source.replace("prototype-36-download-lifetime","prototype-35-lossless-chooser")
        .replace(',"prototype-35-lossless-chooser"];','];')
        .replace(hash(p36.app),hash(app));
    const raw=Buffer.from(previous);
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),
        "660f5260cf88d5f584b81f2fb92fd2f8f2132d71");
    return {app,manifest:p36.manifest,source:previous};
}
function exactP34(){
    const html=Buffer.from(exactP38().html.toString("utf8").replace(newLosslessPanel,oldLosslessPanel));
    assert.equal(hash(html),"2dc9543a69f210670685d7180fdc5dac82a9fce403f08117ea171ea034feff3e");
    assert.equal(hash(actualFile(oldLosslessPanel)),"879304d4153fccdedb48d807b5100332c35904f1c08175803c01b2935107ce78");
    const p35=exactP35();
    const previous=p35.source.replace("prototype-35-lossless-chooser","prototype-34-last-word-boundary")
        .replace(',"prototype-34-last-word-boundary"];','];')
        .replaceAll(newLosslessPanel,oldLosslessPanel)
        .replaceAll(pins["./"+newLosslessPanel],hash(actualFile(oldLosslessPanel)))
        .replaceAll(hash(exactP38().html),hash(html));
    const raw=Buffer.from(previous);
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),
        "48862a839f52ba45d74fc3d4425cd58dc81e6452");
    return {html,app:p35.app,manifest:p35.manifest,source:previous};
}
const makeSource = revision => source.replace(/const SHELL_REVISION = "[^"]+";/, 'const SHELL_REVISION = "' + revision + '";');

function createStorage() {
    const entries = new Map();
    return { entries, api: {
        async open(name) {
            if (!entries.has(name)) entries.set(name, new Map());
            const cache = entries.get(name);
            return {
                async match(key) { return cache.get(key.url || key)?.clone(); },
                async put(key,value) { cache.set(key.url||key,value.clone()); },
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

function worker(storage, mount, revision, resource, { checkReload = false, network, fixturePins = false, sourceOverride, wrongUrl, wrongMeta, reloadHook, timerHost = {setTimeout,clearTimeout} } = {}) {
    const scope = new URL(mount, origin);
    const handlers = {};
    let skip = 0, claims = 0, attempts = 0;const reloads=[];
    let candidate = sourceOverride || makeSource(revision);
    if (fixturePins) {
        // Synthetic version bodies require their own matching pins; production pin tests never use this.
        const fixture = Object.fromEntries(expectedAssets.map(p => [p, hash(resource(fileFor(p)))]));
        candidate = candidate.replace(/const SHELL_DIGESTS = new Map\(Object.entries\(\{[\s\S]*?\}\).map/,
            "const SHELL_DIGESTS = new Map(Object.entries(" + JSON.stringify(fixture) + ").map");
    }
    vm.runInNewContext(candidate, {
        URL, Request, Response, Uint8Array, AbortController, setTimeout:timerHost.setTimeout, clearTimeout:timerHost.clearTimeout, crypto: webcrypto,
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
                        pending.push([url.href, fixtureResponse(url.href, wrongUrl && url.href===new URL(wrongUrl,scope).href ? "wrong deployed HTTP 200 bytes" : resource(url.pathname.slice(mount.length) || "index.html"), wrongMeta && url.href===new URL(wrongMeta.path,scope).href ? wrongMeta.options : undefined)]);
                    }
                    for (const [url, value] of pending) storage.entries.get(name).set(url, value);
                } };
            },
        },
        async fetch(request) {
            if(request instanceof Request && request.cache==="reload") {
                assert.equal(request.redirect,"error");
                assert.equal(request.credentials,"same-origin");
                const url=new URL(request.url,scope);
                reloads.push(url.href);if(reloadHook){const hooked=await reloadHook(request,url);if(hooked)return hooked;}
                return fixtureResponse(url.href,wrongUrl&&url.href===new URL(wrongUrl,scope).href?"wrong deployed HTTP 200 bytes":resource(url.pathname.slice(mount.length)||"index.html"),wrongMeta&&url.href===new URL(wrongMeta.path,scope).href?wrongMeta.options:undefined);
            }
            attempts++; if(network)return network(request); throw unavailable;
        },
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
        counts: () => [skip, claims, attempts], reloads,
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
    const old = worker(store, "/layout-fixer/", "prototype-15-recovered", file => "old " + file, { fixturePins: true });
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

test("actual exact twelve pins, eleven distinct files, HTML and lazy dependency references", () => {
    assert.deepEqual(Object.keys(pins), expectedAssets);
    assert.equal(new Set(expectedAssets.map(fileFor)).size, 11);
    for (const [name, digest] of Object.entries(pins)) assert.equal(hash(actualFile(fileFor(name))), digest, name);
    const html = actualFile("index.html").toString("utf8");
    assert.deepEqual([...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]), expectedScripts);
    assert.ok(actualFile(expectedScripts[3]).toString("utf8").includes(fileFor(expectedAssets[4])));
    assert.ok(actualFile(expectedScripts[2]).toString("utf8").includes(fileFor(expectedAssets[9])));
});
for (const mount of ["/", "/layout-fixer/"]) {
    test("wrong HTTP 200 bytes for every pinned URL fail closed at " + mount, async () => {
        const store = createStorage();
        const old = worker(store, mount, "prototype-15-recovered", f => "older " + f, { fixturePins:true });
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

test("exact bytes with partial status, wrong MIME, redirect or different response URL are not installable", async () => {
    const scope=origin+"/";
    for(const options of [
        {status:206},{mime:"text/html"},{redirected:true},{responseUrl:scope+"different.js"}
    ]) {
        const store=createStorage();
        const old=worker(store,"/","old",actualFile);
        await old.install(); await old.activate();
        const before=[...store.entries.keys()];
        const candidate=worker(store,"/","candidate",actualFile,{wrongMeta:{path:"app.js",options}});
        await assert.rejects(candidate.install(),/Pinned shell response metadata mismatch/);
        assert.deepEqual([...store.entries.keys()],before);
        assert.deepEqual(await bytes(await old.request("app.js")),actualFile("app.js"));
    }
});
test("activation revalidates the full shell before removing previous cache",async()=>{
    const store=createStorage(),old=worker(store,"/","old",actualFile),candidate=worker(store,"/","candidate",actualFile);
    await old.install();await old.activate();await candidate.install();
    const key=[...store.entries.keys()].find(k=>k.endsWith(":candidate"));
    store.entries.get(key).delete(origin+"/app.js");
    await assert.rejects(candidate.activate(),/Missing pinned shell asset/);
    assert.ok([...store.entries.keys()].some(k=>k.endsWith(":old")));
    assert.deepEqual(await bytes(await old.request("app.js")),actualFile("app.js"));
});
test("corrupt cache assets and incomplete navigation fail closed, never return mixed shell",async()=>{
    const store=createStorage(),w=worker(store,"/","candidate",actualFile);
    await w.install();await w.activate();
    const key=[...store.entries.keys()].find(k=>k.endsWith(":candidate")),data=store.entries.get(key);
    data.set(origin+"/app.js",fixtureResponse(origin+"/app.js","corrupt script"));
    assert.equal((await w.request("app.js")).type,"error");
    const page=await w.request("./","navigate");
    assert.equal(page.status,503);assert.doesNotMatch(await page.text(),/<script\b|<textarea\b/);
    data.set(origin+"/app.js",fixtureResponse(origin+"/app.js",actualFile("app.js")));
    data.delete(origin+"/physical-panel.1cd8ebde2e536873.js");
    assert.equal((await w.request("unknown","navigate")).status,503);
    assert.deepEqual(await bytes(await w.request("app.js")),actualFile("app.js"));
    assert.deepEqual(w.counts(),[0,0,1]); // fallback network tried only for unknown navigation
});
test("oversized cached body is refused before returning a script",async()=>{
    const store=createStorage(),w=worker(store,"/","candidate",actualFile);
    await w.install();await w.activate();
    const key=[...store.entries.keys()].find(k=>k.endsWith(":candidate"));
    store.entries.get(key).set(origin+"/app.js",fixtureResponse(origin+"/app.js",Buffer.alloc(512*1024+1)));
    assert.equal((await w.request("app.js")).type,"error");
});

test("activation preserves later staged and unknown scoped caches, sibling and unscoped caches",async()=>{
    const store=createStorage(),old=worker(store,"/layout-fixer/","prototype-15-recovered",actualFile),prior=worker(store,"/layout-fixer/","prototype-29-review-undo",actualFile),prior30=worker(store,"/layout-fixer/","prototype-30-clear-confirm",actualFile),prior31=worker(store,"/layout-fixer/","prototype-31-literal-input",actualFile),prior32=worker(store,"/layout-fixer/","prototype-32-physical-ime",actualFile),prior33=worker(store,"/layout-fixer/","prototype-33-profile-chooser",actualFile),prior34=worker(store,"/layout-fixer/","prototype-34-last-word-boundary",actualFile),prior35=worker(store,"/layout-fixer/","prototype-35-lossless-chooser",actualFile),prior36=worker(store,"/layout-fixer/","prototype-36-download-lifetime",actualFile),prior37=worker(store,"/layout-fixer/","prototype-37-maskable-ingest",actualFile),prior38=worker(store,"/layout-fixer/","prototype-38-copy-visibility",actualFile),prior39=worker(store,"/layout-fixer/","prototype-39-accent-contrast",actualFile),prior40=worker(store,"/layout-fixer/","prototype-40-control-boundaries",actualFile),prior41=worker(store,"/layout-fixer/","prototype-41-touch-targets",actualFile),candidate=worker(store,"/layout-fixer/","prototype-42-editor-actions",actualFile),future=worker(store,"/layout-fixer/","future-unknown",actualFile),sibling=worker(store,"/other/","prototype-15-recovered",actualFile);
    await old.install();await prior.install();await prior30.install();await prior31.install();await prior32.install();await prior33.install();await prior34.install();await prior35.install();await prior36.install();await prior37.install();await prior38.install();await prior39.install();await prior40.install();await prior41.install();await candidate.install();await future.install();await sibling.install();
    store.entries.set("layout-fixer-v4-3",new Map());await candidate.activate();
    const keys=[...store.entries.keys()];
    assert.equal(keys.length,4);
    assert.ok(keys.some(k=>k.endsWith(":future-unknown")));
    assert.ok(keys.some(k=>k.includes(encodeURIComponent(origin+"/other/"))&&k.endsWith(":prototype-15-recovered")));
    assert.ok(keys.includes("layout-fixer-v4-3"));
    assert.deepEqual(await bytes(await future.request("app.js")),actualFile("app.js"));
});


test("literal-input update rejects previous HTML and keeps P30 until verified P42 activates",async()=>{
    const mount="/layout-fixer/",store=createStorage();
    // Synthetic old document, all remaining assets unchanged. The native fixture
    // separately archives the exact historical P30 worker and HTML from Git.
    const oldHtml=Buffer.from("<!doctype html><textarea id=source></textarea>");
    const oldFile=name=>name==="index.html"?oldHtml:actualFile(name);
    const old=worker(store,mount,"prototype-30-clear-confirm",oldFile,{fixturePins:true});
    const future=worker(store,mount,"future-literal-test",actualFile);
    await old.install();await future.install();
    const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":prototype-30-clear-confirm"));
    const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-literal-test"));
    const failed=worker(store,mount,"prototype-42-editor-actions",oldFile);
    await assert.rejects(failed.install(),/Pinned shell content mismatch/);
    assert.ok(store.entries.has(oldKey));
    assert.ok(store.entries.has(futureKey));
    assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":prototype-42-editor-actions")));
    assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
    // Even exact prior-release bytes cannot satisfy the new immutable URL.
    for(const [current,previous] of [["physical-panel.1cd8ebde2e536873.js","physical-panel.19ca02941a14f251.js"],
        ["physical-loader.99375f82275cebda.js","physical-loader.37245e38937f030a.js"]]){
        const wrong=name=>name===current?actualFile(previous):actualFile(name);
        const rejected=worker(store,mount,"prototype-42-editor-actions",wrong);
        await assert.rejects(rejected.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey));
        assert.ok(store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":prototype-42-editor-actions")));
        assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
    }
    const next=worker(store,mount,"prototype-42-editor-actions",actualFile);
    await next.install();
    assert.ok(store.entries.has(oldKey));
    assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
    assert.deepEqual(await bytes(await next.request("./","navigate")),actualFile("index.html"));
    await next.activate();
    assert.ok(!store.entries.has(oldKey));
    assert.ok(store.entries.has(futureKey));
    assert.deepEqual(await bytes(await next.request("./","navigate")),actualFile("index.html"));
});

test("only explicit canonical repair navigation restores missing or corrupt pinned assets",async()=>{
    const store=createStorage(),w=worker(store,"/layout-fixer/","repair",actualFile);
    await w.install();await w.activate();w.reloads.length=0;
    const data=[...store.entries.values()][0],scope=origin+"/layout-fixer/";
    data.delete(scope+"app.js");data.set(scope+"assets/icon.svg",fixtureResponse(scope+"assets/icon.svg","bad icon"));
    const recovery=await w.request("./index.html","navigate");
    assert.equal(recovery.status,503);assert.match(await recovery.text(),/lf-repair=1/);
    assert.equal((await w.request("app.js?lf-repair=1")).type,"error");
    assert.equal((await w.request("index.html?lf-repair=1")).type,"error");
    assert.equal((await w.request("index.html?lf-repair=1&other=1","navigate")).status,503);
    assert.deepEqual(w.reloads,[]);
    const repaired=await w.request("index.html?lf-repair=1","navigate");
    assert.equal(repaired.status,200);assert.deepEqual(await bytes(repaired),actualFile("index.html"));
    assert.deepEqual(w.reloads,[scope+"app.js",scope+"assets/icon.svg"]);
    assert.deepEqual(await bytes(await w.request("app.js")),actualFile("app.js"));
    assert.deepEqual(await bytes(await w.request("assets/icon.svg")),actualFile("assets/icon.svg"));
});
test("repair refuses wrong-release bytes and retries only after another explicit request",async()=>{
    const store=createStorage();let broken=false;
    const w=worker(store,"/","repair",actualFile,{reloadHook:(request,url)=>broken&&url.pathname==="/app.js"?fixtureResponse(url.href,"different release"):null});
    await w.install();await w.activate();w.reloads.length=0;
    const data=[...store.entries.values()][0];data.delete(origin+"/app.js");broken=true;
    assert.equal((await w.request("index.html?lf-repair=1","navigate")).status,503);
    assert.ok(!data.has(origin+"/app.js"));assert.deepEqual(w.reloads,[origin+"/app.js"]);
    assert.deepEqual(await bytes(await w.request("layout_fixer_detection.js")),actualFile("layout_fixer_detection.js"));
    broken=false;const retry=await w.request("index.html?lf-repair=1","navigate");
    assert.equal(retry.status,200);assert.deepEqual(await bytes(retry),actualFile("index.html"));
    assert.deepEqual(w.reloads,[origin+"/app.js",origin+"/app.js"]);
});
test("concurrent repair navigations share one in-flight repair; unrelated cache preserved",async()=>{
    const store=createStorage();let gate,started;
    const w=worker(store,"/","repair",actualFile,{reloadHook:async(request,url)=>{if(gate&&url.pathname==="/app.js"){started();await gate; }return null;}});
    await w.install();await w.activate();w.reloads.length=0;
    const data=[...store.entries.values()][0];data.delete(origin+"/app.js");
    const unrelated=new Map();store.entries.set("unknown",unrelated);
    let release;gate=new Promise(r=>release=r);const began=new Promise(r=>started=r);
    const a=w.request("index.html?lf-repair=1","navigate");await began;
    const b=w.request("./?lf-repair=1","navigate");
    await new Promise(r=>setTimeout(r,20));release();
    for(const response of await Promise.all([a,b])){assert.equal(response.status,200);assert.deepEqual(await bytes(response),actualFile("index.html"));}
    assert.deepEqual(w.reloads,[origin+"/app.js"]);assert.equal(store.entries.get("unknown"),unrelated);
});
test("explicit repair reconstructs an evicted active shell without touching another revision",async()=>{
    const store=createStorage(),w=worker(store,"/","repair",actualFile);
    await w.install();await w.activate();w.reloads.length=0;
    const key=[...store.entries.keys()][0];store.entries.delete(key);
    const future=new Map();store.entries.set("future",future);
    assert.equal((await w.request("./","navigate")).status,503);
    assert.deepEqual(w.reloads,[]);
    const repaired=await w.request("./?lf-repair=1","navigate");
    assert.equal(repaired.status,200);assert.deepEqual(await bytes(repaired),actualFile("index.html"));
    assert.deepEqual(w.reloads,expectedAssets.map(p=>new URL(p,origin+"/").href));
    assert.equal(store.entries.get("future"),future);
    assert.equal(store.entries.get(key).size,12);
});
test("partial repair retains only verified bytes and next explicit attempt fetches remaining assets",async()=>{
    const store=createStorage();let offline=false;
    const w=worker(store,"/","repair",actualFile,{reloadHook:(request,url)=>{if(offline&&url.pathname==="/assets/icon.svg")throw unavailable;return null;}});
    await w.install();await w.activate();w.reloads.length=0;
    const data=[...store.entries.values()][0];data.delete(origin+"/app.js");data.delete(origin+"/assets/icon.svg");
    offline=true;
    assert.equal((await w.request("index.html?lf-repair=1","navigate")).status,503);
    assert.ok(!data.has(origin+"/assets/icon.svg"));
    assert.deepEqual(await bytes(await w.request("app.js")),actualFile("app.js"));
    offline=false;
    assert.equal((await w.request("./?lf-repair=1","navigate")).status,200);
    assert.deepEqual(w.reloads,[origin+"/app.js",origin+"/assets/icon.svg",origin+"/assets/icon.svg"]);
});


test("repair network deadline aborts stalled fetch without caching partial response or retrying",async()=>{
    const store=createStorage();let stalled=false,started,fire,cleared=0;
    const timerHost={setTimeout(fn,ms){assert.equal(ms,15000);fire=fn;return 1;},clearTimeout(){cleared++;}};
    const w=worker(store,"/","repair",actualFile,{timerHost,reloadHook:(request,url)=>{
        if(stalled&&url.pathname==="/app.js")return new Promise((resolve,reject)=>{
            request.signal.addEventListener("abort",()=>reject(new Error("fixture aborted")),{once:true});started();
        });
        return null;
    }});
    await w.install();await w.activate();w.reloads.length=0;
    const data=[...store.entries.values()][0];data.delete(origin+"/app.js");stalled=true;
    const began=new Promise(r=>started=r),pending=w.request("index.html?lf-repair=1","navigate");
    await began;fire();assert.equal((await pending).status,503);
    assert.ok(!data.has(origin+"/app.js"));assert.deepEqual(w.reloads,[origin+"/app.js"]);assert.equal(cleared,1);
    stalled=false;
    assert.equal((await w.request("index.html?lf-repair=1","navigate")).status,200);
    assert.equal(cleared,2);assert.deepEqual(w.reloads,[origin+"/app.js",origin+"/app.js"]);
});

test("exact unpublished P32 shell stays coherent until complete P42 replaces it; stale P32 responses reject",async()=>{
    const mount="/layout-fixer/",store=createStorage(),previousRevision="prototype-32-physical-ime",currentRevision="prototype-42-editor-actions";
    const oldPanel="physical-panel.0e9df4f316ca3e27.js",oldLoader="physical-loader.a8d07af413ca20ad.js";
    const newPanel="physical-panel.1cd8ebde2e536873.js",newLoader="physical-loader.99375f82275cebda.js";
    const p34=exactP34();
    const oldHtml=Buffer.from(p34.html.toString("utf8").replace(old38Loader,oldLoader));
    assert.equal(hash(oldHtml),"bdddcf5ee7857d7c03186d657081e6b2fb364745ac502865e3d0aeaf8448c1b9");
    assert.equal(hash(actualFile(oldPanel)),"0e9df4f316ca3e2721e0b4a567c52b96f60327f2b4c6fc34c62bd1d6f9d30c30");
    assert.equal(hash(actualFile(oldLoader)),"a8d07af413ca20adcbcae06bcc8c2f7007bacd827035c4420d3d4193d6782638");
    // First reconstruct exact local P33 worker, then reverse the three P32
    // asset pin changes and retirement addition. These are unpublished bytes.
    const oldApp=actualFile("tests/fixtures/p33-app.js");
    assert.equal(hash(oldApp),"5c1b02028a5d1cd71962debb77cf449b72c89e9ab5820514af9c6dd16efa9839");
    const p33Source=p34.source.replace("prototype-34-last-word-boundary","prototype-33-profile-chooser")
        .replace(',"prototype-33-profile-chooser"];','];').replace(hash(p34.app),hash(oldApp));
    const p33Bytes=Buffer.from(p33Source);
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+p33Bytes.length+"\0"),p33Bytes])).digest("hex"),
        "ee5c996ac69d59ab0fe8d18dc9718129b6ccdbd1");
    const oldSource=p33Source.replace("prototype-33-profile-chooser",previousRevision)
        .replace(',"prototype-32-physical-ime"];','];')
        .replaceAll(old38Panel,oldPanel).replaceAll(old38Loader,oldLoader)
        .replaceAll(hash(actualFile(old38Panel)),hash(actualFile(oldPanel)))
        .replaceAll(hash(actualFile(old38Loader)),hash(actualFile(oldLoader)))
        .replaceAll(hash(p34.html),hash(oldHtml));
    const oldBytes=Buffer.from(oldSource);
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+oldBytes.length+"\0"),oldBytes])).digest("hex"),
        "a158fac8012f2273fe03affcce848c16818253af");
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:name==="manifest.webmanifest"?p34.manifest:actualFile(name);
    const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:oldSource});
    const future=worker(store,mount,"future-chooser",actualFile);
    await old.install();await future.install();
    const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
    const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-chooser"));
    for(const [target,wrongBytes] of [["index.html",oldHtml],[newPanel,actualFile(oldPanel)],[newLoader,actualFile(oldLoader)]]){
        const bad=worker(store,mount,currentRevision,name=>name===target?wrongBytes:actualFile(name));
        await assert.rejects(bad.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
        assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
        assert.deepEqual(await bytes(await old.request(oldPanel)),actualFile(oldPanel));
        assert.deepEqual(await bytes(await old.request(oldLoader)),actualFile(oldLoader));
    }
    const next=worker(store,mount,currentRevision,actualFile);
    await next.install();
    assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
    assert.deepEqual(await bytes(await next.request("./","navigate")),actualFile("index.html"));
    assert.deepEqual(await bytes(await next.request(newPanel)),actualFile(newPanel));
    assert.deepEqual(await bytes(await next.request(newLoader)),actualFile(newLoader));
    await next.activate();
    assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    assert.deepEqual(await bytes(await future.request(newPanel)),actualFile(newPanel));
});

test("P42 rejects exact stale P33 app while old and future caches survive until verified activation",async()=>{
    const mount="/layout-fixer/",store=createStorage(),previousRevision="prototype-33-profile-chooser",currentRevision="prototype-42-editor-actions";
    const oldApp=actualFile("tests/fixtures/p33-app.js");
    assert.equal(hash(oldApp),"5c1b02028a5d1cd71962debb77cf449b72c89e9ab5820514af9c6dd16efa9839");
    const p34=exactP34();
    const oldSource=p34.source.replace("prototype-34-last-word-boundary",previousRevision)
        .replace(',"prototype-33-profile-chooser"];','];').replace(hash(p34.app),hash(oldApp));
    const raw=Buffer.from(oldSource);
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),
        "ee5c996ac69d59ab0fe8d18dc9718129b6ccdbd1");
    const oldFile=name=>name==="app.js"?oldApp:name==="index.html"?p34.html:name==="manifest.webmanifest"?p34.manifest:actualFile(name);
    const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:oldSource});
    const future=worker(store,mount,"future-last-word",actualFile);
    await old.install();await future.install();
    const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
    const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-last-word"));
    const bad=worker(store,mount,currentRevision,name=>name==="app.js"?oldApp:actualFile(name));
    await assert.rejects(bad.install(),/Pinned shell content mismatch/);
    assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
    assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
    assert.deepEqual(await bytes(await old.request("app.js")),oldApp);
    const next=worker(store,mount,currentRevision,actualFile);
    await next.install();
    assert.deepEqual(await bytes(await old.request("app.js")),oldApp);
    assert.deepEqual(await bytes(await next.request("app.js")),actualFile("app.js"));
    await next.activate();
    assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    assert.deepEqual(await bytes(await future.request("app.js")),actualFile("app.js"));
});


test("P42 rejects exact stale P34 entry and lossless panel; old file shell and unknown future survive",async()=>{
    const mount="/layout-fixer/",store=createStorage(),previousRevision="prototype-34-last-word-boundary",currentRevision="prototype-42-editor-actions";
    const p34=exactP34(),oldFile=name=>name==="index.html"?p34.html:name==="app.js"?p34.app:name==="manifest.webmanifest"?p34.manifest:actualFile(name);
    const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:p34.source});
    const future=worker(store,mount,"future-lossless-chooser",actualFile);
    await old.install();await future.install();
    const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
    const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-lossless-chooser"));
    for(const [target,wrong] of [["index.html",p34.html],[newLosslessPanel,actualFile(oldLosslessPanel)]]){
        const rejected=worker(store,mount,currentRevision,name=>name===target?wrong:actualFile(name));
        await assert.rejects(rejected.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
        assert.deepEqual(await bytes(await old.request("./","navigate")),p34.html);
        assert.deepEqual(await bytes(await old.request(oldLosslessPanel)),actualFile(oldLosslessPanel));
    }
    const next=worker(store,mount,currentRevision,actualFile);await next.install();
    assert.ok(store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    assert.deepEqual(await bytes(await old.request("./","navigate")),p34.html);
    assert.deepEqual(await bytes(await next.request(newLosslessPanel)),actualFile(newLosslessPanel));
    assert.deepEqual(await bytes(await next.request("./","navigate")),actualFile("index.html"));
    await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    assert.deepEqual(await bytes(await future.request(newLosslessPanel)),actualFile(newLosslessPanel));
});


test("P42 refuses exact stale P35 app until the complete verified successor activates",async()=>{
    const mount="/layout-fixer/",store=createStorage(),previousRevision="prototype-35-lossless-chooser",currentRevision="prototype-42-editor-actions";
    const p35=exactP35();
    const oldFile=name=>name==="index.html"?exactP38().html:name==="app.js"?p35.app:name==="manifest.webmanifest"?p35.manifest:actualFile(name);
    const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:p35.source});
    const future=worker(store,mount,"future-download-lifetime",actualFile);
    await old.install();await future.install();
    const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
    const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-download-lifetime"));
    const rejected=worker(store,mount,currentRevision,name=>name==="app.js"?oldFile(name):actualFile(name));
    await assert.rejects(rejected.install(),/Pinned shell content mismatch/);
    assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
    assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
    assert.deepEqual(await bytes(await old.request("app.js")),p35.app);
    const next=worker(store,mount,currentRevision,actualFile);
    await next.install();
    assert.deepEqual(await bytes(await old.request("app.js")),p35.app);
    assert.deepEqual(await bytes(await next.request("app.js")),actualFile("app.js"));
    await next.activate();
    assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    assert.deepEqual(await bytes(await future.request("app.js")),actualFile("app.js"));
});


test("maskable icon has a separate immutable opaque background and unchanged brand geometry",()=>{
    const manifest=JSON.parse(actualFile("manifest.webmanifest"));
    const old=JSON.parse(exactP36().manifest);
    assert.deepEqual({...manifest,icons:[]},{...old,icons:[]});
    assert.equal(old.icons[0].purpose,"any maskable");
    assert.deepEqual(manifest.icons,[{...old.icons[0],purpose:"any"},{...old.icons[0],src:maskableIcon,purpose:"maskable"}]);
    const generic=actualFile("assets/icon.svg");
    assert.equal(hash(generic),"c56bd63547a1279390278e0553f270d9a768eaa490d6d5ea823229b969e79fbc");
    const mask=actualFile(maskableIcon);
    assert.equal(mask.toString("utf8"),generic.toString("utf8").replace('<rect width="512" height="512" rx="112" fill="#080d18"/>','<rect width="512" height="512" fill="#080d18"/>'));
    assert.ok(maskableIcon.endsWith(hash(mask).slice(0,16)+".svg"));
    for(const mount of ["/","/layout-fixer/"]){
        const url=new URL("manifest.webmanifest",new URL(mount,origin));
        for(const icon of manifest.icons)assert.ok(new URL(icon.src,url).pathname.startsWith(mount+"assets/"));
    }
});

test("P42 rejects exact old P36 app and manifest and generic icon under new maskable URL",async()=>{
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-36-download-lifetime",currentRevision="prototype-42-editor-actions";
        const p36=exactP36(),oldFile=name=>name==="index.html"?exactP38().html:name==="app.js"?p36.app:name==="manifest.webmanifest"?p36.manifest:actualFile(name);
        const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:p36.source});
        const future=worker(store,mount,"future-maskable",actualFile);
        await old.install();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
        const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-maskable"));
        for(const [target,wrong] of [["app.js",p36.app],["manifest.webmanifest",p36.manifest],[maskableIcon,actualFile("assets/icon.svg")]]){
            const rejected=worker(store,mount,currentRevision,name=>name===target?wrong:actualFile(name));
            await assert.rejects(rejected.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
            assert.deepEqual(await bytes(await old.request("manifest.webmanifest")),p36.manifest);
            assert.deepEqual(await bytes(await old.request("app.js")),p36.app);
        }
        const next=worker(store,mount,currentRevision,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request("manifest.webmanifest")),p36.manifest);
        assert.deepEqual(await bytes(await next.request("manifest.webmanifest")),actualFile("manifest.webmanifest"));
        assert.deepEqual(await bytes(await next.request(maskableIcon)),actualFile(maskableIcon));
        await next.activate();
        assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        assert.deepEqual(await bytes(await future.request(maskableIcon)),actualFile(maskableIcon));
    }
});

test("P42 refuses exact stale P37 clipboard app while waiting old and future caches remain",async()=>{
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-37-maskable-ingest",currentRevision="prototype-42-editor-actions";
        const p37=exactP37(),oldFile=name=>name==="index.html"?exactP38().html:name==="app.js"?p37.app:actualFile(name);
        const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:p37.source});
        const future=worker(store,mount,"future-copy",actualFile);
        await old.install();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
        const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-copy"));
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        const rejected=worker(store,mount,currentRevision,name=>name==="app.js"?oldFile(name):actualFile(name));
        await assert.rejects(rejected.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
        assert.deepEqual(await bytes(await old.request("app.js")),p37.app);
        const next=worker(store,mount,currentRevision,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request("app.js")),p37.app);
        assert.deepEqual(await bytes(await next.request("app.js")),actualFile("app.js"));
        await next.activate();
        assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        assert.deepEqual(await bytes(await next.request("app.js")),actualFile("app.js"));
        assert.deepEqual(await bytes(await future.request("app.js")),actualFile("app.js"));
    }
});

test("P42 rejects exact P38 entry, panel and loader while old and future caches survive",async()=>{
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-38-copy-visibility",currentRevision="prototype-42-editor-actions";
        const p38=exactP38(),oldFile=name=>name==="index.html"?p38.html:actualFile(name);
        const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:p38.source});
        const future=worker(store,mount,"future-contrast",actualFile);
        await old.install();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
        const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-contrast"));
        for(const [target,wrong] of [["index.html",p38.html],[new39Panel,actualFile(old38Panel)],[new39Loader,actualFile(old38Loader)]]){
            const rejected=worker(store,mount,currentRevision,name=>name===target?wrong:actualFile(name));
            await assert.rejects(rejected.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
            assert.deepEqual(await bytes(await old.request("./","navigate")),p38.html);
            assert.deepEqual(await bytes(await old.request(old38Panel)),actualFile(old38Panel));
            assert.deepEqual(await bytes(await old.request(old38Loader)),actualFile(old38Loader));
        }
        const next=worker(store,mount,currentRevision,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request("./","navigate")),p38.html);
        assert.deepEqual(await bytes(await next.request("./","navigate")),actualFile("index.html"));
        assert.deepEqual(await bytes(await next.request(new39Panel)),actualFile(new39Panel));
        assert.deepEqual(await bytes(await next.request(new39Loader)),actualFile(new39Loader));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    }
});

test("P42 rejects exact P39 HTML until verified successor activates",async()=>{
    const html=actualFile("tests/fixtures/p39-index.html"),raw=actualFile("tests/fixtures/p39-sw.js");
    assert.equal(hash(html),"d85527c49ba5543b163d82ecab1b879eabec52799aa4f498fd1605ac96d6f906");
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),"2bc5b86aaee3009777ae01083045b54885c24a60");
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-39-accent-contrast",currentRevision="prototype-42-editor-actions";
        const oldFile=name=>name==="index.html"?html:actualFile(name);
        const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:raw.toString("utf8")});
        const future=worker(store,mount,"future-boundaries",actualFile);
        await old.install();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
        const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-boundaries"));
        const failed=worker(store,mount,currentRevision,oldFile);
        await assert.rejects(failed.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
        assert.deepEqual(await bytes(await old.request("./","navigate")),html);
        const next=worker(store,mount,currentRevision,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request("./","navigate")),html);
        assert.deepEqual(await bytes(await next.request("./","navigate")),actualFile("index.html"));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    }
});

test("P42 rejects exact P40 HTML until verified successor activates",async()=>{
    const html=actualFile("tests/fixtures/p40-index.html"),raw=actualFile("tests/fixtures/p40-sw.js");
    assert.equal(hash(html),"5d478c398bff442bc330c572f5d06654c356771d0f572c67cd09a49fc52d0a9e");
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),"8cccaa699e4781b2ef2f0953d30ba1f2077f8430");
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-40-control-boundaries",currentRevision="prototype-42-editor-actions";
        const oldFile=name=>name==="index.html"?html:actualFile(name);
        const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:raw.toString("utf8")});
        const future=worker(store,mount,"future-touch-targets",actualFile);
        await old.install();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
        const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-touch-targets"));
        const failed=worker(store,mount,currentRevision,oldFile);
        await assert.rejects(failed.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
        assert.deepEqual(await bytes(await old.request("./","navigate")),html);
        const next=worker(store,mount,currentRevision,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request("./","navigate")),html);
        assert.deepEqual(await bytes(await next.request("./","navigate")),actualFile("index.html"));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    }
});

test("P42 rejects exact P41 HTML until verified successor activates",async()=>{
    const html=actualFile("tests/fixtures/p41-index.html"),raw=actualFile("tests/fixtures/p41-sw.js");
    assert.equal(hash(html),"d7851c0f2682252ea34ef60eb1f428d6f2fa0fb05c670329f83a095fe87da925");
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),"52affb39e082a7f236c315998189441a2640a802");
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-41-touch-targets",currentRevision="prototype-42-editor-actions";
        const oldFile=name=>name==="index.html"?html:actualFile(name);
        const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:raw.toString("utf8")});
        const future=worker(store,mount,"future-editor-actions",actualFile);
        await old.install();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
        const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-editor-actions"));
        const failed=worker(store,mount,currentRevision,oldFile);
        await assert.rejects(failed.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
        assert.deepEqual(await bytes(await old.request("./","navigate")),html);
        const next=worker(store,mount,currentRevision,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request("./","navigate")),html);
        assert.deepEqual(await bytes(await next.request("./","navigate")),actualFile("index.html"));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    }
});
