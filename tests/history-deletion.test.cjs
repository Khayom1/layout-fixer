"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const detection = require("../layout_fixer_detection.497971c867ee0c37.js");
const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const key = "layout-fixer-history-v41";
const seed = { input: "руддщ", output: "hello", direction: "ruEn" };

function fakeStorage(value = JSON.stringify([seed])) {
    let writes = 0;
    return {
        denyRead: false, denyWrite: false,
        getItem(k) {
            if (k === "layout-fixer-history-mode-v1") return "persistent";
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
    const element = () => Object.assign(new EventTarget(), {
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

test("a stale add cannot overwrite a conversion from another tab", () => {
    const storage = fakeStorage(null), a = setup(storage), b = setup(storage);
    a.convert("руддщ");
    const saved = storage.value(), writes = storage.writes();
    b.convert("цщкдв");
    assert.equal(storage.writes(), writes);
    assert.equal(storage.value(), saved);
    assert.equal(b.get("source").value, "цщкдв");
    assert.equal(b.get("result").value, "world");
    assert.deepEqual(b.labels(), ["цщкдв"]);
    assert.ok(b.hints().some(message => message.includes("reload")));
    assert.ok(b.hints().some(message => message.includes("this tab only")));
    b.remove(0);
    assert.equal(storage.writes(), writes);
    assert.ok(b.hints().some(message => message.includes("reload")));
    assert.deepEqual(setup(storage).labels(), ["руддщ"]);
});

test("a stale add does not restore a row deleted by another tab", () => {
    const storage = fakeStorage(), a = setup(storage), b = setup(storage, "ru");
    a.remove(0);
    b.convert("цщкдв");
    assert.equal(storage.writes(), 1);
    assert.deepEqual(JSON.parse(storage.value()), []);
    assert.ok(b.hints().some(message => message.includes("обновите")));
    assert.equal(b.get("result").value, "world");
});

test("stale deletion hides the retired displayed row and never erases the other tab's addition", () => {
    const storage = fakeStorage(), a = setup(storage), b = setup(storage, "tg");
    a.convert("цщкдв");
    b.remove(0);
    assert.equal(storage.writes(), 1);
    assert.deepEqual(b.labels(), []);
    assert.match(b.toast(), /нав кунед/);
    assert.ok(b.hints().some(message => message.includes("ҷадвали дигар")));
    assert.deepEqual(setup(storage).labels(), ["цщкдв", "руддщ"]);
});

test("storage read failure after startup is not reported as another tab's change", () => {
    const storage = fakeStorage(), f = setup(storage);
    storage.denyRead = true;
    f.convert("цщкдв");
    assert.equal(storage.writes(), 0);
    assert.equal(f.get("result").value, "world");
    assert.deepEqual(f.labels(), ["цщкдв"]);
    assert.ok(f.hints().some(message => message.includes("this tab only")));
    assert.ok(!f.hints().some(message => message.includes("reload")));
});

test("duplicate rows retain individual identity after sequential local writes", () => {
    const storage = fakeStorage(), f = setup(storage);
    f.convert(seed.input);
    assert.deepEqual(f.labels(), [seed.input, seed.input]);
    f.remove(1);
    assert.equal(f.toast(), "History item removed");
    assert.deepEqual(JSON.parse(storage.value()), [seed]);
});

test("an externally changed unreadable snapshot is never overwritten", () => {
    const storage = fakeStorage(), f = setup(storage);
    storage.setItem(key, "{broken externally");
    f.convert("цщкдв");
    assert.equal(storage.writes(), 1);
    assert.equal(storage.value(), "{broken externally");
    assert.equal(f.get("result").value, "world");
});
