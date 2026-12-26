# Browser acceptance

The public repository's browser-validation workflow uses the documented Chrome and ChromeDriver already installed on a standard Ubuntu 24.04 GitHub-hosted runner. It uses Python's standard library and the W3C WebDriver protocol, without package downloads, deployment, secrets or a persistent browser profile.

Locally, when Chrome/Chromium and ChromeDriver are both installed:

```bash
python3 scripts/browser_acceptance.py
# Once the selection-review editor is present:
python3 scripts/browser_acceptance.py --expect-review
```

The test serves only the application shell from a disposable loopback origin, records the actual Chrome version, verifies a controlled service worker, conversion and an actual TXT download. The composition additionally checks default Off history and explicit tab-only history, explicit selection review/undo and actual browser File rejection. It first proves an online missing path remains HTTP 404. It then drops new loopback connections without returning any HTTP response, checks a unique nested offline navigation, scoped fallback link and cached conversion, shuts down the origin, verifies the loopback port is unreachable, and checks another unique nested navigation and cached conversion. A failure retains the real document status, service-worker and bounded DOM/network diagnostic; the fallback assertion is unchanged. For the editor/engine composition it also checks canonical Tajik conversion and raw source preservation.

The composed draft workflow checks out one coherent candidate tree, rather than merging older branch heads inside the runner. It runs the engine and offline fixtures, then actual browser acceptance. Separate editor and file-CLI jobs cover actual Chromium interactions and native filesystems, respectively.

The staged upgrade checks use three explicitly pinned previous shells: the historical 4.3 snapshot, a disposable revision-6 composition of the exact former editor and worker commits, and the exact merged digest-pinned main commit dd37f8e5bc3e091f1dddfcec8cbf257a55665892. They verify rejection of a missing entry, actual prior app bytes, and an unrelated HTTP 200 response; preservation of the old cache; waiting and activation; all eleven exact candidate URL digests; and continued coherent HTML when only origin bytes change. Legacy unscoped cache retention is checked separately from owned scoped-cache removal. The full revision-6 check then exercises explicit language preference across online and offline reloads, strict UTF-8 file selection, native download and 2 MiB round-trip, actual lazy profile loading, custom profile import, synthetic clipboard adapter, focus and 320/360 px layouts in English, Russian, and Tajik.

The new prior-main check independently verifies the previous worker, all eleven old URL digests, and complete new activation. This added native fixture has only been compiled locally; execution awaits fresh hosted validation. Local Node and Python acceptance is not a substitute for these hosted native jobs. The exact development tree `5e0c1db3c92a9abb74cd25f1c0717fcc24c5513d` passed actual desktop Chromium 158 acceptance in [the composed browser job](https://github.com/Khayom1/layout-fixer/actions/runs/51651603316) and [editor job](https://github.com/Khayom1/layout-fixer/actions/runs/51651603355). Both synthetic previous-shell upgrades and all eleven candidate URL digests passed, including actual origin shutdown and the file/profile controls. Main-editor 200% zoom and EN/RU/TG 320/360 px viewports passed. No physical Galaxy A35, screen reader, installed Android/iOS PWA, real OS clipboard, or cross-browser compatibility claim is made. Any changed tree needs fresh evidence. These are disposable loopback tests, not deployment or claims about previously served production versions.


### Local candidate: shell integrity after installation

The next isolated worker candidate validates every fetched shell response
before staging it: exact URL, no redirects, HTTP 200, allowed MIME type and
pinned SHA-256. Verification accumulates at most 512 KiB per response; browser
network buffers and individual chunks are outside that measurement. Full shell
validation occurs before activation and before returning offline editor HTML;
each individual cached asset is also checked before it is served. Missing or
corrupted content fails closed instead of borrowing another release's bytes.
An incomplete navigation returns an English, Tajik and Russian recovery page
without editor scripts. This is an integrity check, not automatic cache repair.

Only explicitly named predecessor revisions are retired after successful
activation; unknown future/scoped, sibling and unscoped legacy caches remain
untouched. A separate bounded retirement policy is still required for unknown
historic caches. The worker never forces a waiting update or activates it over
the existing controlled tab. The current remote draft remains unchanged.

Local synthetic worker tests cover metadata faults, missing assets at
activation, altered cached bytes, bounded verification and preservation of
future caches. The prepared native fixture adds actual local HTTP partial
status, wrong MIME and redirect responses, a future cache, corrupt or missing
cached assets and 12 informational desktop offline graph-verification timings.
Native execution, mobile/browser compatibility and exact-host MIME support are
not yet verified for this candidate.

### Explicit same-version shell recovery (next candidate)

An incomplete active offline shell returns a static multilingual recovery page
instead of mixed-version HTML or JavaScript. The repair link initiates recovery
only from an explicit canonical document navigation with the exact repair query.
It fetches only missing or invalid static assets, with canonical URLs, strict
metadata and the active worker's SHA-256 pins. It does not transmit editor text,
automatically retry, clear other caches, force activation or borrow assets from
another deployed revision. A failed repair may leave individually verified
assets in place; the complete graph must verify before HTML is served. Concurrent
repair requests share one worker-local operation. Network repair has a 15-second
abort deadline, not a guaranteed end-to-end browser response deadline.

The prepared native fixture removes one cached script, confirms ordinary
navigation leaves it missing, rejects bytes from the prior deployed revision,
then explicitly repairs it from the correct loopback origin. This is not yet
native browser or physical Android evidence. If the origin no longer serves
the active pinned release, update to a verified newer release instead.
