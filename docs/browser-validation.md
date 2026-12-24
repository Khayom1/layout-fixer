# Browser acceptance

The public repository's browser-validation workflow uses the documented Chrome and ChromeDriver already installed on a standard Ubuntu 24.04 GitHub-hosted runner. It uses Python's standard library and the W3C WebDriver protocol, without package downloads, deployment, secrets or a persistent browser profile.

Locally, when Chrome/Chromium and ChromeDriver are both installed:

```bash
python3 scripts/browser_acceptance.py
# Once the selection-review editor is present:
python3 scripts/browser_acceptance.py --expect-review
```

The test serves only the application shell from a disposable loopback origin, records the actual Chrome version, verifies a controlled service worker, conversion and an actual TXT download. The composition additionally checks tab-only history, explicit selection review/undo and actual browser File rejection. It first proves an online missing path remains HTTP 404. It then drops new loopback connections without returning any HTTP response, checks a unique nested offline navigation, scoped fallback link and cached conversion, shuts down the origin, verifies the loopback port is unreachable, and checks another unique nested navigation and cached conversion. A failure retains the real document status, service-worker and bounded DOM/network diagnostic; the fallback assertion is unchanged. For the editor/engine composition it also checks canonical Tajik conversion and raw source preservation.

The PWA draft workflow runs its own candidate and a separately logged, temporary composition of the pinned engine/editor draft commits. The independent composition step runs even if the standalone assertion fails, without masking the original failure, and runs all local engine/editor tests before native checks. These are diagnostics; only the exact tested tree and browser are covered. Any changed candidate needs fresh evidence. Neither passing headless Chrome nor isolated DOM fixtures establishes installed PWA behavior on Android/iOS, actual mobile selection handles, OS clipboard/picker or screen-reader support, cross-browser compatibility, or staged service-worker replacement. Those are separate release gates. No test result is reported until the actual runner executes.
