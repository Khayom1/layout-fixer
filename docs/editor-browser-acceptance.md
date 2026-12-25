# Editor browser acceptance

The isolated editor workflow runs a real installed Chromium/ChromeDriver with
synthetic text on a disposable loopback origin, without a service worker or
remote requests. It is intentionally independent of the PWA's offline fixture.
It checks native keyboard conversion, focus, explicit range and last-word
review, exact undo, whole-grapheme boundaries, browser File decoding, tab-only
and local history, actual confirmation and reload, and control reachability at
320px and 360px CSS viewports in English, Russian and Tajik.

The file input uses a synthetic browser `File` and DataTransfer, not an OS file
picker or private file. Native headless Chrome at narrow viewports is not a
physical Android/iOS check, actual browser zoom, real mobile selection handles,
IME hardware or screen-reader verification. The offline/composed PWA workflow
remains separately required. The workflow logs the exact candidate and browser
version; results are limited to that tree.
