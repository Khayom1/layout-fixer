# Browser acceptance

The public repository's browser-validation workflow uses the documented Chrome and ChromeDriver already installed on a standard Ubuntu 24.04 GitHub-hosted runner. It uses Python's standard library and the W3C WebDriver protocol, without package downloads, deployment, secrets or a persistent browser profile.

Locally, when Chrome/Chromium and ChromeDriver are both installed:

```bash
python3 scripts/browser_acceptance.py
# Once the selection-review editor is present:
python3 scripts/browser_acceptance.py --expect-review
```

The test serves only the application shell from a disposable loopback origin, records the actual Chrome version, verifies a controlled service worker, conversion and an actual TXT download. The composition additionally checks tab-only history, explicit selection review/undo and actual browser File rejection. It first proves an online missing path remains HTTP 404. It then drops new loopback connections without returning any HTTP response, checks a unique nested offline navigation, scoped fallback link and cached conversion, shuts down the origin, verifies the loopback port is unreachable, and checks another unique nested navigation and cached conversion. A failure retains the real document status, service-worker and bounded DOM/network diagnostic; the fallback assertion is unchanged. For the editor/engine composition it also checks canonical Tajik conversion and raw source preservation.

The composed draft workflow checks out one coherent candidate tree, rather than merging older branch heads inside the runner. It runs the engine and offline fixtures, then actual browser acceptance. Separate editor and file-CLI jobs cover actual Chromium interactions and native filesystems, respectively.

The staged upgrade checks use two explicit previous shells: the exact 4.3 main snapshot and a disposable revision-6 composition of the exact former editor and worker commits. Both verify rejection of a missing entry, actual prior app bytes, and an unrelated HTTP 200 response; preservation of the old cache; waiting and activation; all eleven exact candidate URL digests; and continued coherent HTML when only origin bytes change. Legacy unscoped cache retention is checked separately from owned scoped-cache removal. The full revision-6 check then exercises explicit language preference across online and offline reloads, strict UTF-8 file selection, native download and 2 MiB round-trip, actual lazy profile loading, custom profile import, synthetic clipboard adapter, focus and 320/360 px layouts in English, Russian, and Tajik.

Local Node and Python acceptance is not a substitute for these hosted native jobs. The exact development tree `5e0c1db3c92a9abb74cd25f1c0717fcc24c5513d` passed actual desktop Chromium 158 acceptance in [the composed browser job](https://github.com/Khayom1/layout-fixer/actions/runs/51651603316) and [editor job](https://github.com/Khayom1/layout-fixer/actions/runs/51651603355). Both synthetic previous-shell upgrades and all eleven candidate URL digests passed, including actual origin shutdown and the file/profile controls. Main-editor 200% zoom and EN/RU/TG 320/360 px viewports passed. No physical Galaxy A35, screen reader, installed Android/iOS PWA, real OS clipboard, or cross-browser compatibility claim is made. Any changed tree needs fresh evidence. These are disposable loopback tests, not deployment or claims about previously served production versions.
