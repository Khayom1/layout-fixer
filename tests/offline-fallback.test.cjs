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
    "physical-loader.37245e38937f030a.js", "lossless-panel.879304d4153fccde.js",
];
const expectedAssets = [
    "./", "./index.html", "./app.js", "./layout_fixer_detection.js",
    "./lossless-worker.d47dea7070e50e09.js", "./lossless-panel.879304d4153fccde.js",
    "./manifest.webmanifest", "./assets/icon.svg", "./assets/layout-fixer-hero.svg",
    "./physical-panel.19ca02941a14f251.js", "./physical-loader.37245e38937f030a.js",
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
    data.delete(origin+"/physical-panel.19ca02941a14f251.js");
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
    const store=createStorage(),old=worker(store,"/layout-fixer/","prototype-15-recovered",actualFile),prior=worker(store,"/layout-fixer/","prototype-26-picker-admission",actualFile),candidate=worker(store,"/layout-fixer/","prototype-27-ime-events",actualFile),future=worker(store,"/layout-fixer/","future-unknown",actualFile),sibling=worker(store,"/other/","prototype-15-recovered",actualFile);
    await old.install();await prior.install();await candidate.install();await future.install();await sibling.install();
    store.entries.set("layout-fixer-v4-3",new Map());await candidate.activate();
    const keys=[...store.entries.keys()];
    assert.equal(keys.length,4);
    assert.ok(keys.some(k=>k.endsWith(":future-unknown")));
    assert.ok(keys.some(k=>k.includes(encodeURIComponent(origin+"/other/"))&&k.endsWith(":prototype-15-recovered")));
    assert.ok(keys.includes("layout-fixer-v4-3"));
    assert.deepEqual(await bytes(await future.request("app.js")),actualFile("app.js"));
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
    assert.equal(store.entries.get(key).size,11);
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
