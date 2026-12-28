"use strict";
// Bump this whenever the deployed shell files change.
const SHELL_REVISION = "prototype-67-activation-retirement";
const SCOPE = new URL(self.registration.scope);
const SCOPE_CACHE_PREFIX = "layout-fixer-shell:" + encodeURIComponent(SCOPE.href) + ":";
const CACHE_NAME = SCOPE_CACHE_PREFIX + SHELL_REVISION;
// Retire only explicit known predecessor revisions. An installing/waiting
// future worker may already have staged its own cache during activation.
const RETIRED_REVISIONS = ["6","prototype-15-recovered","prototype-21-compiled-clipboard","prototype-22-ingest-lifecycle","prototype-23-shell-integrity","prototype-24-ingest-undo","prototype-25-explicit-repair","prototype-26-picker-admission","prototype-27-ime-events","prototype-28-history-focus","prototype-29-review-undo","prototype-30-clear-confirm","prototype-31-literal-input","prototype-32-physical-ime","prototype-33-profile-chooser","prototype-34-last-word-boundary","prototype-35-lossless-chooser","prototype-36-download-lifetime","prototype-37-maskable-ingest","prototype-38-copy-visibility","prototype-39-accent-contrast","prototype-40-control-boundaries","prototype-41-touch-targets","prototype-42-editor-actions","prototype-45-recovered-editor","prototype-46-tool-targets","prototype-47-lossless-status","prototype-48-editor-admission","prototype-49-tool-admission","prototype-50-tajik-selection","prototype-51-history-visibility","prototype-52-control-semantics","prototype-53-no-result-swap","prototype-54-ime-input","prototype-55-download-visibility","prototype-56-editor-quota","prototype-57-review-direction","prototype-58-empty-paste","prototype-59-paste-guidance","prototype-60-history-durability","prototype-61-keyboard-preview","prototype-62-loader-focus","prototype-63-workflow-help","prototype-64-capability-fallback","prototype-65-ambiguity-disclosure","prototype-66-draft-detector-parity"];
const APP_SHELL = [
  "./",
  "./index.html",
  "./app.js",
  "./layout_fixer_detection.497971c867ee0c37.js",
  "./lossless-worker.d47dea7070e50e09.js",
  "./lossless-panel.8721174f7fe3a72f.js",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/layout-fixer-hero.svg",
  "./physical-panel.911008d54f0be420.js",
  "./physical-loader.0d41ce9ae5243e0f.js",
  "./assets/icon-maskable.62549ebe808aa271.svg"
].map(path => new URL(path, SCOPE).href);
const SHELL_DOCUMENT = new URL("./index.html", SCOPE).href;
const SHELL_URLS = new Set(APP_SHELL);
const SHELL_DIGESTS = new Map(Object.entries({
  "./": "a105163189bb650dc716b13c507efcfe5ba24c0a76876f53f60a07d11f66a7e7",
  "./index.html": "a105163189bb650dc716b13c507efcfe5ba24c0a76876f53f60a07d11f66a7e7",
  "./app.js": "306efa54de41be9f90c8bb912bdcf2b170e2a664b4ffce3514b95bad191a618b",
  "./layout_fixer_detection.497971c867ee0c37.js": "497971c867ee0c37127996d5309c63af92f926d6d7024e8722bdc61289b7327a",
  "./lossless-worker.d47dea7070e50e09.js": "d47dea7070e50e09e74488c8d6d1f67d859c787fae22ee106d6aae39e8e8d29b",
  "./lossless-panel.8721174f7fe3a72f.js": "8721174f7fe3a72f252d15e4ee55ec070931a696abc8a2ce4bced5f9f07f0a89",
  "./manifest.webmanifest": "14be93a39da0ff0c625950a880e906362ea41ee474b03400dccf2cb8bc9cb13c",
  "./assets/icon.svg": "c56bd63547a1279390278e0553f270d9a768eaa490d6d5ea823229b969e79fbc",
  "./assets/layout-fixer-hero.svg": "3647d8f044cfb4a6dbb230ad81292b30165a1ef5d1cc5b205f67d3d40c210eee",
  "./physical-panel.911008d54f0be420.js": "911008d54f0be4206e4822985ccd7782257b2bdbf98438b97d1b9e384dfad836",
  "./physical-loader.0d41ce9ae5243e0f.js": "0d41ce9ae5243e0f61cb76fe27af5c5a7d6faf91128c09f8b2c6f79c19693570",
  "./assets/icon-maskable.62549ebe808aa271.svg": "62549ebe808aa271aa68e577fd0e789ede2778631c4402706897af2f5e93961e"
}).map(([path,digest])=>[new URL(path,SCOPE).href,digest]));

const MAX_SHELL_ASSET_BYTES = 512 * 1024;

function expectedMime(url) {
  const path = new URL(url).pathname;
  if (path.endsWith(".js")) return ["text/javascript","application/javascript"];
  if (path.endsWith(".webmanifest")) return ["application/manifest+json","application/json"];
  if (path.endsWith(".svg")) return ["image/svg+xml"];
  return ["text/html"];
}

// Retain the exact native Response (including its URL), but verify a clone.
// A single chunk can be allocated by the browser before our byte limit is
// checked. This bounds accumulated verification bytes, not browser RSS.
async function verifyResponse(response, url, digest) {
  if (!response) throw new Error("Missing pinned shell asset");
  const mime = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (response.status !== 200 || response.redirected || response.url !== url ||
      !expectedMime(url).includes(mime) || !response.body) {
    response.body?.cancel().catch(()=>{});
    throw new Error("Pinned shell response metadata mismatch");
  }
  const reader = response.clone().body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_SHELL_ASSET_BYTES) throw new Error("Pinned shell asset too large");
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset=0;
    for (const chunk of chunks) { bytes.set(chunk,offset); offset+=chunk.byteLength; }
    const hash = await crypto.subtle.digest("SHA-256",bytes);
    const actual = Array.from(new Uint8Array(hash), byte=>byte.toString(16).padStart(2,"0")).join("");
    if (actual !== digest) throw new Error("Pinned shell content mismatch");
    return response;
  } catch (error) {
    // Tee cancellation may wait for the other branch. Cancel both without
    // blocking the failed request on cancellation settlement.
    reader.cancel().catch(()=>{});
    response.body.cancel().catch(()=>{});
    throw error;
  } finally { reader.releaseLock(); }
}

async function verifiedAsset(cache,url) {
  return verifyResponse(await cache.match(url),url,SHELL_DIGESTS.get(url));
}

async function verifiedDocument(cache,url=SHELL_DOCUMENT) {
  // Validate the whole offline dependency graph, not only the entry HTML.
  // Preserve the checked entry response for return; do not read it again.
  let entry;
  try {
    for (const asset of SHELL_URLS) {
      const response=await verifiedAsset(cache,asset);
      if (asset===url) entry=response;
      else response.body.cancel().catch(()=>{});
    }
    return entry;
  } catch (error) {
    entry?.body.cancel().catch(()=>{});
    throw error;
  }
}

// Repair is opt-in and confined to the active release's pinned static files.
// It is safe to keep individually verified repairs after a partial failure:
// nothing is removed, unrelated caches and newer release bytes stay untouched.
let repairFlight=null;
async function repairShell() {
  if (repairFlight) return repairFlight;
  const operation=(async()=>{
    const cache=await caches.open(CACHE_NAME);
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    try {
      for (const [url,digest] of SHELL_DIGESTS) {
        try {
          const existing=await verifiedAsset(cache,url);
          existing.body.cancel().catch(()=>{});
          continue;
        } catch {}
        if (controller.signal.aborted) throw new Error("Shell repair timed out");
        const request=new Request(url,{cache:"reload",redirect:"error",credentials:"same-origin",
          referrerPolicy:"no-referrer",signal:controller.signal});
        const response=await verifyResponse(await fetch(request),url,digest);
        if (controller.signal.aborted) {
          response.body.cancel().catch(()=>{});
          throw new Error("Shell repair timed out");
        }
        await cache.put(url,response);
      }
    } finally { clearTimeout(timeout); }
  })();
  repairFlight=operation;
  try { await operation; }
  finally { if (repairFlight===operation) repairFlight=null; }
}

function nestedOfflinePage(incomplete=false) {
  const editor = SHELL_DOCUMENT.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const repair = editor + "?lf-repair=1";
  const content = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Layout Fixer — Offline</title><main>
<h1>Layout Fixer</h1>
${incomplete ? `<p>The saved editor is incomplete. Reconnect and try repairing this exact version. If repair fails, close all editor tabs and try again after a verified update.</p>
<p lang="tg">Муҳаррири захирашуда нопурра аст. Ба интернет пайваст шавед ва ҳамин версияро барқарор кунед. Агар нашуд, ҳамаи ҷадвалҳои муҳаррирро пӯшед ва пас аз навсозӣ боз кӯшиш кунед.</p>
<p lang="ru">Сохранённый редактор неполон. Подключитесь к интернету и восстановите эту версию. Если не получилось, закройте все вкладки и повторите после проверенного обновления.</p>
<p><a href="${repair}">Repair saved editor · <span lang="tg">Барқарор кардани муҳаррир</span> · <span lang="ru">Восстановить редактор</span></a></p>` : `<p>This page is unavailable offline.</p>
<p lang="tg">Ин саҳифа бе интернет дастрас нест.</p>
<p lang="ru">Эта страница недоступна без интернета.</p>
<p><a href="${editor}">Open Layout Fixer</a></p>`}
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
      for (const [url, expected] of SHELL_DIGESTS) {
        const request = new Request(url,{cache:"reload",redirect:"error",credentials:"same-origin"});
        const response = await verifyResponse(await fetch(request),url,expected);
        await cache.put(url,response);
      }
      const document = await verifiedDocument(cache);
      document.body.cancel().catch(()=>{});
    } catch (error) {
      await caches.delete(CACHE_NAME);
      throw error;
    }
  })());
  // Let controlled pages close before a new worker serves their asset URLs.
});

self.addEventListener("activate", event => {
  event.waitUntil((async()=>{
    // An interrupted install or storage eviction must not erase prior bytes.
    const keys=await caches.keys();
    const cache=await caches.open(CACHE_NAME);
    const document=await verifiedDocument(cache);
    document.body.cancel().catch(()=>{});
    const retired=new Set(RETIRED_REVISIONS.map(revision=>SCOPE_CACHE_PREFIX+revision));
    await Promise.all(keys.filter(key=>retired.has(key)&&key!==CACHE_NAME).map(key=>caches.delete(key)));
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== SCOPE.origin ||
      !url.pathname.startsWith(SCOPE.pathname)) return;

  const canonicalUrl = new URL(url.pathname, SCOPE.origin).href;
  if (SHELL_URLS.has(canonicalUrl)) {
    // Never substitute an asset from a different release if the cache is lost.
    event.respondWith((async()=>{
      const isDocument=canonicalUrl===SCOPE.href||canonicalUrl===SHELL_DOCUMENT;
      try {
        const cache=await caches.open(CACHE_NAME);
        return isDocument ? await verifiedDocument(cache,canonicalUrl) : await verifiedAsset(cache,canonicalUrl);
      } catch {
        if (isDocument && request.mode==="navigate" && url.search==="?lf-repair=1") {
          try {
            await repairShell();
            // Reopen and revalidate every dependency before returning any HTML.
            return await verifiedDocument(await caches.open(CACHE_NAME),canonicalUrl);
          } catch {}
        }
        return request.mode==="navigate" ? nestedOfflinePage(true) : Response.error();
      }
    })());
    return;
  }

  if (request.mode !== "navigate") return;
  event.respondWith(fetch(request).catch(async error => {
    const cache = await caches.open(CACHE_NAME);
    // Retain the original network error if no document exists at all.
    if (!await cache.match(SHELL_DOCUMENT)) throw error;
    try {
      const shell = await verifiedDocument(cache);
      // Relative editor assets only resolve correctly in the scope directory.
      if (new URL(".",url).pathname===SCOPE.pathname) return shell;
      shell.body.cancel().catch(()=>{});
      return nestedOfflinePage();
    } catch { return nestedOfflinePage(true); }
  }));
});
