"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const pairs = JSON.parse(fs.readFileSync(path.join(__dirname, "tajik_lowercase_pairs.json"), "utf8"));

function loadBrowserEntryPoint() {
    const elements = new Map();
    const makeElement = () => ({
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
    for (const name of ["layout_fixer_detection.js", "app.js"]) {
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

test("browser conversion matches shared Tajik lowercase pairs in both directions", () => {
    const convert = loadBrowserEntryPoint();
    for (const [tajik, keys] of pairs) {
        assert.equal(convert(tajik, "tgEn"), keys, tajik);
        assert.equal(convert(keys, "enTg"), tajik, keys);
    }
});
