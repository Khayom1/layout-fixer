"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { File } = require("node:buffer");
const detection = require("../layout_fixer_detection.js");
const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");

function deferred() {
    let resolve, reject;
    const promise = new Promise((a, b) => { resolve = a; reject = b; });
    return { promise, resolve, reject };
}

function setup(lang = "en") {
    const nodes = new Map(), copies = [], downloads = [];
    let history = [];
    const el = () => ({
        value: "", textContent: "", children: [],
        classList: { add() {}, remove() {}, toggle() {} },
        append(...items) { this.children.push(...items); },
        replaceChildren() { this.children = []; },
        setAttribute() {}, focus() {}, click() {}, select() {},
    });
    const get = id => { if (!nodes.has(id)) nodes.set(id, el()); return nodes.get(id); };
    const pending = [];
    vm.runInNewContext(app, {
        window: { LayoutFixerDetection: detection },
        document: { documentElement: el(), getElementById: get, createElement: el, querySelectorAll: () => [] },
        navigator: { clipboard: {
            readText() { const next = deferred(); pending.push(next); return next.promise; },
            async writeText(value) { copies.push(value); },
        } },
        localStorage: { getItem: () => null, setItem(key, data) { history = JSON.parse(data); } },
        URL: { createObjectURL(blob) { downloads.push(blob); return "blob:fixture"; }, revokeObjectURL() {} },
        Blob,
        setTimeout: () => 0, clearTimeout() {},
    });
    const click = id => get(id).onclick();
    const type = value => { get("source").value = value; get("source").oninput(); };
    const toast = () => get("toast").textContent;
    const choose = file => {
        const picker = get("fileInput");
        picker.files = [file];
        picker.value = "fixture.txt";
        return picker.onchange({ target: picker });
    };
    const select = (read, size = 20) => choose({ size, text: () => read });
    get("uiLang").onchange({ target: { value: lang } });
    type("руддщ"); click("convertBtn");
    return { get, click, type, toast, select, choose, pending, copies, downloads, history: () => history };
}

test("an older import cannot replace a newer accepted import or change its picker and toast", async () => {
    const f = setup(), first = deferred(), second = deferred();
    const a = f.select(first.promise), b = f.select(second.promise);
    second.resolve("newer"); await b;
    const toast = f.toast();
    f.get("fileInput").value = "later-picker";
    first.resolve("older"); await a;
    assert.equal(f.get("source").value, "newer");
    assert.equal(f.get("fileInput").value, "later-picker");
    assert.equal(f.toast(), toast);
    assert.equal(f.get("result").value, "");
    assert.equal(f.history().length, 1);
});

for (const action of ["type", "clear", "convert", "swap", "history"]) {
    test("pending paste cannot win over later " + action, async () => {
        const f = setup(), paste = f.click("pasteBtn");
        if (action === "type") f.type("руддщ"); // Identical input is still a new action.
        if (action === "clear") f.click("clearBtn");
        if (action === "convert") f.click("convertBtn");
        if (action === "swap") f.click("swapBtn");
        if (action === "history") f.get("history").children[0].children[1].onclick();
        const before = [f.get("source").value, f.get("result").value, f.toast(), f.history().length];
        f.pending[0].resolve("stale text"); await paste;
        assert.deepEqual([f.get("source").value, f.get("result").value, f.toast(), f.history().length], before);
    });
}

test("newer import wins over delayed paste failure and old output cannot be copied or downloaded", async () => {
    const f = setup(), pasting = f.click("pasteBtn");
    await f.select(Promise.resolve("цщкдв"));
    const feedback = f.toast();
    f.pending[0].reject(new Error("fixture")); await pasting;
    assert.equal(f.get("source").value, "цщкдв");
    assert.equal(f.toast(), feedback);
    assert.equal(f.get("result").value, "");
    assert.equal(f.get("copyBtn").disabled, true);
    assert.equal(f.get("downloadBtn").disabled, true);
    await f.click("copyBtn"); f.click("downloadBtn");
    assert.deepEqual(f.copies, []);
    assert.deepEqual(f.downloads, []);
    f.get("source").onkeydown({ ctrlKey: true, key: "Enter", preventDefault() {} });
    await f.click("copyBtn"); f.click("downloadBtn");
    assert.deepEqual(f.copies, ["world"]);
    assert.equal(await f.downloads[0].text(), "world");
    assert.equal(f.history()[0].input, "цщкдв");
});

test("whitespace invalidates the previous output and leaves prior history intact", () => {
    const f = setup();
    f.type(" \t");
    f.click("convertBtn");
    assert.equal(f.get("result").value, "");
    assert.equal(f.history().length, 1);
});

test("newest paste replaces source, invalidates result and keeps history", async () => {
    const f = setup(), a = f.click("pasteBtn"), b = f.click("pasteBtn");
    f.pending[1].resolve("new"); await b;
    f.pending[0].resolve("old"); await a;
    assert.equal(f.get("source").value, "new");
    assert.equal(f.get("result").value, "");
    assert.equal(f.history().length, 1);
});

for (const [lang, message] of [
    ["en", "Could not read the file. Choose it again."],
    ["ru", "Не удалось прочитать файл. Выберите его снова."],
    ["tg", "Файл хонда нашуд. Онро аз нав интихоб кунед."],
]) {
    test(lang + " failed read preserves the current result and permits selecting again", async () => {
        const f = setup(lang), failed = deferred();
        const read = f.select(failed.promise);
        failed.reject(new Error("fixture")); await read;
        assert.equal(f.toast(), message);
        assert.equal(f.get("fileInput").value, "");
        assert.equal(f.get("source").value, "руддщ");
        assert.equal(f.get("result").value, "hello");
        assert.equal(f.history().length, 1);
        await f.select(Promise.resolve("цщкдв"));
        assert.equal(f.get("source").value, "цщкдв");
        assert.equal(f.get("result").value, "");
    });
}

test("the same native UTF-8 file can be selected after a failed read", async () => {
    const f = setup("tg"), failure = deferred();
    const payload = "Салом, кӯл 🙂";
    const file = new File([payload], "fixture.txt", { type: "text/plain" });
    assert.equal(file.size, Buffer.byteLength(payload, "utf8"));
    let reads = 0;
    const readNative = file.text.bind(file);
    Object.defineProperty(file, "text", { value() {
        reads++;
        return reads === 1 ? failure.promise : readNative();
    } });

    const first = f.choose(file);
    assert.equal(f.get("fileInput").value, "", "picker resets before the pending read settles");
    failure.reject(new Error("fixture"));
    await first;
    assert.equal(f.toast(), "Файл хонда нашуд. Онро аз нав интихоб кунед.");
    assert.equal(f.get("result").value, "hello");
    assert.equal(f.history().length, 1);

    await f.choose(file);
    assert.equal(reads, 2);
    assert.equal(f.get("source").value, payload);
    assert.equal(f.get("result").value, "");
    assert.equal(f.history().length, 1);
});

test("a stale import rejection leaves the newer native file, picker and feedback untouched", async () => {
    const f = setup(), stale = deferred();
    const oldRead = f.select(stale.promise);
    await f.choose(new File(["цщкдв"], "newer.txt", { type: "text/plain" }));
    f.click("convertBtn");
    const message = f.toast();
    f.get("fileInput").value = "third-selection.txt";
    stale.reject(new Error("fixture stale read"));
    await oldRead;
    assert.equal(f.get("source").value, "цщкдв");
    assert.equal(f.get("result").value, "world");
    assert.equal(f.get("fileInput").value, "third-selection.txt");
    assert.equal(f.toast(), message);
    assert.equal(f.history()[0].input, "цщкдв");
});
