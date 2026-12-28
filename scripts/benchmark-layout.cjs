"use strict";

// Synthetic, local engine and static-shell benchmark. Does not simulate a
// browser, installed PWA, real file picker, network, or a physical phone.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { createHash } = require("node:crypto");
const { performance } = require("node:perf_hooks");
const root = path.resolve(__dirname, "..");
const quick = process.argv.includes("--quick");
const samples = quick ? 3 : 20;
const warmups = quick ? 1 : 3;
const read = file => fs.readFileSync(path.join(root, file));
const sha256 = file => createHash("sha256").update(read(file)).digest("hex");

function loadEngine() {
    const source = read("app.js").toString("utf8");
    const start = source.indexOf(" const ru=");
    const end = source.indexOf(" const words=", start);
    const conversion = source.split("\n").find(line => /^\s*function convertText\(/.test(line));
    assert.ok(start >= 0 && end > start && conversion,
        "Editor conversion entry point changed; update this benchmark rather than measuring substitute logic.");
    const detection = require(path.join(root, "layout_fixer_detection.497971c867ee0c37.js"));
    // Deliberately use only the exact map declarations and the pure conversion
    // entry point from this checkout, not editor handlers or DOM work.
    return new Function("window", source.slice(start, end) + "\n" + conversion +
        "\nreturn {convertText, tjMap};")({LayoutFixerDetection:detection});
}

function codePoints(unit, count) {
    const chars = Array.from(unit);
    return Array.from({length:count}, (_, i)=>chars[i % chars.length]).join("");
}

function utf8Bytes(unit, count) {
    const width = Buffer.byteLength(unit);
    return unit.repeat(Math.floor(count/width)) + " ".repeat(count % width);
}

function timing(fn, input, expected) {
    for (let i=0; i<warmups; i++) assert.equal(fn(input), expected);
    const ms = [];
    for (let i=0; i<samples; i++) {
        const start = performance.now();
        const actual = fn(input);
        ms.push(performance.now() - start);
        assert.equal(actual, expected);
    }
    ms.sort((a,b)=>a-b);
    const rounded = n => Math.round(n*100)/100;
    const middle = Math.floor(ms.length/2);
    const median = ms.length%2 ? ms[middle] : (ms[middle-1]+ms[middle])/2;
    return {inputUtf8Bytes:Buffer.byteLength(input),
        p50Ms:rounded(median),
        p95Ms:rounded(ms[Math.ceil(.95*ms.length)-1]),
        outputUtf8Bytes:Buffer.byteLength(expected)};
}

function measureRoundTrips(engine, corpus, encode, decode) {
    return corpus.map(({name,value})=>{
        const encoded = encode(value);
        assert.equal(decode(encoded), value, engine+" must round trip this synthetic control");
        return {engine, corpus:name,
            forward:timing(encode,value,encoded),
            reverse:timing(decode,encoded,value)};
    });
}

function shellBudget() {
    const sw = read("sw.js").toString("utf8");
    const list = sw.match(/const APP_SHELL\s*=\s*(\[[\s\S]*?\])\.map/);
    assert.ok(list, "Expected the scoped PWA APP_SHELL list; benchmark a checkout containing that worker.");
    const urls = JSON.parse(list[1]);
    const files = urls.map(url=>{
        assert.ok(url.startsWith("./") && !url.includes(".."), "Unexpected shell URL.");
        const file = url === "./" ? "index.html" : url.slice(2);
        return {url, file, bytes:read(file).length, sha256:sha256(file)};
    });
    const unique = new Map(files.map(({file,bytes})=>[file,bytes]));
    return {requests:files,
        uniqueFileBytes:[...unique.values()].reduce((a,b)=>a+b,0),
        estimatedUncompressedPrecacheResponseBytes:files.reduce((sum,f)=>sum+f.bytes,0),
        serviceWorkerBytes:read("sw.js").length,
        serviceWorkerSHA256:sha256("sw.js"),
        assumption:"Static root serves index.html. Excludes HTTP headers, compression, redirects, cache overhead and network timing."};
}

const editor = loadEngine();
const layoutUnit = "Салом ҷаҳон! ҒӮҲҶҚӢ — Ω العربية 😀\r\n";
const losslessUnit = "Ёп ғ ЁР Ҳ ~g Latin ӣ Ω العربية 😀\r\n";
const sizes = unit=>[
    {name:"10,000 Unicode code points",value:codePoints(unit,10_000)},
    ...(quick ? [] : [{name:"2 MiB UTF-8",value:utf8Bytes(unit,2*1024*1024)}])
];
const results = measureRoundTrips("legacy editor engine",sizes(layoutUnit),
    text=>editor.convertText(text,"tgEn"), text=>editor.convertText(text,"enTj"));
const codecFile = "layout_fixer_lossless.js";
let losslessLibrarySHA256 = null;
if (fs.existsSync(path.join(root,codecFile))) {
    const codec = require(path.join(root,codecFile)).createTajikCodec(editor.tjMap);
    losslessLibrarySHA256 = sha256(codecFile);
    results.push(...measureRoundTrips("LF-TJ1 library (not proof of UI integration)",sizes(losslessUnit),codec.encode,codec.decode));
}

console.log(JSON.stringify({
    benchmarkVersion:1, mode:quick?"quick-smoke":"full",
    node:process.version, platform:process.platform, arch:process.arch,
    cpu:os.cpus()[0]?.model, warmups,samples,
    source:{appSHA256:sha256("app.js"),detectorSHA256:sha256("layout_fixer_detection.497971c867ee0c37.js"),losslessLibrarySHA256},
    shell:shellBudget(), timings:results,
    processRssBytesAfterTests:process.memoryUsage().rss,
    peakProcessRssKiB:process.platform==="linux"?process.resourceUsage().maxRSS:null,
    caveat:"Timing excludes text generation, assertions, DOM, rendering, real browser, device, network and file I/O; RSS is whole process, not per-conversion or mobile memory."
},null,2));
