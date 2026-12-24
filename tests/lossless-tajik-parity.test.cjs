"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const vm = require("node:vm");
const test = require("node:test");
const { createTajikCodec } = require("../layout_fixer_lossless.js");
const cases = require("./lossless_tajik_cases.json");
const app = readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const start = app.indexOf(" const ru=");
const end = app.indexOf(" const reverse=", start);
assert.ok(start >= 0 && end > start);
// Read the actual editor's pure mapping declarations, not a duplicate map.
const mapping = vm.runInNewContext(app.slice(start, end) + "\nJSON.stringify(tjMap)");
const codec = createTajikCodec(JSON.parse(mapping));

test("lossless examples and malformed headers/escapes match the documented format", () => {
    for (const [source, encoded] of cases.pairs) {
        assert.equal(codec.encode(source), encoded, source);
        assert.equal(codec.decode(encoded), source, encoded);
    }
    for (const source of cases.invalid) assert.throws(() => codec.decode(source));
    for (const source of cases.mixed) assert.equal(codec.decode(codec.encode(source)), source);
});

test("JavaScript and Python produce identical encoded text for every mapped single/pair and mixed literal controls", () => {
    const alphabet = Object.keys(JSON.parse(mapping));
    const text = [...alphabet, ...alphabet.flatMap(a => alphabet.map(b => a+b)),
        ...cases.mixed, alphabet.join(""), alphabet.slice().reverse().join(""),
        Array.from({length:95}, (_, i)=>String.fromCodePoint(i+32)).join("")];
    const script = `import json, sys
from layout_fixer import TJ_TO_EN, encode_lossless_tajik, decode_lossless_tajik
d=json.load(sys.stdin)
encoded=[encode_lossless_tajik(s) for s in d]
print(json.dumps({"map":TJ_TO_EN,"encoded":encoded,"decoded":[decode_lossless_tajik(s) for s in encoded]},ensure_ascii=True))`;
    const actual = spawnSync(process.env.PYTHON || "python", ["-X","utf8","-c",script], {
        cwd: path.join(__dirname, ".."), input:JSON.stringify(text), encoding:"utf8", maxBuffer:4*1024*1024
    });
    assert.equal(actual.status,0,actual.stderr);
    const cross = JSON.parse(actual.stdout);
    assert.deepEqual(cross.map,JSON.parse(mapping));
    assert.deepEqual(cross.encoded,text.map(codec.encode));
    assert.deepEqual(cross.decoded,text);
    assert.deepEqual(cross.encoded.map(codec.decode),text);
});
