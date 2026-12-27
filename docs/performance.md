# Performance and shell-size baseline

Layout Fixer should remain small, local and responsive as its keyboard profiles and editor capabilities grow. This benchmark records actual engine throughput and static asset bytes without accessing real user text.

## Reproduce

Use a checkout containing the scoped service worker (`APP_SHELL`) and run:

```bash
node scripts/benchmark-layout.cjs --quick
node scripts/benchmark-layout.cjs
```

The quick mode is a smoke check, not a performance gate. The full mode uses three warm-ups and 20 timed samples per direction and corpus, reports median (p50) and nearest-rank p95, and verifies exact round-trips for the deterministic synthetic corpora after every call. It reads the editor's actual pure conversion entry point and mapping declarations, and tests the optional LF-TJ1 library when present. It fails if its source assumptions change rather than substituting an unrelated implementation.

The shell report lists each pinned URL, its raw byte length and SHA-256. The root URL is estimated as another response containing `index.html`, which is what a static folder server normally serves. No HTTP transfer or cache installation is measured.

## Observed development baseline (24 December 2026)

Disposable composition of #4 `fecda645736fc171f07231062b380e510d6c39d8`, #5 `0c3909bdcc086e72fca90cbb011cee1f419994f4` and #6 `6a2d717b69a527b8a97cb13ef6501ed0af731118`; exact source hashes checked. Node v24.24.0, Linux x86-64 cloud CPU (AMD EPYC 9V74). Not a deployment or a physical-device result.

| Engine | Synthetic input | Forward p50 / p95 | Reverse p50 / p95 |
|---|---:|---:|---:|
| Legacy editor conversion | 10,000 Unicode code points | 0.98 / 2.38 ms | 0.86 / 2.90 ms |
| Legacy editor conversion | 2 MiB UTF-8 | 256.16 / 332.90 ms | 117.56 / 151.87 ms |
| LF-TJ1 library | 10,000 Unicode code points | 0.63 / 1.19 ms | 0.62 / 1.32 ms |
| LF-TJ1 library | 2 MiB UTF-8 | 265.35 / 335.23 ms | 190.79 / 245.36 ms |

The two engines use different synthetic corpora, so their numbers are not an apples-to-apples speed ranking. Reverse input is the actual output of the forward call, not necessarily the same number of bytes. LF-TJ1 is a tested library in this composition, not a browser mode yet.

- Six unique shell files: **41,833 bytes** uncompressed.
- Seven requested responses including the root/index duplication: estimated **53,315 bytes** uncompressed.
- Service worker script: 2,896 bytes, separate from the pinned list.
- After the full suite, whole-process RSS was 416,694,272 bytes; process high-water RSS was 526,204 KiB. This is not per-conversion, browser-tab, or mobile memory; repeated large allocations and the Node runtime affect it.
- The current LF-TJ1 library is 2,540 bytes and not pinned until actual UI integration.
- A 2 MiB LF-TJ1 mixed-text input produced 2,524,355 UTF-8 output bytes. The existing ordinary TXT import limit is 2 MiB. Do not claim a file export/import round trip for the new format until the editor has an explicit bounded solution for its larger encoded output and native verification.

## Coordinated development candidate (25 December 2026)

Exact development tree `5e0c1db3c92a9abb74cd25f1c0717fcc24c5513d`, app
SHA-256 `4330e80472b1e5ab26a64c45644926ffaa52442c4ed2114738befb2d9f955c7f`.
Node v24.24.0, Linux x86-64, AMD EPYC 9V74 cloud CPU; three warm-ups and
20 timed samples with exact round-trip assertions. This is a new engine-only
measurement, not a controlled hardware comparison or browser UI latency.

| Engine | Synthetic input | Forward p50 / p95 | Reverse p50 / p95 |
|---|---|---:|---:|
| Legacy editor | 10,000 code points | 0.97 / 1.44 ms | 0.94 / 2.98 ms |
| Legacy editor | 2 MiB UTF-8 | 176.49 / 223.09 ms | 106.32 / 168.56 ms |
| LF-TJ1 library | 10,000 code points | 0.58 / 1.10 ms | 0.89 / 1.82 ms |
| LF-TJ1 library | 2 MiB UTF-8 | 101.59 / 115.68 ms | 83.00 / 109.40 ms |

Ten unique pinned files total **120,028 bytes** raw. Eleven cache responses
(including the duplicated root/index document) total 141,162 bytes raw; service
worker 5,226 bytes separately. Independently compressing each unique file
locally gives 40,937 bytes with gzip level 9 or 34,374 bytes with Brotli;
these are compression estimates, not measured network transfers. The unique
raw shell is above the proposed 100 KiB target, reflecting the separate file
worker and profile panel. Keep the exact validated shell intact while measuring
and prioritizing future size reductions. The full benchmark's process RSS
ended at 408,952,832 bytes, high-water 438,616 KiB; this is total Node process
memory, not browser-tab or device memory.

The separate lossless file panel now has a bounded encoded-file import path
and [actual desktop Chromium](browser-validation.md) accepted a synthetic
2 MiB round trip after origin shutdown. This resolves the earlier functional
round-trip gap for the tested candidate; it is not a mobile performance
measurement. Physical Galaxy A35 and other device/browser timing remains open.

## Release-budget direction

These are engineering targets, not claims about deployed performance, supported phones, or superiority to other products.

| Metric | Proposed target to validate |
|---|---|
| Conversion of 10,000 code points | p95 at most 50 ms on the chosen physical reference device |
| Conversion of 2 MiB UTF-8 | p95 at most 1 second on that device, with responsive UI |
| Static pinned shell | Keep unique raw assets below 100 KiB unless a measured feature warrants an increase |
| Data integrity | Every measured round trip satisfies the selected mode's documented contract |
| Installed PWA | Full native install/update/offline, actual request and cache validation |

The next gate is a real supported desktop browser plus the physical Android reference device: cold/offline startup, visual/input latency, peak memory, file import/export, long input, and installation/update behavior. Engine-only timing excludes all of those operations. No production network or user data is required for this benchmark.

## Python legacy engine candidate (local, not released)

A source-matched desktop experiment isolates legacy conversion and explicit
LF-TJ1 encoding. The exact existing conversion is the baseline; outputs are
compared for every measured run. Mapping tables contain only fixed keyboard
metadata, never document content. The strict LF-TJ1 decoder, UTF-8 file
limits, no-overwrite publication and batch CLI are unchanged. Dense tilde
input retains the previous longest-token pass; an LF-TJ1 input with no
escapable glyphs bypasses translation.

Illustrative paired medians from three alternating measurements per case
(CPython desktop, 2 MiB UTF-8 synthetic strings, engine only):

| Scenario | Previous / candidate |
|---|---:|
| English to Tajik, no tilde escape | 610.29 / 75.83 ms |
| English to Tajik, sparse escapes | 564.28 / 129.80 ms |
| English to Tajik, dense escapes | 392.83 / 389.22 ms |
| Russian to English, ordinary | 113.32 / 83.99 ms |
| Russian to English, canonical pairs | 304.62 / 249.64 ms |
| Tajik to English, mixed | 149.14 / 136.62 ms |
| English to Russian, ordinary | 139.42 / 114.71 ms |
| LF-TJ1 encoding, dense ASCII | 213.71 / 88.21 ms |
| LF-TJ1 encoding, unmapped text | 108.97 / 6.84 ms |

The short sample is exploratory and not a statistically reliable p95. The
mixed Tajik case regressed in one earlier short exploratory sample; dense
escapes remained essentially flat. Repeated measurements are needed. No across-the-board speedup, physical A35,
browser, memory, or production performance claim is made. These Python-only
changes need exact composed native CI before integration.

## Python LF-TJ1 decoding candidate (local, not released)

A follow-on experiment translates ordinary runs in blocks of at most 4,096
Unicode code points, preserves escape grammar across block boundaries, and checks
the exact UTF-8 output budget before retaining each block. On failure, scalar
checks preserve the order of the original error conditions. Short texts,
small output budgets, denser escape sequences, and string subclasses use the
original decoder. No converted document cache, CLI file-limit or publication
change is introduced.

On the same desktop Python version, a repeat with five alternating per-case
comparisons on synthetic encoded inputs produced these engine-only medians:

| Input (approximately 2 MiB encoded ASCII) | Previous / candidate |
|---|---:|
| Ordinary, unbounded | 225.11 / 56.85 ms |
| Ordinary, bounded | 481.26 / 52.23 ms |
| Medium escape density, unbounded | 262.57 / 251.75 ms |
| Medium escape density, bounded | 514.31 / 498.71 ms |
| Dense literal escapes, unbounded | 87.90 / 91.47 ms |
| Dense literal escapes, bounded | 156.98 / 157.57 ms |

Three additional paired comparisons with sparse escapes and mixed Unicode
showed workload-specific gains; the dense unbounded case was slower in both
short samples. The bounded ordinary result is not a file I/O, browser, memory,
physical-device or production measurement. Neither short sample establishes
p95 or a universal speedup. Local automated tests preserve decoded text and
first-error order; fresh exact-head native CI remains required.

## P47 exact lossless worker host diagnostic (27 December 2026)

Run the separate diagnostic:

    node scripts/benchmark-file-worker.cjs

The actual P47 immutable worker and panel SHA-256 pins, worker protocol version
and every service-worker shell asset digest are verified. Each synthetic case
uses two warm-ups plus 12 measured fresh Node worker_threads instances. There
are 84 verified operations, not browser sessions. Independent reference output
for the mixed BOM/CRLF/CR/LF/emoji/tilde text and maximum tilde expansion is
constructed before starting the worker; every result must match all bytes.
The exact input is transferred and confirmed detached. Startup includes worker
creation to hello; request includes actual post-message transfer to result;
total measures both. Input generation/clone, assertions, termination, FileReader,
DOM, network, device and real browser overhead are excluded.

Measured Node v24.24.0 Linux x86-64, AMD EPYC 7763 host, p50/p95 (ms).
With 12 samples, nearest-rank p95 is the observed maximum.

| Synthetic input | Mode | Fresh-worker startup | Request | Total |
|---|---|---:|---:|---:|
| 10,000 mixed code points | Encode | 187.385 / 284.624 | 9.331 / 18.330 | 195.713 / 294.708 |
| 10,000 mixed code points | Decode | 160.884 / 247.272 | 7.879 / 27.770 | 173.174 / 258.541 |
| 2 MiB mixed UTF-8 | Encode | 178.253 / 257.195 | 217.499 / 358.156 | 407.792 / 554.499 |
| 2 MiB mixed UTF-8 | Decode | 218.893 / 455.673 | 252.477 / 452.311 | 509.791 / 665.674 |
| 2 MiB maximum tilde expansion | Encode | 190.498 / 347.333 | 471.989 / 577.384 | 670.700 / 864.113 |
| Maximum encoded file (6,291,463 bytes) | Decode | 206.281 / 462.148 | 272.032 / 555.163 | 495.224 / 913.506 |

All simulated maximum file operations returned exact results within the
observed host 1 second envelope; this is not an Android performance gate.
Small files are dominated by fresh worker startup here. The existing one-worker-
per-operation design provides cancellation isolation; replacing it with a
persistent worker solely for speed would require new lifecycle/cancellation
proof. The mixed synthetic body encodes to 1,468,023 bytes from 2,097,152 bytes;
the maximum tilde input encodes to exactly 6,291,463 bytes. These measurements
are not general compression ratios or actual payload transfer. Preserve the
existing user-visible cancellation boundary and test the unchanged worker in
a real supported browser and physical Galaxy A35 before altering it.

The existing full engine-only benchmark was also run on this same host and
exact P47 runtime (three warmups, 20 measured samples per direction). This
uses different corpora from the worker test. Legacy 10k codepoints encode /
decode p50/p95 were 4.04/8.64 and 1.02/3.01 ms; 2 MiB were 402.17/597.76
and 224.75/381.09 ms. LF-TJ1 pure library 10k were 1.84/3.90 and 1.37/3.75 ms;
2 MiB were 173.93/223.84 and 160.85/251.45 ms. Exact round-trips passed.
The editor likely needs the most attention on its large synchronous path,
but compare on identical hardware and native UI before allocating more
worker complexity. Whole-process high-water RSS for the engine run was
432,472 KiB, not tab or mobile memory.

The eleven unique exact pinned files total 162,033 raw bytes, above the
proposed 100 KiB investigation target. The duplicated root/index responses
total 186,829 bytes; service worker adds 12,496 bytes. The earlier actual
loopback P47 transport diagnostic measured 199,325 identity body bytes,
64,070 gzip and 53,860 Brotli including worker, not a deployed transfer.
No runtime assets were changed by adding this diagnostic or the explicit
custom XKB import fixture.
