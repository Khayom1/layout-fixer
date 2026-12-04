"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const { detect } = require("../layout_fixer_detection.js");

test("detects Russian Cyrillic when no Latin letters are present", () => {
    assert.deepEqual(detect("Привет, мир! 123"), {
        direction: "ruEn",
        kind: "russian"
    });
});

test("detects Tajik Cyrillic when no Latin letters are present", () => {
    assert.deepEqual(detect("Салом, ҷаҳон!"), {
        direction: "tgEn",
        kind: "tajik"
    });
});

test("rejects mixed Russian and Latin input instead of guessing", () => {
    assert.deepEqual(detect("салом h"), {
        direction: null,
        kind: "mixed"
    });
});

test("rejects mixed Tajik and Latin input instead of guessing", () => {
    assert.deepEqual(detect("ҷон a"), {
        direction: null,
        kind: "mixed"
    });
});

test("keeps Latin-only input ambiguous", () => {
    assert.deepEqual(detect("hello world"), {
        direction: null,
        kind: "latin"
    });
});

test("rejects unsupported scripts and numeric-only input", () => {
    assert.deepEqual(detect("123 🙂"), {
        direction: null,
        kind: "unsupported"
    });
});

test("matches the shared cross-language AUTO detection fixtures", () => {
    const fixturePath = require("node:path").join(__dirname, "auto_detection_cases.json");
    const cases = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
    for (const sample of cases) {
        assert.deepEqual(
            detect(sample.input),
            { direction: sample.js_direction, kind: sample.kind },
            `input: ${JSON.stringify(sample.input)}`
        );
    }
});

test("exposes the detector to browser scripts", () => {
    const browserWindow = {};
    const source = fs.readFileSync(require.resolve("../layout_fixer_detection.js"), "utf8");
    vm.runInNewContext(source, { window: browserWindow });
    const result = browserWindow.LayoutFixerDetection.detect("ҷон");
    assert.equal(result.direction, "tgEn");
    assert.equal(result.kind, "tajik");
});
