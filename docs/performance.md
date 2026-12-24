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
