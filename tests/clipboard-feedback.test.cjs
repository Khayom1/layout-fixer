"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const detection = require("../layout_fixer_detection.497971c867ee0c37.js");

const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const labels = [
    ["en", "Result copied", "Could not copy automatically. Copy the result manually."],
    ["ru", "Результат скопирован", "Не удалось скопировать автоматически. Скопируйте результат вручную."],
    ["tg", "Натиҷа нусхабардорӣ шуд", "Худкор нусхабардорӣ нашуд. Натиҷаро дастӣ нусхабардорӣ кунед."],
];

function editor(language, mode, writer) {
    const nodes = new Map();
    const writes = [];
    let fallback = 0, selections = 0;
    const events=new Map(),doc={activeElement:null,addEventListener(n,fn){events.set(n,fn)}};
    const element = () => Object.assign(new EventTarget(), {
        value: "", textContent: "", selectionStart:1,selectionEnd:3,selectionDirection:"backward",scrollTop:4,scrollLeft:5,
        classList: { add() {}, remove() {}, toggle() {} },
        setAttribute() {}, append() {}, replaceChildren() {},
        focus() {doc.activeElement=this;events.get("focusin")?.();},
        select() { selections++;this.focus();this.selectionStart=0;this.selectionEnd=this.value.length;this.selectionDirection="none"; },
        setSelectionRange(start,end,direction){this.selectionStart=start;this.selectionEnd=end;this.selectionDirection=direction;},
    });
    const get = id => {
        if (!nodes.has(id)) nodes.set(id, element());
        return nodes.get(id);
    };
    const navigator = mode === "missing" ? {} : { clipboard: { async writeText(value) {
        if(writer)return writer(value);
        if (mode !== "direct") throw new Error("fixture denies clipboard");
        writes.push(value);
    } } };
    Object.assign(doc,{
            getElementById: get, documentElement: element(), querySelectorAll: () => [],
            createElement: element,
            execCommand(command) {
                assert.equal(command, "copy");
                fallback++;
                if (mode === "throw") throw new Error("fixture fallback failure");
                return mode === "legacy" || mode === "missing";
            },
    });
    vm.runInNewContext(app,{document:doc,
        navigator, window: { LayoutFixerDetection: detection,addEventListener(n,fn){events.set(n,fn)} },
        setTimeout: () => 0, clearTimeout() {},
        localStorage: { getItem: () => null, setItem() {} },
    });
    get("uiLang").onchange({ target: { value: language } });
    get("source").value = "руддщ";
    get("convertBtn").onclick();
    assert.equal(get("result").value, "hello");
    return {
        get, writes, doc, events,
        counts: () => [fallback, selections],
        copy: () => {get("copyBtn").focus();return get("copyBtn").onclick();},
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
            assert.equal(fixture.doc.activeElement,fixture.get("copyBtn"));
            assert.deepEqual([fixture.get("result").selectionStart,fixture.get("result").selectionEnd,fixture.get("result").selectionDirection],[1,3,"backward"]);
        });
    }
}

test("editor one-flight and shared owner cannot overlap, no queue or stale success",async()=>{
 let resolve,writes=[];const f=editor("en","direct",value=>{writes.push(value);return new Promise(r=>resolve=r);});
 const gate=f.doc[Symbol.for("layout-fixer.clipboard-flight-v1")];
 const owner=gate.claim();await f.copy();assert.deepEqual(writes,[]);assert.match(f.get("toast").textContent,/pending/);
 gate.release(owner);const p=f.copy();await f.copy();assert.deepEqual(writes,["hello"]);assert.equal(gate.claim(),null);
 f.get("source").value="новый";f.get("source").oninput();resolve();await p;
 assert.notEqual(f.get("toast").textContent,"Result copied");const next=gate.claim();assert.ok(next);gate.release(next);
});
test("late denial and focus ABA must not invoke fallback or take focus",async()=>{
 for(const aba of [false,true]){
  let reject;const f=editor("en","direct",()=>new Promise((_,r)=>reject=r));
  const p=f.copy();f.get("source").focus();if(aba)f.get("copyBtn").focus();reject(new Error("denied"));await p;
  assert.deepEqual(f.counts(),[0,0]);assert.equal(f.doc.activeElement,f.get(aba?"copyBtn":"source"));assert.match(f.get("toast").textContent,/Could not copy/);
 }
});
test("pagehide invalidates pending result but does not release OS write until it settles",async()=>{
 let reject;const f=editor("en","direct",()=>new Promise((_,r)=>reject=r));
 const p=f.copy();f.events.get("pagehide")();const gate=f.doc[Symbol.for("layout-fixer.clipboard-flight-v1")];
 assert.equal(gate.claim(),null);reject(new Error("denied"));await p;assert.deepEqual(f.counts(),[0,0]);const owner=gate.claim();assert.ok(owner);gate.release(owner);
});

test("two direct clicks during one pending write do not start a second write",async()=>{
 const pending=[],writes=[],f=editor("en","direct",value=>{writes.push(value);return new Promise(resolve=>pending.push(resolve));});
 const first=f.copy(),second=f.copy();
 const count=writes.length;for(const resolve of pending)resolve();await Promise.all([first,second]);
 assert.equal(count,1);
});

test("hidden editor cannot initiate a new clipboard write",async()=>{
 const writes=[],f=editor("en","direct",value=>{writes.push(value);return Promise.resolve();});
 f.doc.hidden=true;f.events.get("visibilitychange")?.();
 await f.copy();
 assert.deepEqual(writes,[]);assert.deepEqual(f.counts(),[0,0]);
 f.doc.hidden=false;f.events.get("visibilitychange")?.();await f.copy();
 assert.deepEqual(writes,["hello"]);
});
test("observed hiding revokes late copy feedback and fallback even across visibility ABA",async()=>{
 for(const mode of ["deny","resolve"])for(const visibleReturn of [false,true]) {
  let settle,writes=[];
  const f=editor("en","legacy",value=>{writes.push(value);return new Promise((resolve,reject)=>settle=mode==="deny"?()=>reject(Error("synthetic denial")):resolve);});
  const gate=f.doc[Symbol.for("layout-fixer.clipboard-flight-v1")];
  f.get("toast").textContent="unchanged notification";
  const pending=f.copy();f.doc.hidden=true;f.events.get("visibilitychange")?.();
  if(visibleReturn){f.doc.hidden=false;f.events.get("visibilitychange")?.();}
  assert.equal(gate.claim(),null);
  settle();await pending;
  assert.equal(f.get("toast").textContent,"unchanged notification");
  assert.deepEqual(f.counts(),[0,0]);
  assert.deepEqual(writes,["hello"]);assert.equal(f.doc.activeElement,f.get("copyBtn"));
  assert.deepEqual([f.get("result").selectionStart,f.get("result").selectionEnd],[1,3]);
  const next=gate.claim();assert.ok(next);gate.release(next);
 }
});
