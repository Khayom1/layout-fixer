"use strict";
// Bump this whenever the deployed shell files change.
const SHELL_REVISION = "6";
const SCOPE = new URL(self.registration.scope);
const SCOPE_CACHE_PREFIX = "layout-fixer-shell:" + encodeURIComponent(SCOPE.href) + ":";
const CACHE_NAME = SCOPE_CACHE_PREFIX + SHELL_REVISION;
const APP_SHELL = [
  "./",
  "./index.html",
  "./app.js",
  "./layout_fixer_detection.js",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/layout-fixer-hero.svg"
].map(path => new URL(path, SCOPE).href);
const SHELL_DOCUMENT = new URL("./index.html", SCOPE).href;
const SHELL_URLS = new Set(APP_SHELL);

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
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    cache.addAll(APP_SHELL.map(url => new Request(url, { cache: "reload" })))
  ));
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
