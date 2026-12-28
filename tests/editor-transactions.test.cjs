"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { File } = require("node:buffer");
const detection = require("../layout_fixer_detection.497971c867ee0c37.js");
const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");

function deferred() {
    let resolve, reject;
    const promise = new Promise((a, b) => { resolve = a; reject = b; });
    return { promise, resolve, reject };
}

function setup(lang = "en", helper = detection, noReview = false, modelTextarea = false, missingCapability = null) {
    const nodes = new Map(), copies = [], downloads = [], revoked=[], clicks=[], downloadTimers=new Map();
    let downloadFault=null, nextUrl=0, nextTimer=0, downloadHook=null, downloadStageHook=null;
    let history = [], historyRaw = null, historyWrites = 0;
    const root = { lang: "en" }, theme = new Set();
    root.classList = { add: value => theme.add(value), toggle(value) { if (theme.delete(value)) return false; theme.add(value); return true; } };
    const markup = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    const el = () => Object.assign(new EventTarget(), {
        value: "", textContent: "", children: [], attributes: new Map(), selectionStart: 0, selectionEnd: 0, selectionDirection: "none",
        setSelectionRange(start,end,direction="none") { this.selectionStart=start; this.selectionEnd=end; this.selectionDirection=direction; },
        classList: { add() {}, remove() {}, toggle() {} },
        append(...items) { this.children.push(...items); },
        replaceChildren() { this.children = []; },
        setAttribute(name, value) { this.attributes.set(name, value); }, focus() {}, click() {}, select() {},
    });
    const get = id => { if(id==="selectionUnavailable"&&!markup.includes('id="selectionUnavailable"'))return null; if(noReview && (id.startsWith("review") || id.startsWith("preview") || ["undoReviewBtn","applyReviewBtn","cancelReviewBtn"].includes(id)))return null; if (!nodes.has(id)) nodes.set(id, el()); return nodes.get(id); };
    function makePicker(){const picker=el();picker.cloneNode=()=>makePicker();picker.replaceWith=next=>nodes.set("fileInput",next);return picker;}
    nodes.set("fileInput",makePicker());
    if(missingCapability==="selection")get("source").setSelectionRange=undefined;
    if (modelTextarea) for (const id of ["source", "result"]) {
        let value = "";
        Object.defineProperty(get(id), "value", { get: () => value, set: text => { value = String(text).replace(/\r\n?/g, "\n"); } });
    }
    for (const id of ["uiLang", "themeBtn", "helpBtn", "clearInputBtn", "directionGroup", "importBtn", "downloadBtn"]) {
        const tag = markup.match(new RegExp(`<[^>]+id="${id}"[^>]*>`))?.[0];
        const name = tag?.match(/aria-label="([^"]+)"/)?.[1];
        if (name) get(id).setAttribute("aria-label", name);
        const describedBy = tag?.match(/aria-describedby="([^"]+)"/)?.[1];
        if (describedBy) get(id).setAttribute("aria-describedby", describedBy);
        const title = tag?.match(/title="([^"]+)"/)?.[1];
        if (title) get(id).title = title;
    }
    const convertLabel = Object.assign(get("convertBtn"), { dataset: { i18n: "convert" } });
    const txtHelp = Object.assign(get("ordinaryTxtHelp"), { dataset: { i18n: "ordinaryTxtHelp" } });
    const convertHelp = Object.assign(get("ordinaryConvertHelp"), { dataset: { i18n: "ordinaryConvertHelp" } });
    const sourceShortcut=Object.assign(get("sourceShortcut"),{dataset:{i18n:"shortcut"}});
    get("workflowHelp").hidden=true;
    if(get("reviewControls"))get("reviewControls").hidden=true;
    const unavailable=get("selectionUnavailable");if(unavailable){unavailable.hidden=true;unavailable.dataset={i18n:"selectionUnavailable"};}
    const workflowLabels=[["workflowHelpTitle","workflowHelpTitle"],["workflowHelpConvert","workflowHelpConvert"],["workflowHelpSelection","workflowHelpSelection"],["workflowHelpPhysical","workflowHelpPhysical"],["workflowHelpFiles","workflowHelpFiles"],["workflowHelpShortcut","shortcut"],["layoutMethodNote","layoutMethodNote"]].map(([id,key])=>Object.assign(get(id),{dataset:{i18n:key}}));
    const pending = [], windowEvents = new Map(), documentEvents=new Map();
    let documentHidden=false;
    const guide = Object.assign(el(), { dataset: { i18n: "tip2" } });
    vm.runInNewContext(app, {
        Intl: missingCapability==="segmenter"?{}:missingCapability==="intl"?undefined:Intl,
        window: { LayoutFixerDetection: helper, addEventListener(name, callback) { windowEvents.set(name, callback); } },
        document: { get hidden(){return documentHidden;}, addEventListener(name,callback){documentEvents.set(name,callback);}, documentElement: root, getElementById: get, body:{appendChild(){if(downloadFault==="append")throw Error("fixture append denial");downloadStageHook?.("append");}},
            createElement: tag => {const node=el();if(tag==="a"){node.remove=()=>{};node.click=()=>{if(downloadFault==="click")throw Error("fixture click denial");clicks.push(node.href);downloadHook?.();};}return node;}, querySelectorAll: selector => selector === "[data-i18n]" ? [guide, convertLabel, txtHelp, sourceShortcut, convertHelp,...workflowLabels,...(unavailable?[unavailable]:[])] : [] },
        navigator: { clipboard: {
            readText() { const next = deferred(); pending.push(next); return next.promise; },
            async writeText(value) { copies.push(value); },
        } },
        localStorage: { getItem: key => key === "layout-fixer-history-v41" ? historyRaw : key === "layout-fixer-history-mode-v1" ? "persistent" : null, setItem(key, data) { if (key === "layout-fixer-history-v41") { historyWrites++; historyRaw = data; history = JSON.parse(data); } } },
        URL: { createObjectURL(blob) { if(downloadFault==="url")throw Error("fixture URL denial");downloads.push(blob);const url="blob:fixture/"+(++nextUrl);downloadStageHook?.("url");return url; }, revokeObjectURL(url) {revoked.push(url);} },
        Blob, TextDecoder,
        setTimeout(fn,delay){const id=++nextTimer;if(delay===1000){if(downloadFault==="timer")throw Error("fixture timer denial");downloadTimers.set(id,fn);}return id;}, clearTimeout(id){downloadTimers.delete(id);},
    });
    const click = id => get(id).onclick();
    const type = value => { get("source").value = value; get("source").oninput(); };
    const toast = () => get("toast").textContent;
    const openPicker=()=>{click("importBtn");return get("fileInput");};
    const deliver=(picker,file)=>{
        picker.files = [file];picker.value = "fixture.txt";
        return picker.onchange?.({target:picker});
    };
    const choose = file => deliver(openPicker(),file);
    const select = (read, size = 20) => choose({ size, arrayBuffer: () => Promise.resolve(read).then(value => new TextEncoder().encode(value).buffer) });
    get("uiLang").onchange({ target: { value: lang } });
    type("руддщ"); click("convertBtn");
    return { get, click, type, toast, guide, select, choose, openPicker, deliver, pending, copies, downloads, revoked, clicks, downloadTimers, failDownload(mode){downloadFault=mode;},onDownload(fn){downloadHook=fn;},onDownloadStage(fn){downloadStageHook=fn;},expireDownloads(){for(const [id,fn] of [...downloadTimers]){downloadTimers.delete(id);fn();}}, root, theme, markup, page(name) { windowEvents.get(name)?.({persisted:true}); }, visible(value){documentHidden=!value;documentEvents.get("visibilitychange")?.({});}, history: () => history, historyWrites: () => historyWrites };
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
    const readNative = file.arrayBuffer.bind(file);
    Object.defineProperty(file, "arrayBuffer", { value() {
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

const autoCopy = {
    en: ["Using Russian keyboard layout (RU → EN)", "Using Tajik keyboard layout (TJ → EN)",
         "AUTO uses the Tajik layout when Tajik-specific letters are present. For shared Cyrillic letters it uses the Russian layout. For Latin text, choose the target layout."],
    ru: ["Выбрана русская раскладка (RU → EN)", "Выбрана таджикская раскладка (TJ → EN)",
         "АВТО выбирает таджикскую раскладку при наличии особых таджикских букв, а для общих букв кириллицы — русскую. Для латиницы выберите раскладку назначения."],
    tg: ["Раскладкаи русӣ интихоб шуд (RU → EN)", "Раскладкаи тоҷикӣ интихоб шуд (TJ → EN)",
         "ХУДКОР бо ҳарфҳои хоси тоҷикӣ раскладкаи тоҷикиро интихоб мекунад, бо ҳарфҳои муштараки кириллӣ бошад, русиро. Барои матни лотинӣ раскладкаи мақсадро интихоб кунед."],
};
for (const [lang, [ruHint, tjHint, guide]] of Object.entries(autoCopy)) {
    test(`AUTO describes the keyboard layout rather than the input language (${lang})`, () => {
        const f = setup(lang);
        for (const [source, mode, button, hint] of [
            ["Салом", "ruEn", "ruEn", ruHint],
            ["Салом, ҷаҳон!", "tgEn", "tgEn", tjHint],
        ]) {
            f.click("auto"); f.type(source); f.click("convertBtn");
            assert.equal(f.get("detectLabel").textContent, hint);
            assert.equal(f.history()[0].direction, mode);
            assert.equal(f.history()[0].input, source);
            const actual = f.get("result").value;
            assert.ok(actual);
            f.click(button); f.click("convertBtn");
            assert.equal(f.get("result").value, actual);
            assert.notEqual(f.get("detectLabel").textContent, hint);
        }
        f.click("auto"); f.type("salom"); f.click("convertBtn");
        assert.equal(f.get("result").value, "");
        assert.match(f.get("detectLabel").textContent, /EN → RU.*EN → TJ/);
        assert.equal(f.guide.textContent, guide);
    });
}

for (const [language, unit] of [
    ["en", "Unicode code points"],
    ["ru", "Кодовые точки Юникода"],
    ["tg", "Нуқтаҳои рамзии Юникод"],
]) {
    test(`editor counters report raw Unicode code points in ${language}`, () => {
        const f = setup(language);
        const tail = "🙂e\u0301🇹🇯";
        f.click("ruEn");
        f.type("руддщ" + tail);
        assert.equal(f.get("sourceCount").textContent, unit + ": 10");
        assert.equal(f.get("resultCount").textContent, unit + ": 0");
        f.click("convertBtn");
        assert.equal(f.get("source").value, "руддщ" + tail);
        assert.equal(f.get("result").value, "hello" + tail);
        assert.equal(f.get("resultCount").textContent, unit + ": 10");
        assert.equal(f.history()[0].input, "руддщ" + tail);
        assert.equal(f.history()[0].output, "hello" + tail);
        f.click("clearBtn");
        assert.equal(f.get("sourceCount").textContent, unit + ": 0");
        assert.equal(f.get("resultCount").textContent, unit + ": 0");
        assert.equal(f.get("copyBtn").disabled, true);
    });
}

test("Tajik Swap follows the last converted direction, not the later mode selection or delayed import", async () => {
    const f = setup("tg");
    f.click("auto"); f.type("ҷон"); f.click("convertBtn");
    assert.equal(f.get("result").value, "~jjy");
    const rows = f.history().length;
    f.click("ruEn"); // Change selection without replacing the last conversion.
    const delayed = deferred();
    const read = f.select(delayed.promise);
    f.click("swapBtn");
    assert.equal(f.get("source").value, "~jjy");
    assert.equal(f.get("result").value, "");
    assert.equal(f.get("enTg").attributes.get("aria-pressed"), "true");
    assert.equal(f.get("ruEn").attributes.get("aria-pressed"), "false");
    assert.equal(f.get("detectLabel").textContent, "Барои табдил матни англисиро ворид кунед.");
    assert.equal(f.get("copyBtn").disabled, true);
    assert.equal(f.get("downloadBtn").disabled, true);
    await f.click("copyBtn"); f.click("downloadBtn");
    assert.deepEqual(f.copies, []);
    assert.deepEqual(f.downloads, []);
    delayed.resolve("unrelated previous file");
    await read;
    assert.equal(f.get("source").value, "~jjy");
    assert.equal(f.history().length, rows);
    f.click("convertBtn");
    assert.equal(f.get("result").value, "ҷон");
    assert.equal(f.history()[0].direction, "enTj");
});

test("Tajik Swap on unconverted text preserves it and explains that a result is needed", () => {
    const f = setup("tg");
    f.type("матни нави ман");
    const rows = f.history().length;
    f.click("swapBtn");
    assert.equal(f.get("source").value, "матни нави ман");
    assert.equal(f.get("result").value, "");
    assert.equal(f.history().length, rows);
    assert.equal(f.toast(), "Барои иваз кардан натиҷа нест");
});


test("changing the interface language updates accessible names without resetting the draft, theme, or direction", () => {
    const f = setup("en");
    const raw = "  ҷон e\u0301 🙂  ";
    f.click("themeBtn");
    f.click("enTg");
    f.type(raw);
    const oldHistory = f.history().slice();
    for (const [language, convert, labels] of [
        ["tg", "↗ Ислоҳи матн", ["Забони интерфейс", "Мавзӯи равшан", "Кумак", "Пок кардани матни воридшуда", "Самти табдил"]],
        ["ru", "↗ Исправить текст", ["Язык интерфейса", "Светлая тема", "Справка", "Очистить ввод", "Направление преобразования"]],
        ["en", "↗ Convert text", ["Interface language", "Light theme", "Help", "Clear input", "Conversion direction"]],
    ]) {
        f.get("uiLang").onchange({ target: { value: language } });
        assert.equal(f.root.lang, language);
        assert.equal(f.get("convertBtn").textContent, convert);
        assert.equal(f.get("source").value, raw);
        assert.equal(f.get("result").value, "");
        assert.equal(f.get("copyBtn").disabled, true);
        assert.equal(f.get("enTg").attributes.get("aria-pressed"), "true");
        assert.equal(f.get("auto").attributes.get("aria-pressed"), "false");
        assert.ok(f.theme.has("light"));
        assert.deepEqual(f.history(), oldHistory);
        const ids = ["uiLang", "themeBtn", "helpBtn", "clearInputBtn", "directionGroup"];
        for (const [i, id] of ids.entries()) {
            assert.equal(f.get(id).attributes.get("aria-label"), labels[i], id);
            if (i > 0 && i < 4) assert.equal(f.get(id).title, labels[i], id);
        }
        if (language === "en") assert.match(f.markup, /id="directionGroup"[^>]*aria-label="Conversion direction"/);
    }
});

// Shared contract with the Python engine in PR #4. Keep this fixture byte-identical.
const canonical = require("./canonical_cyrillic_cases.json");
const modeButton = {ruEn:"ruEn",enRu:"enRu",tgEn:"tgEn",enTj:"enTg"};
for (const mode of ["manual","auto"]) {
    for (const {composed,decomposed,direction,output} of canonical.pairs) {
        test(mode + " maps both spellings of " + composed + " but preserves raw history", () => {
            const f=setup();
            f.click(mode==="auto" ? "auto" : modeButton[direction]);
            for (const input of [composed,decomposed]) {
                f.type(input);f.click("convertBtn");
                assert.equal(f.get("result").value,output);
                assert.equal(f.get("source").value,input);
                assert.deepEqual(f.history()[0],{input,output,direction});
            }
        });
    }
}
for (const {input,direction,output} of canonical.manualControls) {
    test("canonical converter retains direction-specific mapping boundaries: "+JSON.stringify(input),()=>{
        const f=setup();
        f.click(modeButton[direction]);f.type(input);f.click("convertBtn");
        assert.equal(f.get("result").value, output);
        assert.equal(f.history()[0].input,input);
    });
}
test("AUTO direction still rejects unsupported and mixed inputs",()=>{
    for (const {input,direction} of canonical.detectionControls) {
        assert.equal(detection.detect(input).direction,direction);
    }
});

test("composed input still converts if an older cached detection helper is present", () => {
    const f=setup("en",{detect:detection.detect});
    f.click("tgEn");f.type("кӯл");f.click("convertBtn");
    assert.equal(f.get("result").value,"r~uk");
});

test("next direction never relabels or rewrites the still-copyable result", async () => {
    const f = setup();
    f.click("enTg"); f.type("~i"); f.click("convertBtn");
    const history = f.history();
    assert.equal(f.get("result").value, "ӣ");
    assert.equal(f.get("outputLang").textContent, "Tajik");
    f.click("enRu");
    assert.equal(f.get("result").value, "ӣ");
    assert.equal(f.get("outputLang").textContent, "Tajik");
    assert.equal(f.get("enRu").attributes.get("aria-pressed"),"true");
    assert.equal(f.get("modeInfo").textContent,"Mode: English → Russian");
    assert.equal(f.get("copyBtn").disabled,false);
    await f.click("copyBtn");
    assert.deepEqual(f.copies,["ӣ"]);
    assert.equal(f.history(),history);
    f.click("swapBtn");
    assert.equal(f.get("source").value,"ӣ");
    assert.equal(f.get("tgEn").attributes.get("aria-pressed"),"true");
    assert.equal(f.get("copyBtn").disabled,true);
});

test("interface-only locale changes translate the last AUTO result and hint without conversion",()=>{
    const f=setup();
    f.click("auto"); f.type("ӣ"); f.click("convertBtn");
    const history=f.history();
    assert.equal(f.get("result").value,"~i");
    for(const [lang, output, status, hint, mode] of [
        ["tg","Англисӣ","Табдил ёфт",autoCopy.tg[1],"Реҷа: Тоҷикӣ → Англисӣ"],
        ["ru","Английский","Преобразовано",autoCopy.ru[1],"Режим: Таджикский → Английский"],
        ["en","English","Converted",autoCopy.en[1],"Mode: Tajik → English"],
    ]){
        f.get("uiLang").onchange({target:{value:lang}});
        assert.equal(f.get("outputLang").textContent,output);
        assert.equal(f.get("resultStatus").textContent,status);
        assert.equal(f.get("detectLabel").textContent,hint);
        assert.equal(f.get("modeInfo").textContent,mode);
        assert.equal(f.get("result").value,"~i");
        assert.equal(f.get("source").value,"ӣ");
        assert.equal(f.get("copyBtn").disabled,false);
        assert.equal(f.history(),history);
        assert.equal(f.get("auto").attributes.get("aria-pressed"),"true");
    }
});

test("history restore, clear and failed AUTO render honest localized result state",()=>{
    const f=setup();
    f.click("enTg"); f.type("~i"); f.click("convertBtn");
    const history=f.history();
    f.click("clearBtn");
    f.get("uiLang").onchange({target:{value:"tg"}});
    assert.equal(f.get("resultStatus").textContent,"Омода");
    f.get("history").children[0].children[1].onclick();
    assert.equal(f.get("result").value,"ӣ");
    assert.equal(f.get("resultStatus").textContent,"Табдил ёфт");
    assert.equal(f.get("outputLang").textContent,"Тоҷикӣ");
    assert.equal(f.history(),history);
    f.click("auto"); f.type("salom"); f.click("convertBtn");
    assert.equal(f.get("result").value,"");
    assert.equal(f.get("copyBtn").disabled,true);
    f.get("uiLang").onchange({target:{value:"ru"}});
    assert.equal(f.get("resultStatus").textContent,"Не преобразовано");
    assert.match(f.get("detectLabel").textContent,/Латиница: выберите EN → RU или EN → TJ/);
    f.click("enRu");
    assert.equal(f.get("detectLabel").textContent,"Введите английский текст для преобразования.");
    assert.equal(f.history(),history);
});

const malformed = Uint8Array.from([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2]);
function editorState(f) {
    return {
        source: f.get("source").value, result: f.get("result").value,
        status: f.get("resultStatus").textContent, outputLang: f.get("outputLang").textContent,
        copyDisabled: f.get("copyBtn").disabled, downloadDisabled: f.get("downloadBtn").disabled,
        history: JSON.stringify(f.history()), writes: f.historyWrites(),
    };
}

for (const [lang, message] of [
    ["en", "This file is not valid UTF-8. Save it as UTF-8 and try again."],
    ["ru", "Файл не в кодировке UTF-8. Сохраните его в UTF-8 и повторите попытку."],
    ["tg", "Рамзгузории файл UTF-8 нест. Онро бо UTF-8 захира карда, аз нав кӯшиш кунед."],
]) {
    test(lang + " invalid UTF-8 preserves editor, output and saved history", async () => {
        const f = setup(lang), before = editorState(f);
        await f.choose(new File([malformed], "legacy.txt"));
        assert.deepEqual(editorState(f), before);
        assert.equal(f.toast(), message);
        assert.equal(f.get("fileInput").value, "");
        await f.choose(new File(["Салом, кӯл \uFFFD"], "valid.txt"));
        assert.equal(f.get("source").value, "Салом, кӯл \uFFFD");
        assert.equal(f.get("result").value, "");
        assert.equal(f.historyWrites(), before.writes);
    });
}

for (const bom of ["", "\uFEFF"]) {
    test("valid Tajik UTF-8 " + (bom ? "with BOM" : "without BOM") + " imports without conversion", async () => {
        const f = setup(), payload = "Салом, ғӣқӯҳҷ 🙂 \uFFFD";
        await f.choose(new File([bom + payload], "valid.txt"));
        assert.equal(f.get("source").value, payload);
        assert.equal(f.get("result").value, "");
        assert.equal(f.toast(), "File imported");
        assert.equal(f.historyWrites(), 1);
    });
}

test("strict import respects exact 2 MiB limit before reading", async () => {
    const f = setup(), payload = "a".repeat(2097152);
    const accepted = new File([payload], "limit.txt");
    await f.choose(accepted);
    assert.equal(f.get("source").value, payload);
    assert.equal(f.toast(), "File imported");
    f.type("руддщ"); f.click("convertBtn");
    const before = editorState(f);
    let reads = 0;
    await f.choose({ size: 2097153, text() { reads++; throw new Error("must not read"); },
        arrayBuffer() { reads++; throw new Error("must not read"); } });
    assert.equal(reads, 0);
    assert.deepEqual(editorState(f), before);
    assert.equal(f.toast(), "Text file is too large (maximum 2 MB)");
    assert.equal(f.get("fileInput").value, "");
});

for (const action of ["edit", "clear"]) {
    for (const outcome of ["invalid", "valid", "readFailure"]) {
        test("stale " + outcome + " byte import does not affect later " + action, async () => {
            const f = setup(), delayed = deferred();
            const read = f.choose({
                size: malformed.length,
                text: () => delayed.promise.then(bytes => new TextDecoder().decode(bytes)),
                arrayBuffer: () => delayed.promise,
            });
            if (action === "edit") f.type("new draft");
            else f.click("clearBtn");
            const before = editorState(f), feedback = f.toast();
            f.get("fileInput").value = "later-picker";
            if (outcome === "readFailure") delayed.reject(new Error("fixture"));
            else delayed.resolve(outcome === "invalid" ? malformed.buffer : new TextEncoder().encode("ғ").buffer);
            await read;
            assert.deepEqual(editorState(f), before);
            assert.equal(f.toast(), feedback);
            assert.equal(f.get("fileInput").value, "later-picker");
        });
    }
}

function selectRange(f, start, end=start, direction="none") {
    f.get("source").setSelectionRange(start,end,direction);
}
test("selection preview changes nothing until explicit apply, then exact undo restores previous editor", () => {
    const f=setup();
    f.type("prefix руддщ suffix"); f.click("ruEn"); f.click("convertBtn");
    selectRange(f,7,12,"backward");
    const previous=[f.get("source").value,f.get("result").value,f.historyWrites(),f.history().length];
    f.click("previewSelectionBtn");
    assert.equal(f.get("reviewPanel").hidden,false);
    assert.equal(f.get("reviewBefore").textContent,"руддщ");
    assert.equal(f.get("reviewAfter").textContent,"hello");
    assert.deepEqual([f.get("source").value,f.get("result").value,f.historyWrites(),f.history().length],previous);
    f.click("applyReviewBtn");
    assert.equal(f.get("source").value,"prefix hello suffix");
    assert.equal(f.get("result").value,"");
    assert.equal(f.get("copyBtn").disabled,true);
    assert.equal(f.get("reviewPanel").hidden,true);
    assert.equal(f.get("reviewBefore").textContent,"");
    assert.equal(f.get("undoReviewBtn").disabled,false);
    f.click("undoReviewBtn");
    assert.deepEqual([f.get("source").value,f.get("result").value,f.historyWrites(),f.history().length],previous);
    assert.deepEqual([f.get("source").selectionStart,f.get("source").selectionEnd,f.get("source").selectionDirection],[7,12,"backward"]);
    assert.equal(f.get("undoReviewBtn").disabled,true);
});
test("last complete word before caret uses selected mode and preserves surrounding whitespace", () => {
    const f=setup(); f.type("keep руддщ  tail"); f.click("ruEn"); selectRange(f,12);
    f.click("previewLastWordBtn");
    assert.equal(f.get("reviewBefore").textContent,"руддщ");
    assert.equal(f.get("reviewAfter").textContent,"hello");
    f.click("applyReviewBtn");
    assert.equal(f.get("source").value,"keep hello  tail");
    f.click("undoReviewBtn");
    assert.equal(f.get("source").value,"keep руддщ  tail");
    assert.equal(f.get("source").selectionStart,12);
    selectRange(f,7); f.click("previewLastWordBtn");
    assert.equal(f.get("reviewPanel").hidden,true,"caret inside word must not guess");
});
const ambiguousHint={en:"Select the full intended text; nearby punctuation may represent layout letters.",ru:"Выделите весь нужный текст: соседние знаки могут обозначать буквы раскладки.",tg:"Тамоми матни лозимро интихоб кунед: аломатҳои ҳамсоя метавонанд ҳарфҳои раскладка бошанд."};
for(const [mode,text,corrected] of [["enRu",".,rf","юбка"],["enRu","[kt,","хлеб"],["enTg","~g","ғ"],["enRu","rf.","каю"],["enRu","'rf","эка"],["enRu",".\u0301rf","ю\u0301ка"],["enTg","~\uFE0Fg","Ё\uFE0Fп"],["enRu","rf.\u0301","каю\u0301"]]){
    test("ambiguous last-word punctuation refuses a partial preview: "+text,()=>{
        for(const [lang,hint] of Object.entries(ambiguousHint)){
            const f=setup(lang);
            f.type(text);f.click(mode);selectRange(f,text.length);
            const before=editorState(f);f.click("previewLastWordBtn");
            assert.equal(f.get("reviewPanel").hidden,true);
            assert.equal(f.toast(),hint);
            f.click("applyReviewBtn");assert.deepEqual(editorState(f),before);
            selectRange(f,0,text.length);f.click("previewSelectionBtn");
            assert.equal(f.get("reviewBefore").textContent,text);
            assert.equal(f.get("reviewAfter").textContent,corrected);
        }
    });
}
test("ambiguous caret boundary and punctuation-only refusal preserve valid undo",()=>{
    const f=setup();f.type("rf .,rf");f.click("enRu");selectRange(f,0,2);f.click("previewSelectionBtn");f.click("applyReviewBtn");
    assert.equal(f.get("source").value,"ка .,rf");selectRange(f,7);f.click("previewLastWordBtn");
    assert.equal(f.toast(),ambiguousHint.en);assert.equal(f.get("reviewPanel").hidden,true);assert.equal(f.get("undoReviewBtn").disabled,false);
    f.click("undoReviewBtn");assert.equal(f.get("source").value,"rf .,rf");
    f.type("rf.");selectRange(f,2);f.click("previewLastWordBtn");
    assert.equal(f.toast(),ambiguousHint.en);assert.equal(f.get("reviewPanel").hidden,true);
    f.type(".");selectRange(f,1);f.click("previewLastWordBtn");assert.equal(f.toast(),ambiguousHint.en);
});
test("unmapped emoji, normal space boundaries and explicit word-internal apostrophe stay ordinary",()=>{
    const f=setup();f.click("enRu");
    for(const [text,expected] of [["🙂rf","rf"],["., rf","rf"],["rf 🙂","rf"],["r'f","r'f"]]){
        f.type(text);selectRange(f,text.endsWith(" 🙂")?2:text.length);f.click("previewLastWordBtn");
        assert.equal(f.get("reviewBefore").textContent,expected);
    }
    f.type("руддщ.");f.click("auto");selectRange(f,5);f.click("previewLastWordBtn");assert.equal(f.get("reviewAfter").textContent,"hello");
});
for(const action of ["edit","mode","selection","compose","cancel","clear"]) {
    test("stale or cancelled selection preview cannot apply after "+action,()=>{
        const f=setup(); f.type("руддщ world"); f.click("ruEn"); selectRange(f,0,5);
        f.click("previewSelectionBtn");
        assert.equal(f.get("reviewPanel").hidden,false);
        if(action==="edit") f.type("new draft");
        if(action==="mode") f.click("enRu");
        if(action==="selection") selectRange(f,6,11);
        if(action==="compose") f.get("source").dispatchEvent(new Event("compositionstart"));
        if(action==="cancel") f.click("cancelReviewBtn");
        if(action==="clear") f.click("clearBtn");
        const before=f.get("source").value,writes=f.historyWrites();
        f.click("applyReviewBtn");
        assert.equal(f.get("source").value,before);
        assert.equal(f.historyWrites(),writes);
        assert.equal(f.get("reviewPanel").hidden,true);
    });
}
test("partial grapheme and ambiguous AUTO selection do not produce a replacement",()=>{
    const f=setup(); f.type("и\u0304 🙂 руддщ"); f.click("tgEn"); selectRange(f,0,1);
    f.click("previewSelectionBtn"); assert.equal(f.get("reviewPanel").hidden,true);
    selectRange(f,3,4); f.click("previewSelectionBtn"); assert.equal(f.get("reviewPanel").hidden,true);
    f.type("abc руддщ"); f.click("auto"); selectRange(f,0,9);
    f.click("previewSelectionBtn"); assert.equal(f.get("reviewPanel").hidden,true);
    assert.equal(f.get("source").value,"abc руддщ");
});
test("IME composition blocks keyboard and explicit preview; later edit invalidates undo",()=>{
    const f=setup(); f.type("руддщ"); f.click("ruEn"); selectRange(f,0,5);
    f.get("source").dispatchEvent(new Event("compositionstart"));
    let prevented=false;
    f.get("source").onkeydown({ctrlKey:true,key:"Enter",isComposing:true,preventDefault(){prevented=true;}});
    assert.equal(prevented,false);
    f.click("previewSelectionBtn"); assert.equal(f.get("reviewPanel").hidden,true);
    f.get("source").dispatchEvent(new Event("compositionend"));
    f.click("previewSelectionBtn"); f.click("applyReviewBtn");
    f.type("new draft"); f.click("undoReviewBtn");
    assert.equal(f.get("source").value,"new draft");
});
test("new selection review supersedes an outstanding paste without storing selected text",async()=>{
    const f=setup(); f.type("руддщ"); f.click("ruEn"); selectRange(f,0,5);
    const p=f.click("pasteBtn");
    f.click("previewSelectionBtn"); f.pending[0].resolve("stale"); await p;
    assert.equal(f.get("source").value,"руддщ");
    assert.equal(f.get("reviewAfter").textContent,"hello");
});

test("old cached markup without review controls still supports whole-text conversion",()=>{
    const f=setup("en",detection,true);
    f.type("руддщ"); f.click("convertBtn");
    assert.equal(f.get("result").value,"hello");
});
test("Tajik length-changing conversion and undo preserve untouched text and selected offsets",()=>{
    const f=setup("tg"); f.type("A қҷҳ Z"); f.click("tgEn"); selectRange(f,2,5);
    f.click("previewSelectionBtn");
    assert.equal(f.get("reviewAfter").textContent,"~q~j~h");
    assert.equal(f.get("reviewDirection").textContent,"Тоҷикӣ → Англисӣ");
    f.get("uiLang").onchange({target:{value:"ru"}});
    assert.equal(f.get("reviewDirection").textContent,"Таджикский → Английский");
    f.click("applyReviewBtn");
    assert.equal(f.get("source").value,"A ~q~j~h Z");
    assert.deepEqual([f.get("source").selectionStart,f.get("source").selectionEnd],[2,8]);
    f.click("undoReviewBtn");
    assert.equal(f.get("source").value,"A қҷҳ Z");
    assert.deepEqual([f.get("source").selectionStart,f.get("source").selectionEnd],[2,5]);
});
test("range preview reads text, not markup, and refuses oversized ranges",()=>{
    const f=setup(); f.type("руддщ <script>"); f.click("ruEn"); selectRange(f,0,14);
    f.click("previewSelectionBtn");
    assert.equal(f.get("reviewBefore").textContent,"руддщ <script>");
    assert.equal(f.get("reviewBefore").children.length,0);
    f.type("р".repeat(16385)); selectRange(f,0,16385); f.click("previewSelectionBtn");
    assert.equal(f.get("reviewPanel").hidden,true);
    assert.match(f.toast(),/16,384/);
});

// Modeled HTML textarea API value normalization, not a native browser test.
for (const [lang, marker] of [["en","exact UTF-8 bytes"],["ru","точных байтов UTF-8"],["tg","байтҳои дақиқи UTF-8"]]) {
    test(lang+" ordinary TXT actions disclose normalized lines and BOM",()=>{
        const f=setup(lang,detection,false,true);
        const note=f.get("ordinaryTxtHelp");
        assert.match(f.markup, /id="ordinaryTxtHelp"[^>]*data-i18n="ordinaryTxtHelp"/);
        assert.equal(f.get("importBtn").attributes.get("aria-describedby"),"ordinaryTxtHelp");
        assert.equal(f.get("downloadBtn").attributes.get("aria-describedby"),"ordinaryTxtHelp");
        for (const token of ["CRLF","CR","LF","BOM","LF-TJ1",marker]) assert.ok(note.textContent.includes(token));
    });
}
test("ordinary UTF-8 TXT is normalized text, distinct from byte-exact file codec",async()=>{
    const f=setup("en",detection,false,true);
    const original=Buffer.from("\ufeffруддщ\r\nцщкдв\rеуые\n😀~","utf8");
    await f.choose(new File([original],"mixed.txt"));
    assert.equal(f.get("source").value,"руддщ\nцщкдв\nеуые\n😀~");
    f.click("ruEn"); f.click("convertBtn"); f.click("downloadBtn");
    assert.equal(f.get("result").value,"hello\nworld\ntest\n😀~");
    assert.deepEqual(Buffer.from(await f.downloads[0].arrayBuffer()),Buffer.from("hello\nworld\ntest\n😀~"));
    const snapshot=[f.get("source").value, f.get("result").value];
    await f.choose(new File([Uint8Array.of(255)],"bad.txt"));
    assert.deepEqual([f.get("source").value,f.get("result").value],snapshot);
    await f.choose(new File(["руддщ\nцщкдв\nеуые\n😀~"],"lf.txt"));
    f.click("convertBtn"); f.click("downloadBtn");
    assert.deepEqual(Buffer.from(await f.downloads[1].arrayBuffer()),Buffer.from("hello\nworld\ntest\n😀~"));
});


test("paste and file reads admitted before pagehide cannot replace restored editor or label new state", async () => {
    const f=setup(), paste=f.click("pasteBtn"), file=deferred(), old=f.select(file.promise);
    f.page("pagehide");f.page("pageshow");
    const before=[f.get("source").value,f.get("result").value,f.toast(),f.historyWrites()];
    file.resolve("old file");await old;
    f.pending[0].resolve("old clipboard");await paste;
    assert.deepEqual([f.get("source").value,f.get("result").value,f.toast(),f.historyWrites()],before);
    const current=f.click("pasteBtn");f.pending[1].resolve("fresh paste");await current;
    assert.equal(f.get("source").value,"fresh paste");
    assert.equal(f.get("result").value,"");
});
test("stale failure on restore is silent; hidden page starts no new clipboard read or file read", async()=>{
    const f=setup(),paste=f.click("pasteBtn");
    const before=[f.get("source").value,f.get("result").value,f.toast()];
    f.page("pagehide");
    let reads=0;
    const hiddenPaste=f.click("pasteBtn");
    if(f.pending.length>1)f.pending.at(-1).resolve("unexpected hidden read");
    await hiddenPaste;
    await f.choose({size:1,arrayBuffer(){reads++;return Promise.resolve(new ArrayBuffer(1));}});
    f.click("importBtn");
    f.page("pageshow");f.pending[0].reject(new Error("old"));await paste;
    assert.equal(f.pending.length,1);assert.equal(reads,0);
    assert.deepEqual([f.get("source").value,f.get("result").value,f.toast()],before);
});
test("explicit ingest is blocked during composition without touching clipboard or file",async()=>{
    const f=setup("tg");f.get("source").dispatchEvent(new Event("compositionstart"));
    let reads=0,opens=0;f.get("fileInput").click=()=>opens++;
    const composingPaste=f.click("pasteBtn");if(f.pending.length)f.pending.at(-1).resolve("unexpected IME read");await composingPaste;f.click("importBtn");
    await f.choose({size:1,arrayBuffer(){reads++;return Promise.resolve(new ArrayBuffer(1));}});
    assert.equal(f.pending.length,0);assert.equal(reads,0);assert.equal(opens,0);
    assert.equal(f.get("source").value,"руддщ");
    assert.equal(f.get("result").value,"hello");
    assert.equal(f.toast(),"Пеш аз табдил навиштанро ба анҷом расонед.");
    f.get("source").dispatchEvent(new Event("compositionend"));
    const accepted=f.click("pasteBtn");f.pending[0].resolve("fresh after IME");await accepted;
    assert.equal(f.get("source").value,"fresh after IME");
});
test("clipboard UTF-8 size failure preserves old result and accepts exact boundary afterwards",async()=>{
    const f=setup(),max=2*1024*1024,prior=[f.get("source").value,f.get("result").value,f.historyWrites()];
    for(const value of ["a".repeat(max+1),"😀".repeat(max/4)+"x"]){
      const op=f.click("pasteBtn");f.pending.at(-1).resolve(value);await op;
      assert.ok(f.get("source").value===prior[0]&&f.get("result").value===prior[1]&&f.historyWrites()===prior[2],"rejected ingest must retain editor");
      assert.equal(f.toast(),"Clipboard text exceeds 2 MiB. Paste a smaller part.");
    }
    const ok=f.click("pasteBtn");const exact="😀".repeat(max/4);f.pending.at(-1).resolve(exact);await ok;
    assert.equal(f.get("source").value,exact);assert.equal(f.get("result").value,"");
});
test("file admission rejects invalid declared size, wrong buffer and actual oversized bytes without replacing editor",async()=>{
    const f=setup(),max=2*1024*1024,prior=[f.get("source").value,f.get("result").value,f.historyWrites()];
    let reads=0;
    for(const size of [-1,NaN,max+1]){
      await f.choose({size,arrayBuffer(){reads++;return Promise.resolve(new ArrayBuffer(1));}});
      assert.ok(f.get("source").value===prior[0]&&f.get("result").value===prior[1]&&f.historyWrites()===prior[2],"rejected ingest must retain editor");
    }
    assert.equal(reads,0);
    await f.choose({size:1,arrayBuffer:async()=>new Uint8Array(max+1).buffer});
    assert.ok(f.get("source").value===prior[0]&&f.get("result").value===prior[1]&&f.historyWrites()===prior[2],"rejected ingest must retain editor");
    await f.choose({size:1,arrayBuffer:async()=>"not a buffer"});
    assert.ok(f.get("source").value===prior[0]&&f.get("result").value===prior[1]&&f.historyWrites()===prior[2],"rejected ingest must retain editor");
    await f.choose(new File(["new file"],"synthetic.txt"));
    assert.equal(f.get("source").value,"new file");
});

test("failed or pending ingest preserves the one correction undo snapshot until a replacement succeeds",async()=>{
    const f=setup();f.type("prefix руддщ");f.click("ruEn");f.click("convertBtn");
    selectRange(f,7,12,"backward");f.click("previewSelectionBtn");f.click("applyReviewBtn");
    const corrected=f.get("source").value;
    const p=f.click("pasteBtn");
    assert.equal(f.get("undoReviewBtn").disabled,false,"pending paste cannot consume undo");
    f.pending[0].reject(new Error("clipboard denied"));await p;
    assert.equal(f.get("undoReviewBtn").disabled,false);
    await f.choose(new File([new Uint8Array([255,254])],"bad.txt"));
    assert.equal(f.get("undoReviewBtn").disabled,false,"invalid file cannot consume undo");
    assert.equal(f.get("source").value,corrected);
    f.click("undoReviewBtn");
    assert.equal(f.get("source").value,"prefix руддщ");
    assert.equal(f.get("result").value,"prefix hello");
    assert.deepEqual([f.get("source").selectionStart,f.get("source").selectionEnd,f.get("source").selectionDirection],[7,12,"backward"]);
});
test("pending ingest keeps preview visible, applying it wins over a delayed file",async()=>{
    const f=setup();f.type("руддщ");f.click("ruEn");selectRange(f,0,5);
    f.click("previewSelectionBtn");const read=deferred(),file=f.select(read.promise);
    assert.equal(f.get("reviewPanel").hidden,false);
    f.click("applyReviewBtn");
    read.resolve("old file");await file;
    assert.equal(f.get("source").value,"hello");
    assert.equal(f.get("undoReviewBtn").disabled,false);
});
test("undo during a pending paste wins; later accepted ingest consumes only the current undo",async()=>{
    const f=setup();f.type("руддщ");f.click("ruEn");selectRange(f,0,5);
    f.click("previewSelectionBtn");f.click("applyReviewBtn");
    const old=f.click("pasteBtn");f.click("undoReviewBtn");
    f.pending[0].resolve("old paste");await old;
    assert.equal(f.get("source").value,"руддщ");
    selectRange(f,0,5);f.click("previewSelectionBtn");f.click("applyReviewBtn");
    const fresh=f.click("pasteBtn");f.pending[1].resolve("new paste");await fresh;
    assert.equal(f.get("source").value,"new paste");
    assert.equal(f.get("undoReviewBtn").disabled,true);
});
test("newer failed ingest supersedes older successful ingest without removing previous preview",async()=>{
    const f=setup();f.type("руддщ");f.click("ruEn");selectRange(f,0,5);f.click("previewSelectionBtn");
    const old=f.click("pasteBtn");
    await f.choose(new File([new Uint8Array([255])],"invalid.txt"));
    const feedback=f.toast();
    f.pending[0].resolve("old success");await old;
    assert.equal(f.get("toast").textContent,feedback);
    assert.equal(f.get("source").value,"руддщ");
    assert.equal(f.get("reviewPanel").hidden,false);
    f.click("applyReviewBtn");assert.equal(f.get("source").value,"hello");
});

test("file chooser opened before a newer edit or page restoration cannot read or replace it",async()=>{
 for(const change of ["edit","restore","composition"]){
    const f=setup(),picker=f.openPicker();let reads=0;
    if(change==="edit")f.type("new draft");
    if(change==="restore"){f.page("pagehide");f.page("pageshow");}
    if(change==="composition"){f.get("source").dispatchEvent(new Event("compositionstart"));f.get("source").dispatchEvent(new Event("compositionend"));}
    const before=[f.get("source").value,f.get("result").value,f.toast()];
    await f.deliver(picker,{size:1,arrayBuffer(){reads++;return Promise.resolve(new TextEncoder().encode("old file").buffer);}});
    assert.equal(reads,0);assert.deepEqual([f.get("source").value,f.get("result").value,f.toast()],before);
 }
});
test("older picker event cannot consume newer picker or clear its selection",async()=>{
 const f=setup(),old=f.openPicker(),fresh=f.openPicker();let reads=0;
 fresh.value="new-picker";
 await f.deliver(old,{size:1,arrayBuffer(){reads++;return Promise.resolve(new TextEncoder().encode("old").buffer);}});
 assert.notEqual(old,fresh);assert.equal(reads,0);assert.equal(fresh.value,"new-picker");
 await f.deliver(fresh,new File(["new file"],"new.txt"));assert.equal(f.get("source").value,"new file");
 await f.deliver(fresh,{size:1,arrayBuffer(){reads++;return Promise.resolve(new TextEncoder().encode("duplicate").buffer);}});
 assert.equal(reads,0);assert.equal(f.get("source").value,"new file");
});
test("cancelled picker cannot later admit a file; prior undo stays available",async()=>{
 const f=setup();f.type("руддщ");f.click("ruEn");selectRange(f,0,5);f.click("previewSelectionBtn");f.click("applyReviewBtn");
 const p=f.openPicker();let reads=0;
 p.oncancel?.({target:p});
 await f.deliver(p,{size:1,arrayBuffer(){reads++;return Promise.resolve(new TextEncoder().encode("late").buffer);}});
 assert.equal(reads,0);assert.equal(f.get("source").value,"hello");assert.equal(f.get("undoReviewBtn").disabled,false);
 f.click("undoReviewBtn");assert.equal(f.get("source").value,"руддщ");
});
test("opening a new picker supersedes an older pending clipboard operation even before file selection",async()=>{
 const f=setup(),old=f.click("pasteBtn"),p=f.openPicker();
 f.pending[0].resolve("old clipboard");await old;
 assert.equal(f.get("source").value,"руддщ");
 await f.deliver(p,new File(["new file"],"new.txt"));assert.equal(f.get("source").value,"new file");
});

function correctedTwoWords(){
    const f=setup();
    f.type("руддщ цщкдв");f.click("ruEn");selectRange(f,0,5,"backward");
    f.click("previewSelectionBtn");f.click("applyReviewBtn");
    assert.equal(f.get("source").value,"hello цщкдв");
    assert.equal(f.get("undoReviewBtn").disabled,false);
    return f;
}
test("a second preview and cancel retain the previous exact correction undo",()=>{
    const f=correctedTwoWords();
    selectRange(f,6,11);f.click("previewSelectionBtn");
    assert.equal(f.get("reviewAfter").textContent,"world");
    assert.equal(f.get("undoReviewBtn").disabled,false);
    f.click("cancelReviewBtn");f.click("undoReviewBtn");
    assert.equal(f.get("source").value,"руддщ цщкдв");
    assert.deepEqual([f.get("source").selectionStart,f.get("source").selectionEnd,f.get("source").selectionDirection],[0,5,"backward"]);
});
test("failed empty or unchanged preview does not consume a prior undo",()=>{
    for(const range of [[5,5],[0,5]]){
        const f=correctedTwoWords();
        selectRange(f,...range);f.click("previewSelectionBtn");
        assert.equal(f.get("reviewPanel").hidden,true);
        assert.equal(f.get("undoReviewBtn").disabled,false);
        f.click("undoReviewBtn");assert.equal(f.get("source").value,"руддщ цщкдв");
    }
});
test("refused stale selection apply retains the last actual edit's undo",()=>{
    const f=correctedTwoWords();
    selectRange(f,6,11);f.click("previewSelectionBtn");
    selectRange(f,0,5);f.click("applyReviewBtn");
    assert.equal(f.get("reviewPanel").hidden,true);
    assert.equal(f.get("source").value,"hello цщкдв");
    assert.equal(f.get("undoReviewBtn").disabled,false);
    f.click("undoReviewBtn");assert.equal(f.get("source").value,"руддщ цщкдв");
});
test("a second correction replaces rather than stacking the one undo",()=>{
    const f=correctedTwoWords();
    selectRange(f,6,11);f.click("previewSelectionBtn");f.click("applyReviewBtn");
    assert.equal(f.get("source").value,"hello world");
    f.click("undoReviewBtn");assert.equal(f.get("source").value,"hello цщкдв");
    assert.equal(f.get("undoReviewBtn").disabled,true);
});
test("non-mutating second preview supersedes pending paste but retains undo",async()=>{
    const f=correctedTwoWords();const p=f.click("pasteBtn");
    selectRange(f,6,11);f.click("previewSelectionBtn");f.click("cancelReviewBtn");
    f.pending[0].resolve("stale replacement");await p;
    assert.equal(f.get("source").value,"hello цщкдв");
    f.click("undoReviewBtn");assert.equal(f.get("source").value,"руддщ цщкдв");
});
test("a nested editor action during second preview admission cannot be overwritten",()=>{
    const f=correctedTwoWords(),panel=f.get("reviewPanel");let hidden=panel.hidden,armed=true;
    Object.defineProperty(panel,"hidden",{get:()=>hidden,set(value){hidden=value;if(armed&&value){armed=false;f.type("руддщ цщкдв");selectRange(f,6,11);}}});
    selectRange(f,6,11);f.click("previewSelectionBtn");
    assert.equal(f.get("source").value,"руддщ цщкдв");
    assert.equal(panel.hidden,true);
    assert.equal(f.get("undoReviewBtn").disabled,true);
});

test("ordinary download failure is localized and does not throw or change editor",()=>{
 for(const lang of ["en","ru","tg"]){
  const f=setup(lang);f.failDownload("url");
  const before=[f.get("source").value,f.get("result").value,f.history().length];
  assert.doesNotThrow(()=>f.click("downloadBtn"));
  assert.deepEqual([f.get("source").value,f.get("result").value,f.history().length],before);
  assert.equal(f.downloads.length,0);
  assert.match(f.toast(),{en:/Download could not be confirmed/,ru:/Не удалось подтвердить скачивание/,tg:/Боргирӣ тасдиқ нашуд/}[lang]);
 }
});
test("ordinary downloads are bounded, revoke on timer and pagehide, and never resume automatically",()=>{
 const f=setup();
 for(let i=0;i<5;i++)f.click("downloadBtn");
 assert.equal(f.downloads.length,4);assert.equal(f.clicks.length,4);assert.equal(f.downloadTimers.size,4);assert.match(f.toast(),/Wait briefly/);
 f.expireDownloads();assert.equal(f.revoked.length,4);assert.equal(f.downloadTimers.size,0);
 f.click("downloadBtn");assert.equal(f.clicks.length,5);const pending=[...f.downloadTimers.values()];
 f.page("pagehide");assert.equal(f.revoked.length,5);assert.equal(f.downloadTimers.size,0);
 f.click("downloadBtn");assert.equal(f.clicks.length,5);
 f.page("pageshow");pending.forEach(fn=>fn());assert.equal(f.revoked.length,5);assert.equal(f.clicks.length,5);
 f.click("downloadBtn");assert.equal(f.clicks.length,6);assert.equal(awaitableBlob(f.downloads.at(-1)),true);
 function awaitableBlob(blob){return blob instanceof Blob||typeof blob.text==="function";}
});

test("ordinary download append, click and scheduler failures revoke owned URL without retry; pagehide during click leaves no timer",()=>{
 for(const fault of ["append","click","timer"]){
  const f=setup();f.failDownload(fault);assert.doesNotThrow(()=>f.click("downloadBtn"));
  assert.equal(f.downloads.length,1);assert.equal(f.revoked.length,1);assert.equal(f.downloadTimers.size,0);
  assert.match(f.toast(),/Download could not be confirmed/);assert.equal(f.get("result").value,"hello");
  f.failDownload(null);f.click("downloadBtn");assert.equal(f.downloads.length,2);
 }
 const f=setup();f.onDownload(()=>f.page("pagehide"));f.click("downloadBtn");
 assert.equal(f.clicks.length,1);assert.equal(f.revoked.length,1);assert.equal(f.downloadTimers.size,0);
 f.page("pageshow");f.onDownload(null);f.click("downloadBtn");assert.equal(f.clicks.length,2);
});

test("ordinary paste and file reads share a bounded outstanding lease even after restoration",async()=>{
 const f=setup(),a=f.click("pasteBtn"),b=f.click("pasteBtn"),c=f.click("pasteBtn"),file=deferred();
 let reads=0;
 const last=f.choose({size:5,arrayBuffer(){reads++;return file.promise;}});
 assert.equal(reads,1);assert.equal(f.pending.length,3);
 const picker=f.get("fileInput");
 const refused=f.click("pasteBtn");if(f.pending.length>3)f.pending.at(-1).resolve("extra read");await refused;
 f.click("importBtn");
 assert.equal(f.pending.length,3);assert.equal(f.get("fileInput"),picker);
 assert.equal(f.toast(),"Wait for earlier text reads to finish, then try again.");
 f.page("pagehide");f.page("pageshow");
 const after=f.click("pasteBtn");if(f.pending.length>3)f.pending.at(-1).resolve("unexpected restoration read");await after;
 assert.equal(f.pending.length,3);
 f.pending[0].resolve("old clipboard");await a;
 const fresh=f.click("pasteBtn");assert.equal(f.pending.length,4);f.pending[3].resolve("fresh clipboard");await fresh;
 f.pending[1].resolve("older");f.pending[2].reject(Error("old denied"));file.resolve(new TextEncoder().encode("older").buffer);
 await Promise.all([b,c,last]);
 assert.equal(f.get("source").value,"fresh clipboard");assert.equal(f.get("result").value,"");
});
test("observed document hiding revokes in-flight reads across visibility ABA but a visible picker return is allowed",async()=>{
 const f=setup(),p=f.click("pasteBtn"),before=editorState(f);
 f.visible(false);const hidden=f.click("pasteBtn");if(f.pending.length>1)f.pending.at(-1).resolve("unexpected hidden read");await hidden;
 f.visible(true);f.pending[0].resolve("stale clipboard");await p;
 assert.deepEqual(editorState(f),before);assert.equal(f.pending.length,1);
 const picker=f.openPicker();f.visible(false);f.visible(true);
 await f.deliver(picker,new File(["fresh chooser return"],"safe.txt"));
 assert.equal(f.get("source").value,"fresh chooser return");
 const late=deferred(),op=f.choose({size:4,arrayBuffer(){return late.promise;}});
 f.visible(false);f.visible(true);late.resolve(new TextEncoder().encode("late").buffer);await op;
 assert.equal(f.get("source").value,"fresh chooser return");
 const hiddenPicker=f.openPicker();let reads=0;f.visible(false);
 await f.deliver(hiddenPicker,{size:1,arrayBuffer(){reads++;return Promise.resolve(new ArrayBuffer(1));}});f.visible(true);
 assert.equal(reads,0);assert.equal(f.get("source").value,"fresh chooser return");
});

test("exact source shortcut rejects repeats and extra chords and has localized scope",()=>{
  for(const [lang,label] of Object.entries({en:"In input: Ctrl / ⌘ + Enter to convert",ru:"В поле ввода: Ctrl / ⌘ + Enter — преобразовать",tg:"Дар майдони воридкунӣ: Ctrl / ⌘ + Enter барои табдил"})){
    const f=setup(lang);f.click("ruEn");
    const key=attrs=>{let prevented=false;f.get("source").onkeydown({key:"Enter",preventDefault(){prevented=true},...attrs});return prevented;};
    for(const [attrs,consumed] of [[{ctrlKey:true,repeat:true},true],[{ctrlKey:true,shiftKey:true},false],[{ctrlKey:true,altKey:true},false],[{ctrlKey:true,metaKey:true},false],[{metaKey:true,shiftKey:true},false],[{ctrlKey:true,defaultPrevented:true},false],[{ctrlKey:true,isComposing:true},false],[{ctrlKey:true,keyCode:229},false],[{},false],[{ctrlKey:true,key:"a"},false]]){
      f.type("цщкдв");const writes=f.historyWrites();
      assert.equal(key(attrs),consumed);assert.equal(f.get("result").value,"",JSON.stringify(attrs));assert.equal(f.historyWrites(),writes);
    }
    f.get("source").dispatchEvent(new Event("compositionstart"));
    const before=f.historyWrites();assert.equal(key({ctrlKey:true}),false);assert.equal(f.historyWrites(),before);
    f.get("source").dispatchEvent(new Event("compositionend"));
    for(const modifier of ["ctrlKey","metaKey"]){
      f.type("цщкдв");const writes=f.historyWrites();assert.equal(key({[modifier]:true}),true);
      assert.equal(f.get("result").value,"world");assert.equal(f.historyWrites(),writes+1);
      assert.equal(key({[modifier]:true,repeat:true}),true);assert.equal(f.historyWrites(),writes+1);
    }
    assert.equal(f.get("sourceShortcut").textContent,label);f.click("helpBtn");assert.equal(f.get("workflowHelp").hidden,false);assert.equal(f.get("workflowHelpShortcut").textContent,label);f.click("helpBtn");assert.equal(f.get("workflowHelp").hidden,true);
  }
  const html=setup().markup,tag=id=>html.match(new RegExp('<[^>]+id="'+id+'"[^>]*>'))[0];
  assert.match(tag("source"),/aria-keyshortcuts="Control\+Enter Meta\+Enter"/);
  assert.match(tag("convertBtn"),/aria-describedby="sourceShortcut ordinaryConvertHelp"/);
});
test("generic result and history privacy feedback only rewrites on actual text changes",()=>{
 const f=setup("en");f.click("ruEn");
 const record=id=>{const e=f.get(id),log=[];let value=e.textContent;Object.defineProperty(e,"textContent",{get:()=>value,set(v){value=v;log.push(v)}});return log;};
 const res=record("resultStatus"),privacy=record("historyPrivacyNotice"),hint=record("detectLabel");
 for(const value of ["р","ру","руддщ"])f.type(value);
 assert.deepEqual(res,["Not converted"]);assert.deepEqual(hint,[]);
 f.click("convertBtn");
 assert.deepEqual(res,["Not converted","Converted"]);assert.deepEqual(privacy,[]);
 const count=f.historyWrites();f.get("uiLang").onchange({target:{value:"en"}});
 assert.deepEqual(res,["Not converted","Converted"]);assert.deepEqual(privacy,[]);assert.deepEqual(hint,[]);
 assert.equal(f.historyWrites(),count);assert.equal(f.get("result").value,"hello");
 f.get("uiLang").onchange({target:{value:"ru"}});
 assert.equal(res.length,3);assert.equal(privacy.length,1);assert.equal(hint.length,1);
 f.get("uiLang").onchange({target:{value:"ru"}});
 assert.equal(res.length,3);assert.equal(privacy.length,1);assert.equal(hint.length,1);
});
test("editor live feedback describes existing controls without adding a live region for raw text",()=>{
 const html=setup().markup,tag=id=>html.match(new RegExp('<[^>]+id="'+id+'"[^>]*>'))[0];
 assert.match(tag("source"),/aria-describedby="inputLang sourceShortcut detectLabel ordinaryConvertHelp"/);
 assert.match(tag("result"),/aria-describedby="outputLang resultCount resultStatus"/);
 assert.match(tag("resultStatus"),/role="status" aria-live="polite" aria-atomic="true"/);
 assert.match(tag("directionGroup"),/aria-describedby="detectLabel layoutMethodNote"/);
 assert.doesNotMatch(tag("detectLabel"),/data-i18n|aria-live/);
 assert.doesNotMatch(tag("result"),/aria-live|role="status"/);
});

test("ordinary editor clear and swap cannot discard an active composition; retry is explicit",()=>{
 for(const [lang,message] of Object.entries({en:["Finish typing before changing the editor.","Finish typing before converting."],ru:["Завершите ввод перед изменением текста в редакторе.","Завершите ввод перед преобразованием."],tg:["Пеш аз тағйир додани матн навиштанро ба анҷом расонед.","Пеш аз табдил навиштанро ба анҷом расонед."]})){
   for(const action of ["clearInputBtn","clearBtn","swapBtn","convertBtn"]){
     const f=setup(lang),source=f.get("source");source.dispatchEvent(new Event("compositionstart"));
     const before=editorState(f);selectRange(f,1,3,"backward");
     f.click(action);assert.deepEqual(editorState(f),before,lang+" "+action);
     assert.deepEqual([source.selectionStart,source.selectionEnd,source.selectionDirection],[1,3,"backward"]);
     assert.equal(f.toast(),message[action==="convertBtn"?1:0]);
     source.dispatchEvent(new Event("compositionend"));
     assert.deepEqual(editorState(f),before,"must not replay automatically");
     f.click(action);
     if(action==="convertBtn"){assert.equal(f.historyWrites(),before.writes+1);assert.equal(f.get("result").value,"hello");}
     else {assert.equal(source.value,action==="swapBtn"?"hello":"");assert.equal(f.get("result").value,"");assert.equal(f.historyWrites(),before.writes);}
   }
 }
});
test("hidden and retired page cannot invoke ordinary conversion/clear/swap or its shortcut",()=>{
 for(const lifecycle of ["visibility","pagehide"])for(const action of ["clearInputBtn","clearBtn","swapBtn","convertBtn","shortcut"]){
   const f=setup(),before=editorState(f),oldToast=f.toast();
   if(lifecycle==="visibility")f.visible(false);else f.page("pagehide");
   if(action==="shortcut"){let consumed=false;f.get("source").onkeydown({key:"Enter",ctrlKey:true,preventDefault(){consumed=true;}});assert.equal(consumed,false);}
   else f.click(action);
   assert.deepEqual(editorState(f),before,lifecycle+" "+action);assert.equal(f.toast(),oldToast);
   if(lifecycle==="visibility")f.visible(true);else f.page("pageshow");
   assert.deepEqual(editorState(f),before,"no replay");
   f.click("convertBtn");assert.equal(f.historyWrites(),before.writes+1);
 }
});
test("hidden or retired review cannot apply, undo or cancel; explicit visible retry is allowed",()=>{
 for(const lifecycle of ["visibility","pagehide"])for(const action of ["applyReviewBtn","cancelReviewBtn","undoReviewBtn","previewSelectionBtn","previewLastWordBtn"]){
   const f=setup();f.click("ruEn");f.type("руддщ цщкдв");selectRange(f,0,5);f.click("previewSelectionBtn");
   if(action==="undoReviewBtn"){f.click("applyReviewBtn");assert.equal(f.get("undoReviewBtn").disabled,false);}
   const before=editorState(f),reviewBefore=f.get("reviewBefore").textContent,panel=f.get("reviewPanel").hidden,undo=f.get("undoReviewBtn").disabled;
   if(lifecycle==="visibility")f.visible(false);else f.page("pagehide");
   f.click(action);assert.deepEqual(editorState(f),before,lifecycle+" "+action);assert.equal(f.get("reviewPanel").hidden,panel);assert.equal(f.get("reviewBefore").textContent,reviewBefore);assert.equal(f.get("undoReviewBtn").disabled,undo);
   if(lifecycle==="visibility")f.visible(true);else f.page("pageshow");
   assert.deepEqual(editorState(f),before);
   if(action==="undoReviewBtn"){f.click(action);assert.equal(f.get("source").value,"руддщ цщкдв");}
   else {f.click("applyReviewBtn");assert.equal(f.get("source").value,"hello цщкдв");}
 }
});

const tajikSequenceHint={
 en:"Select the whole two-character Tajik layout sequence (for example, ~g).",
 ru:"Выделите всю двухсимвольную последовательность таджикской раскладки (например, ~g).",
 tg:"Тамоми пайдарпаии дуаломатии раскладкаи тоҷикиро интихоб кунед (масалан, ~g)."
};
test("explicit selection cannot start inside any Tajik two-key escape",()=>{
 for(const [lang,hint] of Object.entries(tajikSequenceHint))for(const key of "giquhjGIQUHJ"){
  const f=setup(lang);f.click("enTg");f.type("A ~"+key+" Z");selectRange(f,3,4,"backward");
  const before=editorState(f);f.click("previewSelectionBtn");
  assert.equal(f.get("reviewPanel").hidden,true,lang+" ~"+key);
  assert.equal(f.toast(),hint);
  f.click("applyReviewBtn");assert.deepEqual(editorState(f),before);
 }
});
test("explicit selection cannot end inside any Tajik two-key escape",()=>{
 for(const [lang,hint] of Object.entries(tajikSequenceHint))for(const key of "giquhjGIQUHJ"){
  const f=setup(lang);f.click("enTg");f.type("A ~"+key+" Z");selectRange(f,2,3);
  const before=editorState(f);f.click("previewSelectionBtn");
  assert.equal(f.get("reviewPanel").hidden,true,lang+" ~"+key);
  assert.equal(f.toast(),hint);
  f.click("applyReviewBtn");assert.deepEqual(editorState(f),before);
 }
});
test("Tajik escape refusal preserves previous exact undo; full pair, standalone tilde and Russian keys remain available",()=>{
 const f=setup();f.click("enTg");f.type("rf ~g");selectRange(f,0,2,"backward");f.click("previewSelectionBtn");f.click("applyReviewBtn");
 assert.equal(f.get("source").value,"ка ~g");
 selectRange(f,4,5);f.click("previewSelectionBtn");assert.equal(f.toast(),tajikSequenceHint.en);
 assert.equal(f.get("undoReviewBtn").disabled,false);f.click("undoReviewBtn");
 assert.equal(f.get("source").value,"rf ~g");assert.deepEqual([f.get("source").selectionStart,f.get("source").selectionEnd,f.get("source").selectionDirection],[0,2,"backward"]);
 f.type("A ~~g Z");selectRange(f,2,3);f.click("previewSelectionBtn");assert.equal(f.get("reviewAfter").textContent,"Ё");f.click("cancelReviewBtn");
 selectRange(f,3,5,"backward");f.click("previewSelectionBtn");assert.equal(f.get("reviewAfter").textContent,"ғ");f.click("applyReviewBtn");
 assert.equal(f.get("source").value,"A ~ғ Z");f.click("undoReviewBtn");assert.equal(f.get("source").value,"A ~~g Z");
 f.type("~x");selectRange(f,0,1);f.click("previewSelectionBtn");assert.equal(f.get("reviewAfter").textContent,"Ё");
 f.click("enRu");f.type("~g");selectRange(f,1,2);f.click("previewSelectionBtn");assert.equal(f.get("reviewAfter").textContent,"п");
 f.click("enTg");f.type("~\uFE0Fg");selectRange(f,2,3);f.click("previewSelectionBtn");assert.equal(f.get("reviewAfter").textContent,"п");
});


test("each localized direction has a full accessible name retaining exact visible abbreviation and pressed state",()=>{
 const f=setup("en");f.click("enTg");
 const before=[f.get("source").value,f.get("result").value,f.historyWrites()];
 const labels={
  en:["RU → EN — Russian to English","EN → RU — English to Russian","TJ → EN — Tajik to English","EN → TJ — English to Tajik","AUTO — Automatic detection"],
  ru:["RU → EN — с русского на английский","EN → RU — с английского на русский","TJ → EN — с таджикского на английский","EN → TJ — с английского на таджикский","АВТО — Автоопределение"],
  tg:["RU → EN — аз русӣ ба англисӣ","EN → RU — аз англисӣ ба русӣ","TJ → EN — аз тоҷикӣ ба англисӣ","EN → TJ — аз англисӣ ба тоҷикӣ","ХУДКОР — Муайянкунии худкор"]
 };
 const ids=["ruEn","enRu","tgEn","enTg","auto"];
 for(const [lang,names] of Object.entries(labels)){
  f.get("uiLang").onchange({target:{value:lang}});
  assert.deepEqual(ids.map(id=>f.get(id).attributes.get("aria-label")),names);
  assert.deepEqual(ids.map(id=>f.get(id).attributes.get("aria-pressed")),["false","false","false","true","false"]);
  assert.deepEqual([f.get("source").value,f.get("result").value,f.historyWrites()],before);
 }
 for(let n=0;n<ids.length;n++){
  f.click(ids[n]);
  assert.deepEqual(ids.map(id=>f.get(id).attributes.get("aria-pressed")),ids.map((_,i)=>String(i===n)));
 }
 for(let i=0;i<ids.length;i++)assert.match(f.markup,new RegExp('id="'+ids[i]+'"[^>]*aria-label="'+labels.en[i]+'"'));
});

const nothingToSwap={en:"Nothing to swap",ru:"Нет текста для обмена",tg:"Барои иваз кардан натиҷа нест"};
test("no-result Swap preserves active correction undo and preview in every locale",()=>{
 for(const [lang,message] of Object.entries(nothingToSwap)){
  const f=setup(lang);f.type("руддщ цщкдв");f.click("ruEn");f.click("convertBtn");
  selectRange(f,0,5,"backward");f.click("previewSelectionBtn");f.click("applyReviewBtn");
  assert.equal(f.get("result").value,"");assert.equal(f.get("undoReviewBtn").disabled,false);
  selectRange(f,6,11,"backward");f.click("previewSelectionBtn");
  const before=editorState(f),source=f.get("source");
  const review=[f.get("reviewBefore").textContent,f.get("reviewAfter").textContent];
  f.click("swapBtn");
  assert.equal(f.toast(),message);
  assert.deepEqual(editorState(f),before);
  assert.equal(f.get("undoReviewBtn").disabled,false);
  assert.equal(f.get("reviewPanel").hidden,false);
  assert.deepEqual([f.get("reviewBefore").textContent,f.get("reviewAfter").textContent],review);
  assert.deepEqual([source.selectionStart,source.selectionEnd,source.selectionDirection],[6,11,"backward"]);
  f.click("cancelReviewBtn");f.click("undoReviewBtn");
  assert.equal(source.value,"руддщ цщкдв");assert.equal(f.get("result").value,"hello world");
  assert.deepEqual([source.selectionStart,source.selectionEnd,source.selectionDirection],[0,5,"backward"]);
  assert.equal(f.historyWrites(),before.writes);
 }
});
for(const kind of ["paste","file"])test("no-result Swap does not supersede pending admitted "+kind,async()=>{
  const f=setup();f.type("руддщ");f.click("ruEn");selectRange(f,0,5,"backward");
  f.click("previewSelectionBtn");f.click("applyReviewBtn");
  const read=deferred(),task=kind==="paste"?f.click("pasteBtn"):f.select(read.promise);
  const writes=f.historyWrites();
  f.click("swapBtn");assert.equal(f.toast(),nothingToSwap.en);
  if(kind==="paste")f.pending[0].resolve("fresh paste");else read.resolve("fresh file");
  await task;
  assert.equal(f.get("source").value,"fresh "+kind);
  assert.equal(f.get("result").value,"");
  assert.equal(f.get("undoReviewBtn").disabled,true);
  assert.equal(f.historyWrites(),writes);
});
test("Swap preserves existing nonempty result semantics including whitespace and still supersedes ingest",async()=>{
 // A whitespace-only result is not an empty value. Exercise existing DOM
 // action semantics as a boundary, without claiming conversion produces it.
 const f=setup();f.get("result").value=" \t\n";const old=f.click("pasteBtn");
 const writes=f.historyWrites();f.click("swapBtn");
 assert.equal(f.get("source").value," \t\n");assert.equal(f.get("result").value,"");
 const state=editorState(f);f.pending[0].resolve("stale");await old;
 assert.deepEqual(editorState(f),state);assert.equal(f.historyWrites(),writes);
});

test("ordinary editor recovers from a missing compositionend on explicit final input only",()=>{
 const f=setup();f.click("ruEn");const source=f.get("source");
 source.dispatchEvent(new Event("compositionstart"));
 source.value="руддщ";source.oninput({isComposing:true,inputType:"insertCompositionText"});
 source.oninput({});f.click("convertBtn");
 assert.equal(f.get("result").value,"");assert.equal(f.toast(),"Finish typing before converting.");
 source.oninput({isComposing:false,inputType:"insertCompositionText"});
 f.click("convertBtn");assert.equal(f.get("result").value,"");assert.equal(f.toast(),"Finish typing before converting.");
 const writes=f.historyWrites();
 source.oninput({isComposing:false,inputType:"insertText"});
 assert.equal(f.get("result").value,"");assert.equal(f.historyWrites(),writes,"no implicit conversion");
 f.click("convertBtn");assert.equal(f.get("result").value,"hello");assert.equal(f.historyWrites(),writes+1);
});
for(const attrs of [{isComposing:true,inputType:"insertText"},{isComposing:false,inputType:"insertCompositionText"}]){
 test("ordinary intermediate input without compositionstart blocks editor actions: "+JSON.stringify(attrs),async()=>{
  const f=setup();f.click("ruEn");const source=f.get("source");
  source.value="руддщ";source.oninput(attrs);selectRange(f,0,5,"backward");
  const before=editorState(f),picker=f.get("fileInput");
  let consumed=false;
  source.onkeydown({key:"Enter",ctrlKey:true,preventDefault(){consumed=true;}});
  assert.equal(consumed,false);f.click("convertBtn");
  assert.equal(f.toast(),"Finish typing before converting.");assert.deepEqual(editorState(f),before);
  f.click("previewSelectionBtn");assert.equal(f.get("reviewPanel").hidden,true);
  f.click("clearInputBtn");f.click("clearBtn");f.click("swapBtn");assert.deepEqual(editorState(f),before);
  await f.click("pasteBtn");f.click("importBtn");
  assert.equal(f.pending.length,0);assert.equal(f.get("fileInput"),picker);
  assert.deepEqual([source.selectionStart,source.selectionEnd,source.selectionDirection],[0,5,"backward"]);
  source.oninput({isComposing:false,inputType:"insertText"});
  assert.deepEqual(editorState(f),before,"final input does not replay refused actions");
  f.click("previewSelectionBtn");assert.equal(f.get("reviewAfter").textContent,"hello");f.click("applyReviewBtn");
  assert.equal(source.value,"hello");f.click("undoReviewBtn");assert.equal(source.value,"руддщ");
 });
}

for(const stage of ["url","append"])test("ordinary TXT download denies observed visibility ABA before anchor click at "+stage,async()=>{
 const f=setup(),before=editorState(f),toast=f.toast();
 f.click("downloadBtn");assert.equal(f.clicks.length,1);assert.equal(f.downloadTimers.size,1);
 const first=f.clicks[0];
 let retired=0;
 f.onDownloadStage(point=>{
  if(point!==stage)return;
  retired++;f.visible(false);f.visible(true);
 });
 f.click("downloadBtn");
 assert.equal(retired,1);assert.equal(f.downloads.length,2);
 assert.deepEqual(f.clicks,[first],"retired second action must never dispatch the generated anchor");
 assert.deepEqual(f.revoked,["blob:fixture/2"],"only exact retired startup URL revoked");
 assert.equal(f.downloadTimers.size,1);assert.equal(f.toast(),toast);assert.deepEqual(editorState(f),before);
 f.onDownloadStage(null);f.click("downloadBtn");
 assert.deepEqual(f.clicks,[first,"blob:fixture/3"],"fresh visible deliberate retry");
 assert.equal(await f.downloads[2].text(),"hello");assert.equal(f.downloadTimers.size,2);
 f.expireDownloads();assert.deepEqual(f.revoked,["blob:fixture/2",first,"blob:fixture/3"]);
 assert.equal(f.downloadTimers.size,0);assert.deepEqual(editorState(f),before);
});

const fullTextLimitMessages={
 en:"Input exceeds 2 MiB of UTF-8. Split it into smaller parts to convert.",
 ru:"Ввод превышает 2 МиБ UTF-8. Разделите текст на меньшие части для преобразования.",
 tg:"Матни воридотӣ аз 2 МиБ UTF-8 зиёд аст. Барои табдил онро ба қисмҳои хурдтар ҷудо кунед."
};
test("direct ordinary full conversion refuses oversized ASCII input without truncation or history",()=>{
 const f=setup("en"),max=2*1024*1024;
 f.click("ruEn");const raw="a".repeat(max)+"b";f.type(raw);
 const before=editorState(f);f.click("convertBtn");
 assert.equal(f.get("source").value.length,raw.length);assert.equal(f.get("source").value,raw);
 assert.equal(f.get("result").value.length,0,"oversized ordinary conversion must not produce output");
 assert.equal(f.toast(),fullTextLimitMessages.en);assert.deepEqual(editorState(f),before);
});
test("UTF-8 byte bound refuses direct multibyte input through explicit shortcut and accepts exact boundary",()=>{
 const f=setup("ru"),max=2*1024*1024;
 f.click("ruEn");const exact="😀".repeat(max/4-1)+"a\ud800",tooLarge=exact+"b";
 assert.equal(Buffer.byteLength(exact,"utf8"),max);assert.equal(Buffer.byteLength(tooLarge,"utf8"),max+1);
 f.type(tooLarge);const before=editorState(f);let consumed=false;
 f.get("source").onkeydown({key:"Enter",ctrlKey:true,preventDefault(){consumed=true;}});
 assert.equal(consumed,true);assert.equal(f.get("result").value.length,0);assert.equal(f.toast(),fullTextLimitMessages.ru);
 assert.deepEqual(editorState(f),before);
 f.type(exact);f.click("convertBtn");
 assert.equal(f.get("source").value,exact);assert.equal(f.get("result").value,exact,"valid boundary preserves existing unpaired-surrogate string behavior");
 assert.equal(f.historyWrites(),before.writes+1);
});
test("oversized full conversion preserves valid selection correction undo and does not affect independent preview",()=>{
 const f=setup("tg"),max=2*1024*1024,body="😀".repeat(max/4),raw=body+"руддщ";
 f.click("ruEn");f.type(raw);selectRange(f,body.length,raw.length,"backward");
 f.click("previewSelectionBtn");assert.equal(f.get("reviewAfter").textContent,"hello");
 f.click("applyReviewBtn");assert.equal(f.get("source").value,body+"hello");
 assert.equal(f.get("undoReviewBtn").disabled,false);
 const before=editorState(f);
 f.click("convertBtn");assert.equal(f.get("result").value.length,0);assert.equal(f.toast(),fullTextLimitMessages.tg);
 assert.equal(f.get("undoReviewBtn").disabled,false);assert.deepEqual(editorState(f),before);
 f.click("undoReviewBtn");assert.equal(f.get("source").value,raw);
 assert.deepEqual([f.get("source").selectionStart,f.get("source").selectionEnd,f.get("source").selectionDirection],[body.length,raw.length,"backward"]);
});

test("ordinary full conversion limit is visible and associated with source and button in all locales",()=>{
 const help={en:"Full-text conversion: up to 2 MiB of UTF-8 input. Split larger text into parts.",ru:"Преобразование всего текста: до 2 МиБ UTF-8. Разделите более длинный текст на части.",tg:"Табдили тамоми матн: то 2 МиБ UTF-8. Матни калонтарро ба қисмҳо ҷудо кунед."};
 for(const [lang,notice] of Object.entries(help)){const f=setup(lang);assert.equal(f.get("ordinaryConvertHelp").textContent,notice);
  assert.match(f.markup,/<p id="ordinaryConvertHelp"[^>]*data-i18n="ordinaryConvertHelp"/);
 }
});

test("accepted input may expand beyond byte cap; Swap and explicit refused reverse retain full output as source",()=>{
 const f=setup(),max=2*1024*1024,raw="a".repeat(max);
 f.click("enRu");f.type(raw);const oldWrites=f.historyWrites();
 f.click("convertBtn");
 const expanded=f.get("result").value;
 assert.equal(expanded.length,max);assert.equal(Buffer.byteLength(expanded,"utf8"),2*max);
 assert.equal(expanded,"ф".repeat(max));assert.equal(f.get("source").value,raw);
 assert.equal(f.historyWrites(),oldWrites+1);
 f.click("swapBtn");assert.equal(f.get("source").value,expanded);assert.equal(f.get("result").value,"");
 const writes=f.historyWrites();
 f.click("convertBtn");assert.equal(f.get("source").value,expanded);
 assert.equal(f.get("result").value,"");assert.equal(f.toast(),fullTextLimitMessages.en);assert.equal(f.historyWrites(),writes);
 f.type(expanded.slice(0,5));f.click("convertBtn");assert.equal(f.get("result").value,"aaaaa");
});

for(const id of ["reviewTitle","applyReviewBtn"])test(id+" exposes the visible review direction as its description",()=>{
 const markup=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
 const tag=markup.match(new RegExp('<[^>]+id="'+id+'"[^>]*>'))?.[0]||"";
 assert.match(tag,/aria-describedby="reviewDirection"/);
});

test("preview retains exact localized direction and editor/history while exposing review context",()=>{
 const directions={
  en:["Russian → English","Tajik → English","English → Tajik"],
  ru:["Русский → Английский","Таджикский → Английский","Английский → Таджикский"],
  tg:["Русӣ → Англисӣ","Тоҷикӣ → Англисӣ","Англисӣ → Тоҷикӣ"]
 };
 const f=setup("en");
 for(const [lang,labels] of Object.entries(directions)){
  f.get("uiLang").onchange({target:{value:lang}});
  for(const [button,text,expected] of [["ruEn","руддщ",labels[0]],["auto","ғ",labels[1]],["enTg","~g",labels[2]]]){
   f.click(button);f.type(text);selectRange(f,0,text.length,"backward");
   const before=editorState(f),writes=f.historyWrites();
   let focus=0;f.get("reviewTitle").focus=()=>{focus++};
   f.click("previewSelectionBtn");
   assert.equal(f.get("reviewPanel").hidden,false);
   assert.equal(f.get("reviewDirection").textContent,expected);
   assert.equal(focus,1);assert.deepEqual(editorState(f),before);assert.equal(f.historyWrites(),writes);
   f.click("cancelReviewBtn");assert.equal(f.get("reviewPanel").hidden,true);
   assert.equal(f.get("reviewDirection").textContent,"");assert.deepEqual(editorState(f),before);
  }
 }
});

const emptyPasteMessages={
 en:"No text was available on the clipboard. Nothing was replaced.",
 ru:"В буфере обмена нет текста. Ничего не заменено.",
 tg:"Дар буфери мубодила матн нест. Ҳеҷ чиз иваз нашуд."
};
for(const [lang,message] of Object.entries(emptyPasteMessages)){
 test(lang+" empty clipboard does not erase a current source, result or history",async()=>{
  const f=setup(lang),before=editorState(f);
  const p=f.click("pasteBtn");f.pending[0].resolve("");await p;
  assert.deepEqual(editorState(f),before);assert.equal(f.toast(),message);
  // A whitespace-only clipboard is actual text, not an empty clipboard.
  const q=f.click("pasteBtn");f.pending[1].resolve(" \t ");await q;
  assert.equal(f.get("source").value," \t ");assert.equal(f.get("result").value,"");
  assert.equal(f.historyWrites(),before.writes);
 });
}
test("empty clipboard leaves last actual selection correction Undo and current preview intact",async()=>{
 const f=setup("en");f.type("руддщ цщкдв");f.click("ruEn");
 selectRange(f,0,5,"backward");f.click("previewSelectionBtn");f.click("applyReviewBtn");
 selectRange(f,6,11,"backward");f.click("previewSelectionBtn");
 const before=editorState(f),p=f.click("pasteBtn");f.pending[0].resolve("");await p;
 assert.deepEqual(editorState(f),before);assert.equal(f.toast(),emptyPasteMessages.en);
 assert.equal(f.get("reviewPanel").hidden,false);assert.equal(f.get("reviewAfter").textContent,"world");
 assert.equal(f.get("undoReviewBtn").disabled,false);
 f.click("cancelReviewBtn");f.click("undoReviewBtn");
 assert.equal(f.get("source").value,"руддщ цщкдв");
 assert.deepEqual([f.get("source").selectionStart,f.get("source").selectionEnd,f.get("source").selectionDirection],[0,5,"backward"]);
});
test("a deliberately chosen empty TXT still replaces the editor",async()=>{
 const f=setup(),writes=f.historyWrites();
 await f.choose(new File([],"empty.txt"));
 assert.equal(f.get("source").value,"");assert.equal(f.get("result").value,"");
 assert.equal(f.historyWrites(),writes);
});

test("retired empty clipboard completion neither replaces newer input nor emits empty feedback",async()=>{
 const f=setup(),p=f.click("pasteBtn");f.type("newer text");f.click("convertBtn");
 const snapshot=editorState(f),priorToast=f.toast();
 f.pending[0].resolve("");await p;
 assert.deepEqual(editorState(f),snapshot);assert.equal(f.toast(),priorToast);
});

const manualPasteGuidance={
 en:"Automatic paste failed. Focus INPUT, then press Ctrl/⌘+V or touch and hold to choose Paste.",
 ru:"Не удалось вставить автоматически. Выберите поле ВВОД: Ctrl/⌘+V или долгое нажатие → «Вставить».",
 tg:"Гузоштани худкор нашуд. Майдони МАТНИ ВОРИДОТӢ-ро интихоб кунед: Ctrl/⌘+V ё дароз пахш карда, «Гузоштан»-ро интихоб кунед."
};
for(const [lang,message] of Object.entries(manualPasteGuidance)){
 test(lang+" rejected automatic paste gives manual focused-input guidance without taking focus or retrying",async()=>{
  const f=setup(lang);let focusses=0;f.get("source").focus=()=>{focusses++};f.get("result").focus=()=>{focusses++};
  selectRange(f,0,5,"backward");
  const before=editorState(f),selection=[f.get("source").selectionStart,f.get("source").selectionEnd,f.get("source").selectionDirection];
  const p=f.click("pasteBtn");assert.equal(f.pending.length,1);
  f.pending[0].reject(new Error("synthetic private adapter error"));await p;
  assert.equal(f.toast(),message);
  assert.deepEqual(editorState(f),before);assert.deepEqual([f.get("source").selectionStart,f.get("source").selectionEnd,f.get("source").selectionDirection],selection);
  assert.equal(focusses,0);assert.equal(f.pending.length,1);
  const q=f.click("pasteBtn");assert.equal(f.pending.length,2);f.pending[1].resolve("explicit retry");await q;
  assert.equal(f.get("source").value,"explicit retry");assert.equal(f.get("result").value,"");
 });
}
test("retired rejected automatic paste stays silent and admits a later explicit paste",async()=>{
 const f=setup(),p=f.click("pasteBtn");f.type("newer editor");f.click("convertBtn");
 const before=editorState(f),prior=f.toast();f.pending[0].reject(new Error("synthetic stale"));await p;
 assert.deepEqual(editorState(f),before);assert.equal(f.toast(),prior);assert.equal(f.pending.length,1);
 const q=f.click("pasteBtn");f.pending[1].resolve("later");await q;
 assert.equal(f.get("source").value,"later");
});

test("explicit keyboard-token control is present and enabled only for English source layouts",()=>{
 const f=setup();assert.match(f.markup,/id="previewKeyboardTokenBtn"[^>]*aria-describedby="previewKeyboardTokenHelp"/);
 const b=f.get("previewKeyboardTokenBtn");assert.equal(b.disabled,true);
 for(const mode of ["enRu","enTg"]){f.click(mode);assert.equal(b.disabled,false);}
 for(const mode of ["auto","ruEn","tgEn"]){f.click(mode);assert.equal(b.disabled,true);f.click("previewKeyboardTokenBtn");assert.equal(f.get("reviewPanel").hidden,true);}
});
for(const [mode,token,converted] of [["enRu",".,rf","юбка"],["enRu","[kt,","хлеб"],["enRu","ghb;tn","прижет"],["enRu",";","ж"],["enTg","~g~i","ғӣ"]]){
 test("keyboard token preview includes explicit mapped punctuation: "+token,()=>{
  const f=setup();const original="keep "+token+"  suffix";f.type(original);f.click(mode);
  const s=f.get("source"),caret=5+token.length+1;s.setSelectionRange(caret,caret);
  const writes=f.historyWrites(),result=f.get("result").value;
  f.click("previewKeyboardTokenBtn");
  assert.equal(f.get("reviewPanel").hidden,false);assert.equal(f.get("reviewBefore").textContent,token);assert.equal(f.get("reviewAfter").textContent,converted);
  assert.equal(s.value,original);assert.equal(s.selectionStart,caret);assert.equal(f.get("result").value,result);
  f.click("applyReviewBtn");assert.equal(s.value,"keep "+converted+"  suffix");assert.equal(s.selectionStart,5);assert.equal(s.selectionEnd,5+converted.length);
  f.click("undoReviewBtn");assert.equal(s.value,original);assert.equal(s.selectionStart,caret);assert.equal(s.selectionEnd,caret);assert.equal(f.historyWrites(),writes);assert.equal(f.copies.length,0);
 });
}
test("keyboard token refuses partial, mixed, unmapped, combining and overlong spans",()=>{
 for(const [text,start,end] of [["ghb;tn",3,3],["abc🙂",5,5],["abc1",4,4],["ab/c",4,4],["g\u0301h",3,3],["~g",1,1],["foo",0,3],["g\u0301 h",1,1],["g".repeat(16385),16385,16385]]){
  const f=setup();f.type(text);f.click("enTg");f.get("source").setSelectionRange(start,end);const writes=f.historyWrites();
  f.click("previewKeyboardTokenBtn");assert.equal(f.get("reviewPanel").hidden,true,text.slice(0,20));assert.equal(f.get("source").value,text);assert.equal(f.historyWrites(),writes);
 }
});
test("token preview uses same stale-selection and IME guard and preserves prior undo after refusal",()=>{
 const f=setup();f.type(". ,rf");f.click("enRu");const s=f.get("source");s.setSelectionRange(0,1);f.click("previewSelectionBtn");f.click("applyReviewBtn");
 s.setSelectionRange(4,4);f.click("previewKeyboardTokenBtn");assert.equal(f.get("reviewPanel").hidden,true);assert.equal(f.get("undoReviewBtn").disabled,false);
 f.click("undoReviewBtn");assert.equal(s.value,". ,rf");
 f.type(".,rf");s.setSelectionRange(4,4);f.click("previewKeyboardTokenBtn");s.setSelectionRange(3,3);f.click("applyReviewBtn");assert.equal(s.value,".,rf");
 s.setSelectionRange(4,4);s.dispatchEvent(new Event("compositionstart"));f.click("previewKeyboardTokenBtn");assert.equal(f.get("reviewPanel").hidden,true);s.dispatchEvent(new Event("compositionend"));
 f.visible(false);f.click("previewKeyboardTokenBtn");assert.equal(f.get("reviewPanel").hidden,true);assert.equal(s.value,".,rf");
});


test("persistent first-use Help explains the two Tajik mappings before conversion without changing editor state",()=>{
 for(const lang of ["en","ru","tg"]){
  const f=setup(lang),before=editorState(f),writes=f.historyWrites(),toast=f.toast();
  f.click("helpBtn");
  assert.equal(f.get("workflowHelp").hidden,false,lang);
  assert.equal(f.get("helpBtn").attributes.get("aria-expanded"),"true");
  assert.equal(f.get("workflowHelpShortcut").textContent,f.get("sourceShortcut").textContent);
  for(const id of ["workflowHelpTitle","workflowHelpConvert","workflowHelpSelection","workflowHelpPhysical","workflowHelpFiles","layoutMethodNote"]){
   assert.ok(f.get(id).textContent.length>10&&f.get(id).textContent!==id,lang+" "+id);
  }
  assert.match(f.get("layoutMethodNote").textContent,/~g → ғ/);
  assert.match(f.get("layoutMethodNote").textContent,/- → ғ/);
  const html=f.markup;assert.equal((html.match(/id="openPhysicalPanel"/g)||[]).length,1);
  assert.ok(html.indexOf('id="layoutMethodNote"')<html.indexOf('id="source"'));
  assert.ok(html.indexOf('id="openPhysicalPanel"')<html.indexOf('id="source"'));
  assert.match(html,/<button[^>]*id="helpBtn"[^>]*aria-controls="workflowHelp"[^>]*aria-expanded="false"/);
  assert.match(html,/<button[^>]*id="openPhysicalPanel"[^>]*aria-describedby="layoutMethodNote"/);
  assert.equal(f.toast(),toast);assert.deepEqual(editorState(f),before);assert.equal(f.historyWrites(),writes);assert.equal(f.pending.length,0);assert.equal(f.copies.length,0);
  f.click("helpBtn");assert.equal(f.get("workflowHelp").hidden,true);assert.equal(f.get("helpBtn").attributes.get("aria-expanded"),"false");
  assert.deepEqual(editorState(f),before);
  // The documented legacy example is actual current editor behavior.
  f.click("enTg");f.type("wso-=m");f.click("convertBtn");assert.equal(f.get("result").value,"цыщ-=ь");
 }
});

for(const missing of ["segmenter","selection","intl"])test("missing selection capability gives truthful localized Help and persistent fallback: "+missing,()=>{
 const labels={
 en:["Selection preview is unavailable here","To convert only a passage, open a separate editor tab"],
 ru:["Предпросмотр выделения здесь недоступен","Чтобы преобразовать только фрагмент, откройте отдельную вкладку"],
 tg:["Пешнамоиши матни интихобшуда дар ин ҷо дастрас нест","Барои табдили танҳо як порча, ҷадвали алоҳидаи муҳаррирро кушоед"]};
  const f=setup("en",detection,false,false,missing);
  assert.equal(f.get("reviewControls").hidden,true,missing);
  assert.equal(f.get("previewSelectionBtn").onclick,undefined,missing);
  const before=[f.get("source").value,f.get("result").value,f.historyWrites()];
  for(const [lang,[start,alternative]] of Object.entries(labels)){
   f.get("uiLang").onchange({target:{value:lang}});
   f.click("helpBtn");
   assert.ok(f.get("workflowHelpSelection").textContent.includes(start),missing+":"+lang+" Help");
   assert.ok(f.get("selectionUnavailable"),missing+":"+lang+" persistent note");
   assert.equal(f.get("selectionUnavailable").hidden,false,lang);
   assert.ok(f.get("selectionUnavailable").textContent.includes(alternative),lang);
   f.click("helpBtn");
   assert.equal(f.get("selectionUnavailable").hidden,false,lang);
   assert.deepEqual([f.get("source").value,f.get("result").value,f.historyWrites()],before);
  }
  f.type("руддщ");f.click("ruEn");f.click("convertBtn");assert.equal(f.get("result").value,"hello",missing);
});
test("supported selection keeps exact existing Help and controls, without fallback duplicate",()=>{
 const f=setup();
 assert.equal(f.get("reviewControls").hidden,false);
 assert.equal(f.get("selectionUnavailable").hidden,true);
 assert.match(f.get("workflowHelpSelection").textContent,/Preview selection, then Apply or Cancel/);
 assert.match(f.markup,/<p id="selectionUnavailable"[^>]*hidden/);
});
