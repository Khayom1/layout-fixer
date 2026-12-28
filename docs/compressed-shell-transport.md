# Compressed shell transport diagnostic

## P47 recorded baseline

The historical P47 run used `node scripts/compressed-shell-transport.cjs` from its exact checkout; the same command now runs P48. Node 22+
is required for the native Fetch/Response and compression APIs; the recorded
run used Node 24.24. The fixture opens a disposable loopback origin only,
explicitly advertises gzip or Brotli, serves the current exact P47 worker
and all 12 pinned shell URLs (11 unique files), and executes the unmodified
P47 and archived P46 workers in a VM with a synthetic cache/lifecycle.

Four actual Node HTTP/Fetch trials cover both root and nested scope with
gzip9/Brotli11. Each verifies exact decoded bytes, response MIME, URL and
encoding/length for all current assets including the worker. An explicit
q=0 request observes identity bytes. P46's exact old root and index, the valid old lossless panel at the new
immutable URL, and genuinely differing archived P42 app,
are substituted independently at the current URLs; each fails digest
verification and leaves the exact P46 release and unrelated future cache intact.
A truncated compressed app also fails installation. Full staging succeeds
with old and future preserved, and simulated natural activation retires
only the known old revision.

Deleting the new entry and app produces the incomplete-shell 503 with no
network attempt until explicit repair. A stale encoded entry is rejected;
a later valid entry is retained even while the stale app fails. Two
concurrent explicit repair navigations then fetch the exact new app once.
A valid prior panel under the new URL also fails explicit repair; two
concurrent repair navigations then fetch the exact new immutable panel once.
After closing the actual origin, all 12 assets are served from the checked
cache with no additional request attempt. No skipWaiting/clients.claim
is used. The fixture never distributes a page or touches user data.

Recorded current body-transfer totals (worker included):

| mount | identity bytes | gzip9 bytes | Brotli11 bytes |
|---|---:|---:|---:|
| root | 199,325 | 64,070 | 53,860 |
| nested | 199,325 | 64,070 | 53,860 |

Each separate coding/scope trial records 71 asset responses across the
full exercise, excluding the intentionally unlisted 404, and 33
current-worker Fetch calls. The repeated output is byte-identical.
These measured response body sizes exclude HTTP headers, TLS, browser
storage and deployment behavior. Fetch decodes actual HTTP compression,
but the cache and lifecycle are simulated and encoding is requested
explicitly, not negotiated by a browser. Current native Chromium was
blocked before session creation by the local socket restriction; this
diagnostic does not substitute for hosted native browser, offline install,
physical phone, or production acceptance. The earlier verified hosted P42
draft remains unchanged; this P47 follow-on requires fresh coordinated
CI and native acceptance.

P46 app bytes are identical to P47; they are not treated as a stale fault. The prior P42 archive is used only for the differing app substitution. The exact P46 index/app/worker archive and old immutable panel are retained for update evidence. Compared with the measured P46 body totals, the P47 shell adds 513 identity bytes, 173 gzip9 bytes and 116 Brotli11 bytes, including the worker; these are wire-size diagnostics, not a device benchmark.

## P48 ordinary editor admission follow-on

The current harness advances to exact P48/P47 workers. P47 entry and
immutable panel are unchanged, so the stale entry and panel faults use
the exact historical P46 bytes; the stale app is now the exact immediate
P47 predecessor (not P42). The same install, partial explicit repair,
coalescing, unknown-cache preservation, natural retirement and stopped-origin
checks run for all four coding/scope combinations.

The actual P48 run (Node 24.24) measured 200,162 identity bytes,
64,208 gzip9 bytes and 53,983 Brotli11 bytes in both scopes, including
the worker. Each trial recorded 71 successful asset responses and 33
current-worker Fetch calls. Relative to the recorded P47 totals above,
the increases are 837 identity, 138 gzip and 123 Brotli body bytes.
All four trials passed using real loopback HTTP/Fetch and simulated Cache
API/lifecycle, not a native browser or production server.

## P49 physical and lossless admission follow-on

Four actual loopback Node HTTP/Fetch trials (root and nested mount, gzip9
and Brotli11) verify every decoded current asset including the worker, the
identity response, wrong exact P48 entry, three stale immutable tool
scripts, the differing archived P47 app, and truncated compression.
The unmodified scoped worker runs with simulated Cache API/lifecycle.
Each missing tool's explicit repair rejects the prior valid script at
the new URL, then two concurrent repair navigations fetch the exact
replacement once. Prior and unrelated future cache contents survive
failed and staged installs; natural verified activation retires P48.
All twelve exact assets remain available after the actual origin stops.

Measured current body-transfer totals, worker included: 202,793 identity
bytes, 64,852 gzip9 bytes and 54,581 Brotli11 bytes in either mount.
Each trial records 96 HTTP 200 asset responses (including intentional faults) and 58 current-worker
Fetch calls. These are response body sizes, not browser negotiation,
device memory or production deployment evidence. Actual browser execution
remains unverified; no additional native startup attempt is made.

## P50 Tajik selection token boundary follow-on

Four actual root/nested gzip9 and Brotli11 Node HTTP/Fetch trials use the
exact P49 previous worker and app; only the app pin differs in the current
twelve-asset graph. P49 HTML and immutable tool bytes remain valid. The
distinct earlier P48 HTML and three immutable bodies remain historical
wrong-response controls. Each wrong body and a truncated encoded app fail
installation while the prior and unrelated future caches remain intact.
Natural activation retires the known prior only after complete verification.
The exact P49 stale app also fails partial explicit repair; two concurrent
repair navigations fetch the current app once. Historical wrong tool repair
and coalescing checks remain. All twelve exact assets are available after
stopping the actual loopback origin.

Measured body-transfer totals, worker included, in either scope: 203,834
identity bytes, 65,200 gzip9 bytes and 54,837 Brotli11 bytes. Each trial
records 96 HTTP 200 responses (including intentional faults) and 58
current-worker Fetch calls. This is real loopback HTTP/Fetch but simulated
Cache API/lifecycle, not browser negotiation, device or production evidence.
Native browser startup remains unverified and was not retried.

## P51 history presentation follow-on

Four root/nested gzip9 and Brotli11 loopback HTTP/Fetch trials use exact P50
previous worker and app. The distinct prior P49 app, P48 entry and three old
immutable bundle faults remain separate controls. Valid identical P50 HTML is
not a wrong-body case. Truncated encoding, retained prior/future caches,
natural retirement, explicit failed then coalesced repair and twelve cached
responses after stopping the origin remain checked. This is actual loopback
transport with simulated Cache API/lifecycle, not browser, device or deployment
evidence.

## P52 control semantics follow-on

Four actual root/nested gzip9 and Brotli11 HTTP/Fetch trials use the exact
P51 preceding graph and reject each wrong P51 root/index/app body
independently. Earlier distinct P48 root/index and immutable body faults
and exact P49/P50 app faults remain. Known predecessor retirement occurs
only after complete verification. Explicit repair rejects wrong entry and
partial app responses, and concurrent repair coalesces; all twelve exact
cached responses remain available after stopping the loopback origin.
This is local actual transport with simulated Cache API/lifecycle, not
native browser, physical-device or deployment evidence.

## P53 no-result Swap follow-on

Four actual root/nested gzip9 and Brotli11 loopback HTTP/Fetch trials use the
exact P52 preceding worker and app; current HTML equals P52. The distinct
P51/P48 root/index bodies and earlier immutable and P49/P50/P51 app faults
remain separate, alongside exact P52 wrong app, truncated encoding, explicit
failed/partial then coalesced repair. Older/future caches survive until
verified activation retires only the known predecessor. All twelve exact
cached responses remain after stopping the origin. Local actual transport,
simulated Cache API/lifecycle, not browser/device/deployment acceptance.

## P54 ordinary IME input follow-on

Four actual root/nested gzip9 and Brotli11 loopback HTTP/Fetch trials use the
exact P53 preceding worker and app; current HTML equals P53. Distinct P51/P48
entry and prior immutable faults, P49/P50/P51/P52 apps, exact P53 wrong app,
truncated encoding and explicit failed/partial then coalesced repair remain
covered. Older and future caches survive until verified activation retires
only the known predecessor. All twelve exact cached responses remain after
stopping the origin. Actual local transport; simulated Cache API/lifecycle,
not browser/device/deployment acceptance.

## P55 download visibility follow-on

Four actual root/nested gzip9 and Brotli11 loopback HTTP/Fetch trials use the
exact P54 preceding worker and app; current HTML equals P54. Distinct P51/P48
entry and prior immutable faults, P49/P50/P51/P52/P53 apps, exact P54 wrong app,
truncated encoding and explicit failed/partial then coalesced repair remain
covered. Older and future caches survive until verified activation retires
only the known predecessor. All twelve exact cached responses remain after
stopping the origin. Actual local transport; simulated Cache API/lifecycle,
not browser/device/deployment acceptance.

## P56 editor conversion quota follow-on

Four actual root/nested gzip9 and Brotli11 loopback HTTP/Fetch trials use exact
P55 preceding worker, entry and app. Wrong P55 root/index/app are refused,
distinct P48/P51 entry and prior immutable faults, P49/P50/P51/P52/P53/P54 apps,
truncated encoding and explicit failed/partial then coalesced repair remain
covered. Older and future caches survive until verified activation retires
only the known predecessor. All twelve exact cached responses remain after
stopping the origin. Actual local transport; simulated Cache API/lifecycle,
not browser/device/deployment acceptance.

## P57 review direction context follow-on

Four actual root/nested gzip9 and Brotli11 loopback HTTP/Fetch trials use exact
P56 preceding worker, entry and app. Wrong P56 root/index are refused; P56 app
is byte-identical and valid. P55 app and distinct P48/P51/P55 entries, prior
immutable faults and P49–P54 apps, truncated encoding and explicit failed/partial
then coalesced repair remain covered. Older and future caches survive until
verified activation retires only the known predecessor. All twelve exact
cached responses remain after stopping the origin. Actual local transport;
simulated Cache API/lifecycle, not browser/device/deployment acceptance.

## P58 empty paste follow-on

Four actual root/nested gzip9 and Brotli11 loopback HTTP/Fetch trials use exact
P57 preceding worker and app; P57 entry remains valid. Distinct P56/P55/P51/P48
root/index, prior P49–P55 apps, exact shared P56/P57 wrong app once at the fresh
URL, immutable faults, truncated encoding and explicit failed/partial then
coalesced repair remain covered. Older and future caches survive until verified
activation retires only known predecessors. All twelve exact cached responses
remain after stopping the origin. Actual local transport; simulated
Cache API/lifecycle, not browser/device/deployment acceptance.

## P59 paste guidance follow-on

Four actual root/nested gzip9 and Brotli11 loopback HTTP/Fetch trials use exact
P58 preceding worker and app; P58 entry remains valid. Distinct P56/P55/P51/P48
root/index and previous app/immutable faults, including shared P56/P57 app
once and exact new stale P58 app, truncated encoding and explicit failed/partial
then coalesced repair remain covered. Older/future caches survive until verified
activation retires only known predecessors. All twelve exact cached responses
remain after stopping the origin. Actual local transport; simulated
Cache API/lifecycle, not actual browser/device/deployment acceptance.

## P60 history durability follow-on

The root/nested gzip9 and Brotli11 synthetic loopback transport trials use
the exact P59 old app and worker; P59 and P58 entry remains valid.
Distinct prior P58 app and shared P56/P57 app remain separate wrong-body
tests alongside older historical root/index/app/immutable faults.
All twelve exact responses remain after origin stopped; this is simulated
Cache API/lifecycle over actual local HTTP/Fetch, not a browser/device or
deployment measurement.

## P61 exact prior shell follow-on

Four synthetic local HTTP/Fetch root/nested gzip9 and Brotli11 scenarios
use exact P60 predecessor and actual distinct stale bodies, preserving
earlier P56/P55/P51/P48 entry and app/immutable cases. Known prior revision
retired only after verified activation, unrelated future cache preserved,
all twelve cached responses remain after stopped origin. Cache API and
lifecycle simulated; no physical device or production measurement.

## P62 loader URL follow-on

Exact P61 predecessor is installed in the simulated cache lifecycle using actual local HTTP responses. Prior loader and earlier immutable fault bodies are separately injected under the new URL; they cannot install or repair it. Exact old P61 root/index is distinct, P61 app remains current, P60 earlier app/entry retained as historical faults. Existing root/nested gzip/Brotli, partial repair, coalescing, stopped-origin and future-cache checks retained. No physical device or production claim.

## P63 workflow help follow-on

Four disposable root/nested gzip/Brotli HTTP/Fetch trials install exact P62 predecessor and reject exact P62 root/index and shared P61/P62 app, preserving earlier P61/P60 entry, P60 app and prior immutable-loader faults. Old and future caches survive staged failure and explicit repair; stopped-origin closure remains available. Cache API and lifecycle simulated; no browser/device/production measurement.

## P64 selection capability fallback

Four disposable root/nested gzip/Brotli HTTP/Fetch trials install exact P63 predecessor and reject exact P63 root/index/app, preserving P62/P61 historical entry and shared app, earlier stale responses and old immutable-loader faults. Old and future cache preservation, explicit repair coalescing, verified activation and stopped-origin closure retained. Cache API/lifecycle simulated; no native browser/device/production claim.

## P65 physical ambiguity disclosure

Four disposable root/nested gzip/Brotli HTTP/Fetch trials use exact P64 predecessor, reject distinct P64 entry and prior immutable panel/loader under new URLs, and retain the distinct P63 stale app fault (P64/P65 app is shared), older historic faults and repair/activation/future-cache controls. Cache API/lifecycle simulated; no native device claim.
