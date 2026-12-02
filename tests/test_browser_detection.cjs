"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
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
