"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const detection = require("../layout_fixer_detection.js");
const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const key = "layout-fixer-history-v41";
const seed = { input: "руддщ", output: "hello", direction: "ruEn" };

function fakeStorage(value = JSON.stringify([seed])) {
    let writes = 0;
    return {
        denyRead: false, denyWrite: false,
        getItem(k) {
            if (k !== key) return null;
            if (this.denyRead) throw new Error("fixture read denied");
            return value;
        },
        setItem(k, data) {
            assert.equal(k, key);
            writes++;
            if (this.denyWrite) throw new Error("fixture write denied");
            value = data;
        },
        value: () => value, writes: () => writes,
    };
}

function setup(storage, lang = "en") {
    const nodes = new Map();
    const element = () => ({
        value: "", textContent: "", children: [],
        classList: { add() {}, remove() {}, toggle() {} },
        setAttribute() {}, focus() {}, append(...items) { this.children.push(...items); },
        replaceChildren() { this.children = []; },
    });
    const get = id => {
        if (!nodes.has(id)) nodes.set(id, element());
        return nodes.get(id);
    };
    vm.runInNewContext(app, {
        document: { getElementById: get, documentElement: element(), createElement: element, querySelectorAll: () => [] },
        window: { LayoutFixerDetection: detection },
        localStorage: storage, setTimeout: () => 0, clearTimeout() {},
    });
    get("uiLang").onchange({ target: { value: lang } });
    const rows = () => get("history").children.filter(row => row.children.length === 3);
    return { get, rows,
        labels: () => rows().map(row => row.children[0].textContent),
        hints: () => get("history").children.filter(row => !row.children.length).map(row => row.textContent),
        remove: index => rows()[index].children[2].onclick(),
        convert(value) { get("source").value = value; get("source").oninput(); get("convertBtn").onclick(); },
        toast: () => get("toast").textContent,
    };
}

test("failed deletion leaves the saved row visible and a later conversion does not silently commit it", () => {
    const storage = fakeStorage(), f = setup(storage);
    storage.denyWrite = true;
    f.remove(0);
    assert.deepEqual(f.labels(), ["руддщ"]);
    assert.match(f.toast(), /Could not delete the saved item/);
    assert.deepEqual(JSON.parse(storage.value()), [seed]);

    storage.denyWrite = false;
    f.convert("цщкдв");
    assert.deepEqual(JSON.parse(storage.value()).map(row => row.input), ["цщкдв", "руддщ"]);
    f.remove(1);
    assert.equal(f.toast(), "History item removed");
    assert.deepEqual(setup(storage).labels(), ["цщкдв"]);
});

test("an unsaved session item can be removed without rewriting saved history", () => {
    const storage = fakeStorage(), f = setup(storage, "ru");
    storage.denyWrite = true;
    f.convert("цщкдв");
    assert.equal(f.get("result").value, "world");
    assert.deepEqual(f.labels(), ["цщкдв", "руддщ"]);
    assert.ok(f.hints().some(message => message.includes("только до закрытия")));
    const writes = storage.writes();
    f.remove(0);
    assert.equal(storage.writes(), writes);
    assert.equal(f.toast(), "Запись удалена из этой вкладки.");
    assert.deepEqual(f.labels(), ["руддщ"]);
    assert.deepEqual(JSON.parse(storage.value()), [seed]);
});

test("unreadable history does not get overwritten even if the browser later permits writes", () => {
    const storage = fakeStorage();
    storage.denyRead = true;
    const f = setup(storage, "tg");
    assert.ok(f.hints().some(message => message.includes("дастрас нест")));
    storage.denyRead = false;
    f.convert("цщкдв");
    assert.equal(f.get("result").value, "world");
    assert.equal(storage.writes(), 0);
    assert.deepEqual(JSON.parse(storage.value()), [seed]);
    f.remove(0);
    assert.equal(storage.writes(), 0);
    assert.deepEqual(setup(storage).labels(), ["руддщ"]);
});

test("invalid history remains untouched while text conversion still works", () => {
    const storage = fakeStorage("{broken"), f = setup(storage);
    f.convert("руддщ");
    assert.equal(f.get("result").value, "hello");
    assert.equal(storage.value(), "{broken");
    assert.equal(storage.writes(), 0);
});
