"use strict";
// Bump this whenever the deployed shell files change.
const SHELL_REVISION = "prototype-21-compiled-clipboard";
const SCOPE = new URL(self.registration.scope);
const SCOPE_CACHE_PREFIX = "layout-fixer-shell:" + encodeURIComponent(SCOPE.href) + ":";
const CACHE_NAME = SCOPE_CACHE_PREFIX + SHELL_REVISION;
const APP_SHELL = [
  "./",
  "./index.html",
  "./app.js",
  "./layout_fixer_detection.js",
  "./lossless-worker.d47dea7070e50e09.js",
  "./lossless-panel.879304d4153fccde.js",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/layout-fixer-hero.svg",
  "./physical-panel.19ca02941a14f251.js",
  "./physical-loader.37245e38937f030a.js"
].map(path => new URL(path, SCOPE).href);
const SHELL_DOCUMENT = new URL("./index.html", SCOPE).href;
const SHELL_URLS = new Set(APP_SHELL);
const SHELL_DIGESTS = new Map(Object.entries({
  "./": "34bff351e3897db6e64d25c604fcc8138a497fae799146168c366784651e2b7b",
  "./index.html": "34bff351e3897db6e64d25c604fcc8138a497fae799146168c366784651e2b7b",
  "./app.js": "0be574d100584fcbc42a5dddc3c010a0fa5eeac32f173ce035bf15b92cc0bcfe",
  "./layout_fixer_detection.js": "1ac62dd595cb5fd641014504c3443f9d278cfe30c22f4ee39689576a746fe266",
  "./lossless-worker.d47dea7070e50e09.js": "d47dea7070e50e09e74488c8d6d1f67d859c787fae22ee106d6aae39e8e8d29b",
  "./lossless-panel.879304d4153fccde.js": "879304d4153fccdedb48d807b5100332c35904f1c08175803c01b2935107ce78",
  "./manifest.webmanifest": "6bb5aeb367d9b4ecf20cb7b1c5ee9823a52d28f24f09d2cbefd6042d84445489",
  "./assets/icon.svg": "c56bd63547a1279390278e0553f270d9a768eaa490d6d5ea823229b969e79fbc",
  "./assets/layout-fixer-hero.svg": "3647d8f044cfb4a6dbb230ad81292b30165a1ef5d1cc5b205f67d3d40c210eee",
  "./physical-panel.19ca02941a14f251.js": "19ca02941a14f2515ecfa17e1e95355c68c452763d14b3daea0e01c11d0267a4",
  "./physical-loader.37245e38937f030a.js": "37245e38937f030a6db0ed55379d07de8a346a1cda3256fb93ffc42f6678cc0b"
}).map(([path,digest])=>[new URL(path,SCOPE).href,digest]));

function nestedOfflinePage() {
  const editor = SHELL_DOCUMENT.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const content = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Layout Fixer — Offline</title><main>
<h1>Layout Fixer</h1>
<p>This page is unavailable offline.</p>
<p lang="tg">Ин саҳифа бе интернет дастрас нест.</p>
<p lang="ru">Эта страница недоступна без интернета.</p>
<p><a href="${editor}">Open Layout Fixer</a></p>
</main></html>`;
  return new Response(content, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    // A deployed shell revision must never be reused for different bytes.
    if (SHELL_DIGESTS.size !== SHELL_URLS.size || [...SHELL_URLS].some(url=>!SHELL_DIGESTS.has(url))) {
      throw new Error("Incomplete pinned shell digest set");
    }
    if ((await caches.keys()).includes(CACHE_NAME)) throw new Error("Shell revision already exists");
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(APP_SHELL.map(url => new Request(url, { cache: "reload" })));
      for (const [url, expected] of SHELL_DIGESTS) {
        const response = await cache.match(url);
        if (!response || !response.ok) throw new Error("Missing pinned shell asset");
        const digest = await crypto.subtle.digest("SHA-256", await response.arrayBuffer());
        const actual = Array.from(new Uint8Array(digest), byte=>byte.toString(16).padStart(2,"0")).join("");
        if (actual !== expected) throw new Error("Pinned shell content mismatch");
      }
    } catch (error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }
  })());
  // Let controlled pages close before a new worker serves their asset URLs.
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    // Legacy caches have no owner scope; leave them alone.
    keys.filter(key => key.startsWith(SCOPE_CACHE_PREFIX) && key !== CACHE_NAME)
        .map(key => caches.delete(key))
  )));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== SCOPE.origin ||
      !url.pathname.startsWith(SCOPE.pathname)) return;

  const canonicalUrl = new URL(url.pathname, SCOPE.origin).href;
  if (SHELL_URLS.has(canonicalUrl)) {
    // Never substitute an asset from a different release if the cache is lost.
    event.respondWith(caches.open(CACHE_NAME).then(async cache =>
      (await cache.match(canonicalUrl)) || Response.error()
    ));
    return;
  }

  if (request.mode !== "navigate") return;
  event.respondWith(fetch(request).catch(async error => {
    const cache = await caches.open(CACHE_NAME);
    const shell = await cache.match(SHELL_DOCUMENT);
    if (!shell) throw error;
    // Relative editor assets only resolve correctly in the scope directory.
    return new URL(".", url).pathname === SCOPE.pathname ? shell : nestedOfflinePage();
  }));
});
