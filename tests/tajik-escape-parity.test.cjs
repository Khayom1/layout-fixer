"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const pairs = JSON.parse(fs.readFileSync(path.join(__dirname, "tajik_escape_pairs.json"), "utf8"));

function loadBrowserEntryPoint() {
    const elements = new Map();
    const makeElement = () => Object.assign(new EventTarget(), {
        value: "",
        classList: { toggle() {} },
        append() {},
        replaceChildren() {},
        setAttribute() {},
    });
    const element = (id) => {
        if (!elements.has(id)) elements.set(id, makeElement());
        return elements.get(id);
    };
    const context = vm.createContext({
        document: {
            getElementById: element,
            createElement: makeElement,
            querySelectorAll: () => [],
            documentElement: makeElement(),
        },
        localStorage: { getItem: () => null, setItem() {} },
    });
    context.window = context;
    for (const name of ["layout_fixer_detection.497971c867ee0c37.js", "app.js"]) {
        const source = fs.readFileSync(path.join(__dirname, "..", name), "utf8");
        vm.runInContext(source, context, { filename: name });
    }
    return (text, direction) => {
        element(direction).onclick();
        element("source").value = text;
        element("convertBtn").onclick();
        return element("result").value;
    };
}

test("browser conversion matches shared Tajik escape pairs in both directions", () => {
    const convert = loadBrowserEntryPoint();
    for (const [tajik, keys] of pairs) {
        assert.equal(convert(tajik, "tgEn"), keys, tajik);
        assert.equal(convert(keys, "enTg"), tajik, keys);
    }
});

test("browser preserves legacy Tajik escape precedence and collisions", () => {
    const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "tajik_escape_precedence.json"), "utf8"));
    const convert = loadBrowserEntryPoint();
    for (const [keys, tajik] of cases.decode) {
        assert.equal(convert(keys, "enTg"), tajik, keys);
    }
    for (const [ordinary, escaped, keys] of cases.collisions) {
        assert.equal(convert(ordinary, "tgEn"), keys, ordinary);
        assert.equal(convert(escaped, "tgEn"), keys, escaped);
        assert.equal(convert(keys, "enTg"), escaped, keys);
    }
    const [keys, russian] = cases.russianControl;
    assert.equal(convert(keys, "enRu"), russian, keys);
});

test("browser preserves unmapped Cyrillic in all manual modes", () => {
    const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "unmapped_cyrillic_cases.json"), "utf8"));
    const directions = { ru_en: "ruEn", en_ru: "enRu", tj_en: "tgEn", en_tj: "enTg" };
    const convert = loadBrowserEntryPoint();
    for (const [direction, source, expected] of cases) {
        assert.equal(convert(source, directions[direction]), expected, direction);
    }
});
