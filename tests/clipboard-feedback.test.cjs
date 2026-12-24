"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const detection = require("../layout_fixer_detection.js");

const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const labels = [
    ["en", "Result copied", "Could not copy automatically. Copy the result manually."],
    ["ru", "Результат скопирован", "Не удалось скопировать автоматически. Скопируйте результат вручную."],
    ["tg", "Натиҷа нусхабардорӣ шуд", "Худкор нусхабардорӣ нашуд. Натиҷаро дастӣ нусхабардорӣ кунед."],
];

function editor(language, mode) {
    const nodes = new Map();
    const writes = [];
    let fallback = 0, selections = 0;
    const element = () => ({
        value: "", textContent: "",
        classList: { add() {}, remove() {}, toggle() {} },
        setAttribute() {}, append() {}, replaceChildren() {},
        select() { selections++; },
    });
    const get = id => {
        if (!nodes.has(id)) nodes.set(id, element());
        return nodes.get(id);
    };
    const navigator = mode === "missing" ? {} : { clipboard: { async writeText(value) {
        if (mode !== "direct") throw new Error("fixture denies clipboard");
        writes.push(value);
    } } };
    vm.runInNewContext(app, {
        document: {
            getElementById: get, documentElement: element(), querySelectorAll: () => [],
            createElement: element,
            execCommand(command) {
                assert.equal(command, "copy");
                fallback++;
                if (mode === "throw") throw new Error("fixture fallback failure");
                return mode === "legacy" || mode === "missing";
            },
        },
        navigator, window: { LayoutFixerDetection: detection },
        setTimeout: () => 0, clearTimeout() {},
        localStorage: { getItem: () => null, setItem() {} },
    });
    get("uiLang").onchange({ target: { value: language } });
    get("source").value = "руддщ";
    get("convertBtn").onclick();
    assert.equal(get("result").value, "hello");
    return {
        get, writes,
        counts: () => [fallback, selections],
        copy: () => get("copyBtn").onclick(),
    };
}

for (const [language, copied, failed] of labels) {
    for (const mode of ["direct", "legacy", "missing", "false", "throw"]) {
        test(`${language} copy: ${mode}`, async () => {
            const fixture = editor(language, mode);
            await fixture.copy();
            await fixture.copy();
            assert.equal(fixture.get("toast").textContent, ["false", "throw"].includes(mode) ? failed : copied);
            assert.deepEqual(fixture.writes, mode === "direct" ? ["hello", "hello"] : []);
            assert.deepEqual(fixture.counts(), mode === "direct" ? [0, 0] : [2, 2]);
            assert.equal(fixture.get("source").value, "руддщ");
            assert.equal(fixture.get("result").value, "hello");
            assert.equal(fixture.get("copyBtn").disabled, false);
        });
    }
}
