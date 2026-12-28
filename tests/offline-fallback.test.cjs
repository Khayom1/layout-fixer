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
    "layout_fixer_detection.497971c867ee0c37.js", "app.js",
    "physical-loader.0d41ce9ae5243e0f.js", "lossless-panel.8721174f7fe3a72f.js",
];
const expectedAssets = [
    "./", "./index.html", "./app.js", "./layout_fixer_detection.497971c867ee0c37.js",
    "./lossless-worker.d47dea7070e50e09.js", "./lossless-panel.8721174f7fe3a72f.js",
    "./manifest.webmanifest", "./assets/icon.svg", "./assets/layout-fixer-hero.svg",
    "./physical-panel.911008d54f0be420.js", "./physical-loader.0d41ce9ae5243e0f.js",
    "./assets/icon-maskable.62549ebe808aa271.svg",
];
const p65Assets = expectedAssets.map(p=>p.replace("layout_fixer_detection.497971c867ee0c37.js","layout_fixer_detection.js").replace("physical-panel.911008d54f0be420.js","physical-panel.ee775f64b6ff65f2.js").replace("physical-loader.0d41ce9ae5243e0f.js","physical-loader.c4978a7536c53b60.js"));
const p64Assets = p65Assets.map(p=>p.replace("physical-panel.ee775f64b6ff65f2.js","physical-panel.c170e8dedc338574.js").replace("physical-loader.c4978a7536c53b60.js","physical-loader.368aa941b0a2045d.js"));
const priorAssets = p64Assets.map(p=>p==="./physical-loader.368aa941b0a2045d.js"? "./physical-loader.17f57863b22932bb.js":p);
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
const newLosslessPanel="lossless-panel.8721174f7fe3a72f.js";
const p35LosslessPanel="lossless-panel.ef501f4fc9a01da3.js";
const maskableIcon="assets/icon-maskable.62549ebe808aa271.svg";
const old38Panel="physical-panel.2dae670f5e6cf010.js",old38Loader="physical-loader.69e5a6ea45f3aa0b.js";
const new39Panel="physical-panel.911008d54f0be420.js",new39Loader="physical-loader.0d41ce9ae5243e0f.js";
function exactP42(){
    const html=actualFile("tests/fixtures/p42-index.html"),app=actualFile("tests/fixtures/p42-app.js"),raw=actualFile("tests/fixtures/p42-sw.js");
    assert.equal(hash(html),"a123e0c6e3f98b9dca43e342b457d91dc862f8525172777c0b0a2e57039d98ba");
    assert.equal(hash(app),"3eebfcc75282131a8f9a294c9bf0d322946affdfcfb9faaac799118a136965aa");
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),"99363ed6a875099c45cea00ddd26547cdcc77246");
    return {html,app,source:raw.toString("utf8")};
}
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
        .replace(hash(exactP42().app),hash(app));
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
    const html=Buffer.from(exactP38().html.toString("utf8").replace(p35LosslessPanel,oldLosslessPanel));
    assert.equal(hash(html),"2dc9543a69f210670685d7180fdc5dac82a9fce403f08117ea171ea034feff3e");
    assert.equal(hash(actualFile(oldLosslessPanel)),"879304d4153fccdedb48d807b5100332c35904f1c08175803c01b2935107ce78");
    const p35=exactP35();
    const previous=p35.source.replace("prototype-35-lossless-chooser","prototype-34-last-word-boundary")
        .replace(',"prototype-34-last-word-boundary"];','];')
        .replaceAll(p35LosslessPanel,oldLosslessPanel)
        .replaceAll(hash(actualFile(p35LosslessPanel)),hash(actualFile(oldLosslessPanel)))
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
    data.delete(origin+"/physical-panel.911008d54f0be420.js");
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
    const store=createStorage(),old=worker(store,"/layout-fixer/","prototype-15-recovered",actualFile),prior=worker(store,"/layout-fixer/","prototype-29-review-undo",actualFile),prior30=worker(store,"/layout-fixer/","prototype-30-clear-confirm",actualFile),prior31=worker(store,"/layout-fixer/","prototype-31-literal-input",actualFile),prior32=worker(store,"/layout-fixer/","prototype-32-physical-ime",actualFile),prior33=worker(store,"/layout-fixer/","prototype-33-profile-chooser",actualFile),prior34=worker(store,"/layout-fixer/","prototype-34-last-word-boundary",actualFile),prior35=worker(store,"/layout-fixer/","prototype-35-lossless-chooser",actualFile),prior36=worker(store,"/layout-fixer/","prototype-36-download-lifetime",actualFile),prior37=worker(store,"/layout-fixer/","prototype-37-maskable-ingest",actualFile),prior38=worker(store,"/layout-fixer/","prototype-38-copy-visibility",actualFile),prior39=worker(store,"/layout-fixer/","prototype-39-accent-contrast",actualFile),prior40=worker(store,"/layout-fixer/","prototype-40-control-boundaries",actualFile),prior41=worker(store,"/layout-fixer/","prototype-41-touch-targets",actualFile),prior42=worker(store,"/layout-fixer/","prototype-42-editor-actions",actualFile),candidate=worker(store,"/layout-fixer/","prototype-67-activation-retirement",actualFile),future=worker(store,"/layout-fixer/","future-unknown",actualFile),sibling=worker(store,"/other/","prototype-15-recovered",actualFile);
    await old.install();await prior.install();await prior30.install();await prior31.install();await prior32.install();await prior33.install();await prior34.install();await prior35.install();await prior36.install();await prior37.install();await prior38.install();await prior39.install();await prior40.install();await prior41.install();await prior42.install();await candidate.install();await future.install();await sibling.install();
    store.entries.set("layout-fixer-v4-3",new Map());await candidate.activate();
    const keys=[...store.entries.keys()];
    assert.equal(keys.length,4);
    assert.ok(keys.some(k=>k.endsWith(":future-unknown")));
    assert.ok(keys.some(k=>k.includes(encodeURIComponent(origin+"/other/"))&&k.endsWith(":prototype-15-recovered")));
    assert.ok(keys.includes("layout-fixer-v4-3"));
    assert.deepEqual(await bytes(await future.request("app.js")),actualFile("app.js"));
});


test("literal-input update rejects previous HTML and keeps P30 until verified P65 activates",async()=>{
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
    const failed=worker(store,mount,"prototype-67-activation-retirement",oldFile);
    await assert.rejects(failed.install(),/Pinned shell content mismatch/);
    assert.ok(store.entries.has(oldKey));
    assert.ok(store.entries.has(futureKey));
    assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":prototype-67-activation-retirement")));
    assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
    // Even exact prior-release bytes cannot satisfy the new immutable URL.
    for(const [current,previous] of [["physical-panel.911008d54f0be420.js","physical-panel.19ca02941a14f251.js"],
        ["physical-loader.0d41ce9ae5243e0f.js","physical-loader.37245e38937f030a.js"]]){
        const wrong=name=>name===current?actualFile(previous):actualFile(name);
        const rejected=worker(store,mount,"prototype-67-activation-retirement",wrong);
        await assert.rejects(rejected.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey));
        assert.ok(store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":prototype-67-activation-retirement")));
        assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
    }
    const next=worker(store,mount,"prototype-67-activation-retirement",actualFile);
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
    assert.deepEqual(await bytes(await w.request("layout_fixer_detection.497971c867ee0c37.js")),actualFile("layout_fixer_detection.497971c867ee0c37.js"));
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

test("exact unpublished P32 shell stays coherent until complete P65 replaces it; stale P32 responses reject",async()=>{
    const mount="/layout-fixer/",store=createStorage(),previousRevision="prototype-32-physical-ime",currentRevision="prototype-67-activation-retirement";
    const oldPanel="physical-panel.0e9df4f316ca3e27.js",oldLoader="physical-loader.a8d07af413ca20ad.js";
    const newPanel="physical-panel.911008d54f0be420.js",newLoader="physical-loader.0d41ce9ae5243e0f.js";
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

test("P67 rejects exact stale P33 app while old and future caches survive until verified activation",async()=>{
    const mount="/layout-fixer/",store=createStorage(),previousRevision="prototype-33-profile-chooser",currentRevision="prototype-67-activation-retirement";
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


test("P67 rejects exact stale P34 entry and lossless panel; old file shell and unknown future survive",async()=>{
    const mount="/layout-fixer/",store=createStorage(),previousRevision="prototype-34-last-word-boundary",currentRevision="prototype-67-activation-retirement";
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


test("P67 refuses exact stale P35 app until the complete verified successor activates",async()=>{
    const mount="/layout-fixer/",store=createStorage(),previousRevision="prototype-35-lossless-chooser",currentRevision="prototype-67-activation-retirement";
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

test("P67 rejects exact old P36 app and manifest and generic icon under new maskable URL",async()=>{
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-36-download-lifetime",currentRevision="prototype-67-activation-retirement";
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

test("P67 refuses exact stale P37 clipboard app while waiting old and future caches remain",async()=>{
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-37-maskable-ingest",currentRevision="prototype-67-activation-retirement";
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

test("P67 rejects exact P38 entry, panel and loader while old and future caches survive",async()=>{
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-38-copy-visibility",currentRevision="prototype-67-activation-retirement";
        const p38=exactP38(),oldFile=name=>name==="index.html"?p38.html:name==="app.js"?exactP42().app:actualFile(name);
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

test("P67 rejects exact P39 HTML until verified successor activates",async()=>{
    const html=actualFile("tests/fixtures/p39-index.html"),raw=actualFile("tests/fixtures/p39-sw.js");
    assert.equal(hash(html),"d85527c49ba5543b163d82ecab1b879eabec52799aa4f498fd1605ac96d6f906");
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),"2bc5b86aaee3009777ae01083045b54885c24a60");
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-39-accent-contrast",currentRevision="prototype-67-activation-retirement";
        const oldFile=name=>name==="index.html"?html:name==="app.js"?exactP42().app:actualFile(name);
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

test("P67 rejects exact P40 HTML until verified successor activates",async()=>{
    const html=actualFile("tests/fixtures/p40-index.html"),raw=actualFile("tests/fixtures/p40-sw.js");
    assert.equal(hash(html),"5d478c398bff442bc330c572f5d06654c356771d0f572c67cd09a49fc52d0a9e");
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),"8cccaa699e4781b2ef2f0953d30ba1f2077f8430");
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-40-control-boundaries",currentRevision="prototype-67-activation-retirement";
        const oldFile=name=>name==="index.html"?html:name==="app.js"?exactP42().app:actualFile(name);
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

test("P67 rejects exact P41 HTML until verified successor activates",async()=>{
    const html=actualFile("tests/fixtures/p41-index.html"),raw=actualFile("tests/fixtures/p41-sw.js");
    assert.equal(hash(html),"d7851c0f2682252ea34ef60eb1f428d6f2fa0fb05c670329f83a095fe87da925");
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),"52affb39e082a7f236c315998189441a2640a802");
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-41-touch-targets",currentRevision="prototype-67-activation-retirement";
        const oldFile=name=>name==="index.html"?html:name==="app.js"?exactP42().app:actualFile(name);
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

test("P67 rejects exact P42 HTML and app independently; complete staged graph preserves active predecessor and future",async()=>{
    const p42=exactP42();
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),previousRevision="prototype-42-editor-actions",currentRevision="prototype-67-activation-retirement";
        const oldFile=name=>name==="index.html"?p42.html:name==="app.js"?p42.app:actualFile(name);
        const old=worker(store,mount,previousRevision,oldFile,{sourceOverride:p42.source});
        const future=worker(store,mount,"future-editor-recovery",actualFile);
        await old.install();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+previousRevision));
        const futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-editor-recovery"));
        for(const [target,wrong] of [["index.html",p42.html],["app.js",p42.app]]){
            const bad=worker(store,mount,currentRevision,name=>name===target?wrong:actualFile(name));
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+currentRevision)));
            assert.deepEqual(await bytes(await old.request("./","navigate")),p42.html);
            assert.deepEqual(await bytes(await old.request("app.js")),p42.app);
        }
        const next=worker(store,mount,currentRevision,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request("./","navigate")),p42.html);
        assert.deepEqual(await bytes(await old.request("app.js")),p42.app);
        for(const asset of expectedAssets){
            const name=fileFor(asset);
            assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(name));
        }
        await next.activate();
        assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        assert.deepEqual(await bytes(await future.request("app.js")),actualFile("app.js"));
    }
});

test("P65 independently rejects exact P45 root and index; historical P45/P47 app bytes match",async()=>{
    const oldHtml=actualFile("tests/fixtures/p45-index.html"),oldApp=actualFile("tests/fixtures/p45-app.js"),oldRaw=actualFile("tests/fixtures/p45-sw.js");
    assert.equal(hash(oldHtml),"3432573aed20d3749779b5085ad2f6c92fead50f0a017ea7d3f1c0246ff4f9a2");
    assert.equal(hash(oldApp),hash(actualFile("tests/fixtures/p47-app.js")));
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+oldRaw.length+"\0"),oldRaw])).digest("hex"),"2617e14a7e3b13ef0f4a5e2080b9f8804afdbc8d");
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-45-recovered-editor",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name),{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tool-targets",actualFile);await old.install();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tool-targets"));
        for(const target of ["./","./index.html"]){
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,oldHtml):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
    }
});

test("P67 rejects P46 HTML and old immutable panel at new URL; exact staged predecessor remains usable",async()=>{
    const oldHtml=actualFile("tests/fixtures/p46-index.html"),oldApp=actualFile("tests/fixtures/p46-app.js"),oldRaw=actualFile("tests/fixtures/p46-sw.js");
    assert.equal(hash(oldHtml),"c3ed0056ace54b0ac93cea15dae5276be245e7a59daf1a9af2a94ff476736c24");
    assert.equal(hash(oldApp),hash(actualFile("tests/fixtures/p47-app.js")));
    assert.equal(hash(oldRaw),"dcb792ac4dc7dc7bc770ebee52a4509c92da6f5138a939510a486167c701a206");
    assert.equal(hash(actualFile(p35LosslessPanel)),"ef501f4fc9a01da3014e09e176622bb4d678f19ba516a160a81efd53fea9815b");
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-46-tool-targets",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name),{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-lossless-status",actualFile);await old.install();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-lossless-status"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml],["./"+newLosslessPanel,actualFile(p35LosslessPanel)]]){
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            assert.deepEqual(await bytes(await old.request("./","navigate")),oldHtml);
            assert.deepEqual(await bytes(await old.request(p35LosslessPanel)),actualFile(p35LosslessPanel));
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request(p35LosslessPanel)),actualFile(p35LosslessPanel));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        assert.deepEqual(await bytes(await future.request(newLosslessPanel)),actualFile(newLosslessPanel));
    }
});

test("P67 refuses exact archived P47 app; historical entry and archived dependency closure remain valid",async()=>{
    const oldHtml=actualFile("tests/fixtures/p47-index.html"),oldApp=actualFile("tests/fixtures/p47-app.js"),oldRaw=actualFile("tests/fixtures/p47-sw.js");
    assert.equal(hash(oldHtml),"16191c12af556e06f2b05bdba5710176d15747cd4a986456c1c89f6b09c8dbf2");
    assert.equal(hash(oldApp),"b670b737f56b17c7186286d5d0f87b71f96ea9a6601746f0fec58923e9cca8c3");
    assert.equal(hash(oldRaw),"116323df8f092d1562aad16586233add9ea76afbbd09cd2975167f9e27677cee");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p48-index.html"));
    assert.notEqual(hash(oldApp),hash(actualFile("app.js")));
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-47-lossless-status",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,name=>name==="app.js"?oldApp:name==="index.html"?oldHtml:actualFile(name),{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-editor-admission",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-editor-admission"));
        const bad=worker(store,mount,current,name=>name==="app.js"?oldApp:actualFile(name));
        await assert.rejects(bad.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
        assert.deepEqual(await bytes(await old.request("app.js")),oldApp);
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.deepEqual(await bytes(await old.request("app.js")),oldApp);
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        assert.deepEqual(await bytes(await future.request("app.js")),actualFile("app.js"));
    }
});

test("P67 refuses each exact P48 changed body; natural activation alone retires the previous graph",async()=>{
    const oldHtml=actualFile("tests/fixtures/p48-index.html"),oldApp=actualFile("tests/fixtures/p48-app.js"),oldRaw=actualFile("tests/fixtures/p48-sw.js");
    assert.equal(hash(oldHtml),"16191c12af556e06f2b05bdba5710176d15747cd4a986456c1c89f6b09c8dbf2");
    assert.equal(hash(oldRaw),"b12f3489231bb0496d6304103285bf8d5c1998b4ae8ad375eed1e2ba182f9691");
    assert.deepEqual(oldApp,actualFile("tests/fixtures/p49-app.js"));
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    const wrongs=[["./",oldHtml],["./index.html",oldHtml],...[["physical-panel.911008d54f0be420.js", "physical-panel.1cd8ebde2e536873.js"], ["physical-loader.0d41ce9ae5243e0f.js", "physical-loader.99375f82275cebda.js"], ["lossless-panel.8721174f7fe3a72f.js", "lossless-panel.11eef5c66e16479b.js"]].map(([n,o])=>["./"+n,actualFile(o)])];
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-48-editor-admission",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tool-admission",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tool-admission"));
        for(const [target,wrong] of wrongs){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});

test("P67 refuses exact P49 app while its historic shared entry and prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p49-index.html"),oldApp=actualFile("tests/fixtures/p49-app.js"),oldRaw=actualFile("tests/fixtures/p49-sw.js");
    assert.equal(hash(oldHtml),"d18ad1fd66d203d0a6324aa8983c440ca756bfd4cef20c559795541d5bc6b758");
    assert.equal(hash(oldApp),"92846cf58022a4dba0f1b990ed417b081194dc9ab8940e028ba730d38fcaa5b8");
    assert.equal(hash(oldRaw),"11ac45865c87fd38820985802a0f93a7d6bac5eb74a89f6ed992d26c22cd481a");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p51-index.html"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-49-tool-admission",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        const bad=worker(store,mount,current,name=>name==="app.js"?oldApp:actualFile(name));
        await assert.rejects(bad.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});

test("P67 refuses exact P50 app while its historic shared entry and prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p50-index.html"),oldApp=actualFile("tests/fixtures/p50-app.js"),oldRaw=actualFile("tests/fixtures/p50-sw.js");
    assert.equal(hash(oldHtml),"d18ad1fd66d203d0a6324aa8983c440ca756bfd4cef20c559795541d5bc6b758");
    assert.equal(hash(oldApp),"3b149d489a9ec383dbd3cccdf1d72e0eefeaaa51c6d0a8e7e3f8aa97ef83a5fd");
    assert.equal(hash(oldRaw),"e0b8a0750d448fa85a5c7efb18376e04e84c4e099b922dc9adb23543dcc26ed3");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p51-index.html"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-50-tajik-selection",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        const bad=worker(store,mount,current,name=>name==="app.js"?oldApp:actualFile(name));
        await assert.rejects(bad.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});

test("P67 refuses exact P51 root/index and app independently while prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p51-index.html"),oldApp=actualFile("tests/fixtures/p51-app.js"),oldRaw=actualFile("tests/fixtures/p51-sw.js");
    assert.equal(hash(oldHtml),"d18ad1fd66d203d0a6324aa8983c440ca756bfd4cef20c559795541d5bc6b758");
    assert.equal(hash(oldApp),"fd8c0652fe2fe70749c1896ac9a0f81dfb6f338519b2395216b36d77355ed566");
    assert.equal(hash(oldRaw),"d1d075201fbee6d8a0954415a68bc813000477c0a84aa0c1b3813c4b3dde66bb");
    assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-51-history-visibility",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml],["./app.js",oldApp]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});

test("P67 refuses exact P52 app while its unchanged entry and prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p52-index.html"),oldApp=actualFile("tests/fixtures/p52-app.js"),oldRaw=actualFile("tests/fixtures/p52-sw.js");
    assert.equal(hash(oldHtml),"bc67934d167fb8e8e1577fa30ab8f41cab315197682aedaaaed219de1ff638fa");
    assert.equal(hash(oldApp),"df2148fd2e25cdef6345a8df7cacb1f07a9f6f469d901d360d2c3f9ecd6e78f2");
    assert.equal(hash(oldRaw),"1b4e08f6874f4096e463ca5b7c1257386744f969c67298e38429f665bb348fda");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p55-index.html"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-52-control-semantics",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        const bad=worker(store,mount,current,name=>name==="app.js"?oldApp:actualFile(name));
        await assert.rejects(bad.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P53 app while its unchanged entry and prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p53-index.html"),oldApp=actualFile("tests/fixtures/p53-app.js"),oldRaw=actualFile("tests/fixtures/p53-sw.js");
    assert.equal(hash(oldHtml),"bc67934d167fb8e8e1577fa30ab8f41cab315197682aedaaaed219de1ff638fa");
    assert.equal(hash(oldApp),"cdc21ebf41e41aa48c2811c28b188d887bd2fa7a275c202e11af0d62b7593b7b");
    assert.equal(hash(oldRaw),"1505b84873f0390ac950f3e6614759c24325331215d4f2d2e353936f88a30f4d");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p55-index.html"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-53-no-result-swap",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        const bad=worker(store,mount,current,name=>name==="app.js"?oldApp:actualFile(name));
        await assert.rejects(bad.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P54 app while its unchanged entry and prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p54-index.html"),oldApp=actualFile("tests/fixtures/p54-app.js"),oldRaw=actualFile("tests/fixtures/p54-sw.js");
    assert.equal(hash(oldHtml),"bc67934d167fb8e8e1577fa30ab8f41cab315197682aedaaaed219de1ff638fa");
    assert.equal(hash(oldApp),"851b2737e2f709ddec11b393b3c9baff00161cf90fe255f16d175fc4991cab34");
    assert.equal(hash(oldRaw),"ad58615382eed9be8918eb680b0d80bc2bf47a483d511c84919ce69147974beb");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p55-index.html"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-54-ime-input",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        const bad=worker(store,mount,current,name=>name==="app.js"?oldApp:actualFile(name));
        await assert.rejects(bad.install(),/Pinned shell content mismatch/);
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P55 root/index and app independently while prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p55-index.html"),oldApp=actualFile("tests/fixtures/p55-app.js"),oldRaw=actualFile("tests/fixtures/p55-sw.js");
    assert.equal(hash(oldHtml),"bc67934d167fb8e8e1577fa30ab8f41cab315197682aedaaaed219de1ff638fa");
    assert.equal(hash(oldApp),"be338b7a518de4c8a6397e56f7540d4146fd3c3ea6a4c230444ae08d0a86af7d");
    assert.equal(hash(oldRaw),"de58e2564e5afb2247b11a746322c8ba228490a55eac5a5e61d46f78e1ec2c57");
    assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-55-download-visibility",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml],["./app.js",oldApp]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P56 root/index with its app exact shared P57 bytes while prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p56-index.html"),oldApp=actualFile("tests/fixtures/p56-app.js"),oldRaw=actualFile("tests/fixtures/p56-sw.js");
    assert.equal(hash(oldHtml),"b16a92fd53a77978d27fb5e6a51203e9e90e34dccbc2d8be4d36828a87fe5719");
    assert.equal(hash(oldApp),"3bb53093a1b91878a345babf27efc38beaaf2f4f2840d936283d499f7aaf277f");
    assert.equal(hash(oldRaw),"983c2820affba272f03726841965ed902fc6b58600eb7b0ba7cdfdd3590bb6a6");
    assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.deepEqual(oldApp,actualFile("tests/fixtures/p57-app.js"));assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-56-editor-quota",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P57 app while its exact shared historical entry and prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p57-index.html"),oldApp=actualFile("tests/fixtures/p57-app.js"),oldRaw=actualFile("tests/fixtures/p57-sw.js");
    assert.equal(hash(oldHtml),"20d45aceb9b54b5a105f9909ec0cd4db9b8294d2bbdf72ce8c598f83bd0cbe7b");
    assert.equal(hash(oldApp),"3bb53093a1b91878a345babf27efc38beaaf2f4f2840d936283d499f7aaf277f");
    assert.equal(hash(oldRaw),"85a2246666ae3266a68f9c1c1f5ec6edad356ddd677a1238a531fb3f9987221a");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p60-index.html"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);assert.deepEqual(oldApp,actualFile("tests/fixtures/p56-app.js"));
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-57-review-direction",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        for(const [target,wrong] of [["./app.js",oldApp]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P58 app while its exact shared historical entry and prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p58-index.html"),oldApp=actualFile("tests/fixtures/p58-app.js"),oldRaw=actualFile("tests/fixtures/p58-sw.js");
    assert.equal(hash(oldHtml),"20d45aceb9b54b5a105f9909ec0cd4db9b8294d2bbdf72ce8c598f83bd0cbe7b");
    assert.equal(hash(oldApp),"31c6b68f7bed1f6a5b99b23c8b6dc2ff702cc1053df0a419ece4b0c22bfb0dd4");
    assert.equal(hash(oldRaw),"627f7db67daead4ce505749a99cb0215d13142cecc53e5522433afa23db9480d");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p60-index.html"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);assert.notDeepEqual(oldApp,actualFile("tests/fixtures/p57-app.js"));
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-58-empty-paste",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        for(const [target,wrong] of [["./app.js",oldApp]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P59 app while its exact shared historical entry and prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p59-index.html"),oldApp=actualFile("tests/fixtures/p59-app.js"),oldRaw=actualFile("tests/fixtures/p59-sw.js");
    assert.equal(hash(oldHtml),"20d45aceb9b54b5a105f9909ec0cd4db9b8294d2bbdf72ce8c598f83bd0cbe7b");
    assert.equal(hash(oldApp),"01881f1ca691a8ec959758225482282744ab207a7e38f276a0c9a54f06af4176");
    assert.equal(hash(oldRaw),"70828a0180a7c5bb71652e25bbbc7c2e2b880c98a72d4a978f00ac86ed982c16");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p60-index.html"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);assert.notDeepEqual(oldApp,actualFile("tests/fixtures/p58-app.js"));
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-59-paste-guidance",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        for(const [target,wrong] of [["./app.js",oldApp]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P60 root/index and app independently and prior/future cached graphs remain intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p60-index.html"),oldApp=actualFile("tests/fixtures/p60-app.js"),oldRaw=actualFile("tests/fixtures/p60-sw.js");
    assert.equal(hash(oldHtml),"20d45aceb9b54b5a105f9909ec0cd4db9b8294d2bbdf72ce8c598f83bd0cbe7b");
    assert.equal(hash(oldApp),"e255495cd651e4a5928917931ec16bc804bfec4065e53ca46d0755149449d9ac");
    assert.equal(hash(oldRaw),"0005e675b6fdcae31f7cbf6137ad518e30a81092294ab586194ac9d56866b32e");
    assert.deepEqual(oldHtml,actualFile("tests/fixtures/p59-index.html"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);assert.notDeepEqual(oldApp,actualFile("tests/fixtures/p59-app.js"));
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-60-history-durability",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-tajik-selection",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-tajik-selection"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml],["./app.js",oldApp]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
            assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();
        assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});



test("P67 refuses exact P61 root/index and prior immutable loader independently while the P61 and future graphs stay intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p61-index.html"),oldApp=actualFile("tests/fixtures/p61-app.js"),oldRaw=actualFile("tests/fixtures/p61-sw.js"),oldLoader=actualFile("physical-loader.17f57863b22932bb.js");
    assert.equal(hash(oldHtml),"7cde35d7d8b33fddf070576ba2f682a3c9a176baa18a9a64c56b92d62683df12");assert.equal(hash(oldApp),"e17d6c56f05f143a32397c6177f4f4892df2eb3b5883f28ba7a818ae967b8d28");assert.equal(hash(oldRaw),"e7a9f8ba0903a3cdaf486b6dfe9b98f206878273bd27122420c0689f2ca077d4");assert.equal(hash(oldLoader),"17f57863b22932bb7d7098045394e7ffd14608a5b77a12e4c196df2462dd6cdd");
    assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notDeepEqual(oldHtml,actualFile("tests/fixtures/p60-index.html"));assert.deepEqual(oldApp,actualFile("tests/fixtures/p62-app.js"));assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),priorAssets);assert.equal(Object.keys(oldPins).length,12);assert.equal(oldPins["./physical-loader.17f57863b22932bb.js"],hash(oldLoader));assert.ok(!oldPins["./physical-loader.0d41ce9ae5243e0f.js"]&& !pins["./physical-loader.17f57863b22932bb.js"]);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-61-keyboard-preview",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-loader-focus",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-loader-focus"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml],["./physical-loader.0d41ce9ae5243e0f.js",oldLoader]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P62 root/index and shared P61/P62 app independently while the P62 and future graphs stay intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p62-index.html"),oldApp=actualFile("tests/fixtures/p62-app.js"),oldRaw=actualFile("tests/fixtures/p62-sw.js");
    assert.equal(hash(oldHtml),"4ed85ca49e15d00d9ded36c4b2feba9b94ed8e38b359b2e4d11cab6a85254b44");assert.equal(hash(oldApp),"e17d6c56f05f143a32397c6177f4f4892df2eb3b5883f28ba7a818ae967b8d28");assert.equal(hash(oldRaw),"41629d0446ef4fdcfffe0576df53137ded74f2596843a14f77dbe284ff906410");
    assert.notDeepEqual(oldHtml,actualFile("tests/fixtures/p61-index.html"));assert.deepEqual(oldApp,actualFile("tests/fixtures/p61-app.js"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),p64Assets);assert.equal(Object.keys(oldPins).length,12);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-62-loader-focus",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-workflow-help",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-workflow-help"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml],["./app.js",oldApp]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P63 root/index and app independently while the P63 and future graphs stay intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p63-index.html"),oldApp=actualFile("tests/fixtures/p63-app.js"),oldRaw=actualFile("tests/fixtures/p63-sw.js");
    assert.equal(hash(oldHtml),"361be27016749675aae89f21f93d94ff6ce07aa4fdd68c9e0b136567664e3bb4");assert.equal(hash(oldApp),"8979dd1349af1727213b23e9a1dfc35fcc812a0aad3d99c6e9282661d2d7b463");assert.equal(hash(oldRaw),"6a35df81ea1567140ab8e5a1a005488a4e5c9f640e3ce71bccd21382c098bc42");
    assert.notDeepEqual(oldHtml,actualFile("tests/fixtures/p62-index.html"));assert.notDeepEqual(oldApp,actualFile("tests/fixtures/p62-app.js"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.notEqual(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),p64Assets);assert.equal(Object.keys(oldPins).length,12);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-63-workflow-help",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-capability-fallback",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-capability-fallback"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml],["./app.js",oldApp]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P64 root/index and prior panel/loader independently while the P64 and future graphs stay intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p64-index.html"),oldApp=actualFile("tests/fixtures/p64-app.js"),oldRaw=actualFile("tests/fixtures/p64-sw.js");
    assert.equal(hash(oldHtml),"9376599ee58e7525d41707ab694a3f781fbe62afc3901ce4cb7ebe99f834faa2");assert.equal(hash(oldApp),"306efa54de41be9f90c8bb912bdcf2b170e2a664b4ffce3514b95bad191a618b");assert.equal(hash(oldRaw),"67beefe1adb5c0a1b6685bd35782aaae58d87b2046258c726cb1e8cec4ae7290");
    assert.notDeepEqual(oldHtml,actualFile("tests/fixtures/p63-index.html"));assert.notDeepEqual(oldApp,actualFile("tests/fixtures/p63-app.js"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.equal(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),p64Assets);assert.equal(Object.keys(oldPins).length,12);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-64-capability-fallback",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-ambiguity-disclosure",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-ambiguity-disclosure"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml],["./physical-panel.911008d54f0be420.js",actualFile("physical-panel.c170e8dedc338574.js")],["./physical-loader.0d41ce9ae5243e0f.js",actualFile("physical-loader.368aa941b0a2045d.js")]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});


test("P67 refuses exact P65 root/index, panel/loader and old detector independently while the P65 and future graphs stay intact",async()=>{
    const oldHtml=actualFile("tests/fixtures/p65-index.html"),oldApp=actualFile("tests/fixtures/p65-app.js"),oldRaw=actualFile("tests/fixtures/p65-sw.js");
    assert.equal(hash(oldHtml),"7b850e057498d85a0e625f59229f4cf1352fddf89fc6c5957e6b6d09fcc8a4b0");assert.equal(hash(oldApp),"306efa54de41be9f90c8bb912bdcf2b170e2a664b4ffce3514b95bad191a618b");assert.equal(hash(oldRaw),"b592199302268d611354cf6f0180b790c2f780f197042ed1da47846c9f52e8bf");
    assert.notDeepEqual(oldHtml,actualFile("tests/fixtures/p64-index.html"));assert.deepEqual(oldApp,actualFile("tests/fixtures/p64-app.js"));assert.notEqual(hash(oldHtml),pins["./index.html"]);assert.equal(hash(oldApp),pins["./app.js"]);
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    const oldFile=name=>name==="index.html"?oldHtml:name==="app.js"?oldApp:actualFile(name);
    assert.deepEqual(Object.keys(oldPins),p65Assets);assert.equal(Object.keys(oldPins).length,12);
    for(const [p,d] of Object.entries(oldPins))assert.equal(hash(oldFile(fileFor(p))),d);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),prior="prototype-65-ambiguity-disclosure",current="prototype-67-activation-retirement";
        const old=worker(store,mount,prior,oldFile,{sourceOverride:oldRaw.toString()});
        const future=worker(store,mount,"future-ambiguity-disclosure",actualFile);
        await old.install();await old.activate();await future.install();
        const oldKey=[...store.entries.keys()].find(k=>k.endsWith(":"+prior)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(":future-ambiguity-disclosure"));
        for(const [target,wrong] of [["./",oldHtml],["./index.html",oldHtml],["./physical-panel.911008d54f0be420.js",actualFile("physical-panel.ee775f64b6ff65f2.js")],["./physical-loader.0d41ce9ae5243e0f.js",actualFile("physical-loader.c4978a7536c53b60.js")],["./layout_fixer_detection.497971c867ee0c37.js",actualFile("layout_fixer_detection.js")]]){
            assert.notEqual(hash(wrong),pins[target]);
            const bad=worker(store,mount,current,actualFile,{reloadHook:(_request,url)=>url.href===new URL(target,new URL(mount,origin)).href?fixtureResponse(url.href,wrong):null});
            await assert.rejects(bad.install(),/Pinned shell content mismatch/);
            assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));assert.ok(![...store.entries.keys()].some(k=>k.endsWith(":"+current)));
            for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        }
        const next=worker(store,mount,current,actualFile);await next.install();assert.ok(store.entries.has(oldKey)&&store.entries.has(futureKey));
        for(const asset of Object.keys(oldPins))assert.deepEqual(await bytes(await old.request(asset,asset==="./"?"navigate":undefined)),oldFile(fileFor(asset)));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await next.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
        await next.activate();assert.ok(!store.entries.has(oldKey));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==="./"?"navigate":undefined)),actualFile(fileFor(asset)));
    }
});

test('stable P65 and immutable P67 detectors repair only with their own pinned body',async()=>{
    const oldHtml=actualFile('tests/fixtures/p65-index.html'),oldApp=actualFile('tests/fixtures/p65-app.js'),oldRaw=actualFile('tests/fixtures/p65-sw.js');
    const oldName='layout_fixer_detection.js',newName='layout_fixer_detection.497971c867ee0c37.js';
    const oldPins=JSON.parse(oldRaw.toString().match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    assert.deepEqual(Object.keys(oldPins),p65Assets);assert.equal(hash(actualFile(oldName)),oldPins['./'+oldName]);assert.equal(hash(actualFile(newName)),pins['./'+newName]);assert.notEqual(oldPins['./'+oldName],pins['./'+newName]);
    const oldFile=name=>name==='index.html'?oldHtml:name==='app.js'?oldApp:actualFile(name);
    for(const mount of ['/','/layout-fixer/'])for(const oldVersion of [true,false]){
        const store=createStorage(),name=oldVersion?oldName:newName,wrongName=oldVersion?newName:oldName,revision=oldVersion?'prototype-65-ambiguity-disclosure':'prototype-67-activation-retirement';
        const resource=oldVersion?oldFile:actualFile,scope=new URL(mount,origin),target=new URL(name,scope).href;
        let wrong=false;
        const w=worker(store,mount,revision,resource,{sourceOverride:oldVersion?oldRaw.toString():undefined,reloadHook:(_req,url)=>wrong&&url.href===target?fixtureResponse(url.href,actualFile(wrongName)):null});
        await w.install();await w.activate();const future=worker(store,mount,'future-detector-graph',actualFile);await future.install();
        const activeKey=[...store.entries.keys()].find(k=>k.endsWith(':'+revision)),futureKey=[...store.entries.keys()].find(k=>k.endsWith(':future-detector-graph'));
        const current=store.entries.get(activeKey);current.delete(target);w.reloads.length=0;wrong=true;
        assert.equal((await w.request('index.html','navigate')).status,503);assert.deepEqual(w.reloads,[]);
        assert.equal((await w.request('index.html?lf-repair=1','navigate')).status,503);assert.deepEqual(w.reloads,[target]);assert.ok(!current.has(target));assert.ok(store.entries.has(futureKey));
        for(const asset of Object.keys(oldVersion?oldPins:pins))if(fileFor(asset)!==name){const cached=current.get(new URL(asset,scope).href);assert.ok(cached);assert.deepEqual(await bytes(cached.clone()),resource(fileFor(asset)));}
        wrong=false;const repaired=await w.request('index.html?lf-repair=1','navigate');assert.equal(repaired.status,200);assert.deepEqual(await bytes(repaired),resource('index.html'));assert.deepEqual(w.reloads,[target,target]);assert.deepEqual(await bytes(current.get(target).clone()),resource(name));assert.ok(store.entries.has(futureKey));
        for(const asset of expectedAssets)assert.deepEqual(await bytes(await future.request(asset,asset==='./'?'navigate':undefined)),actualFile(fileFor(asset)));
    }
});

test("activation verifies current graph after cache key enumeration; known predecessor survives an observed fault",async()=>{
    const revision=source.match(/const SHELL_REVISION = "([^"]+)";/)[1];
    for(const mount of ["/","/layout-fixer/"])for(const fault of ["evict","corrupt"]){
        const store=createStorage(),scope=new URL(mount,origin),key=r=>"layout-fixer-shell:"+encodeURIComponent(scope.href)+":"+r;
        const priorRevision="prototype-65-ambiguity-disclosure",oldKey=key(priorRevision),newKey=key(revision),futureKey=key("future-activation-order");
        const siblingKey="layout-fixer-shell:"+encodeURIComponent(new URL("/other/",origin).href)+":"+priorRevision;
        const enumerate=store.api.keys.bind(store.api);
        let armed=false,fired=0;
        store.api.keys=async()=>{
            const keys=await enumerate();
            if(armed){
                armed=false;fired++;
                if(fault==="evict")store.entries.delete(newKey);
                else{
                    const url=new URL("./app.js",scope).href;
                    store.entries.get(newKey).set(url,fixtureResponse(url,"wrong body after enumeration"));
                }
            }
            return keys;
        };
        const prior=worker(store,mount,priorRevision,file=>"prior "+file,{fixturePins:true});
        const next=worker(store,mount,revision,actualFile);
        const future=worker(store,mount,"future-activation-order",file=>"future "+file,{fixturePins:true});
        const sibling=worker(store,"/other/",priorRevision,file=>"sibling "+file,{fixturePins:true});
        await prior.install();await prior.activate();await next.install();await future.install();await sibling.install();
        const oldBucket=store.entries.get(oldKey),futureBucket=store.entries.get(futureKey),siblingBucket=store.entries.get(siblingKey);
        assert.equal(oldBucket.size,expectedAssets.length);assert.equal(futureBucket.size,expectedAssets.length);
        const oldText=await asText(await prior.request("./app.js"));
        armed=true;
        await assert.rejects(next.activate(),fault==="evict"?/Missing pinned shell asset/:/Pinned shell content mismatch/);
        assert.equal(fired,1);
        assert.equal(store.entries.get(oldKey),oldBucket);
        assert.equal(store.entries.get(futureKey),futureBucket);
        assert.equal(store.entries.get(siblingKey),siblingBucket);
        assert.equal(await asText(await prior.request("./app.js")),oldText);
        assert.deepEqual(next.counts(),[0,0,0]);
    }
});

test("P67 naturally retires the exact P66 worker graph with identical pinned shell bodies",async()=>{
    const raw=actualFile("tests/fixtures/p66-sw.js");
    assert.equal(createHash("sha1").update(Buffer.concat([Buffer.from("blob "+raw.length+"\0"),raw])).digest("hex"),"2340ecf91285338baf0d9be558e8a2bffd050a00");
    const previous=raw.toString("utf8"),oldPins=JSON.parse(previous.match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
    assert.deepEqual(oldPins,pins);assert.equal(Object.keys(pins).length,12);
    const oldHtml=actualFile("tests/fixtures/p66-index.html"),oldApp=actualFile("tests/fixtures/p66-app.js");
    assert.deepEqual(oldHtml,actualFile("index.html"));assert.deepEqual(oldApp,actualFile("app.js"));
    const oldFile=file=>file==="index.html"?oldHtml:file==="app.js"?oldApp:actualFile(file);
    for(const mount of ["/","/layout-fixer/"]){
        const store=createStorage(),scope=new URL(mount,origin),key=r=>"layout-fixer-shell:"+encodeURIComponent(scope.href)+":"+r;
        const prior=worker(store,mount,"prototype-66-draft-detector-parity",oldFile,{sourceOverride:previous});
        const next=worker(store,mount,"prototype-67-activation-retirement",actualFile);
        const future=worker(store,mount,"future-after-p67",file=>"future "+file,{fixturePins:true});
        await prior.install();await prior.activate();await next.install();await future.install();
        assert.ok(store.entries.has(key("prototype-66-draft-detector-parity")));assert.ok(store.entries.has(key("prototype-67-activation-retirement")));assert.ok(store.entries.has(key("future-after-p67")));
        assert.deepEqual(await bytes(await prior.request("./index.html","navigate")),oldHtml);
        assert.deepEqual(await bytes(await next.request("./index.html","navigate")),oldHtml);
        await next.activate();assert.ok(!store.entries.has(key("prototype-66-draft-detector-parity")));assert.ok(store.entries.has(key("prototype-67-activation-retirement")));assert.ok(store.entries.has(key("future-after-p67")));
        assert.deepEqual(next.counts(),[0,0,0]);
    }
});
