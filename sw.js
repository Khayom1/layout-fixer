"use strict";
// Bump this whenever the deployed shell files change.
const SHELL_REVISION = "prototype-15-recovered";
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
  "./physical-panel.1b40d7d347f95727.js",
  "./physical-loader.3d0af01a809b070e.js"
].map(path => new URL(path, SCOPE).href);
const SHELL_DOCUMENT = new URL("./index.html", SCOPE).href;
const SHELL_URLS = new Set(APP_SHELL);
const SHELL_DIGESTS = new Map(Object.entries({
  "./": "94e50f23c0cc360a22e7c1f3c18b6d7f0e58dd4f548897d8a15cf64d7cebe66c",
  "./index.html": "94e50f23c0cc360a22e7c1f3c18b6d7f0e58dd4f548897d8a15cf64d7cebe66c",
  "./app.js": "1e6bd358a521b282a7493648a6d360723b772153eb004e843243f853e7d0aefc",
  "./layout_fixer_detection.js": "1ac62dd595cb5fd641014504c3443f9d278cfe30c22f4ee39689576a746fe266",
  "./lossless-worker.d47dea7070e50e09.js": "d47dea7070e50e09e74488c8d6d1f67d859c787fae22ee106d6aae39e8e8d29b",
  "./lossless-panel.879304d4153fccde.js": "879304d4153fccdedb48d807b5100332c35904f1c08175803c01b2935107ce78",
  "./manifest.webmanifest": "6bb5aeb367d9b4ecf20cb7b1c5ee9823a52d28f24f09d2cbefd6042d84445489",
  "./assets/icon.svg": "c56bd63547a1279390278e0553f270d9a768eaa490d6d5ea823229b969e79fbc",
  "./assets/layout-fixer-hero.svg": "7a1dfe0479875470d1d72b6f027446bfd903d4077c900e0f7a65fc53b4ae4330",
  "./physical-panel.1b40d7d347f95727.js": "1b40d7d347f957278bc239db82f89b0d76507bde1a8d69f854dcebaf6b04c6fb",
  "./physical-loader.3d0af01a809b070e.js": "3d0af01a809b070e927ecb8d55f0b3cd63c7589b0644643d313c91f076ae4f4f"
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
