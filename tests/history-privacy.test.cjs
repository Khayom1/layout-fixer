"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const detection = require("../layout_fixer_detection.497971c867ee0c37.js");
const app = fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
const markup = fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const key = "layout-fixer-history-v41", pref = "layout-fixer-history-mode-v1";
const seed = {input:"руддщ",output:"hello",direction:"ruEn"};
function storage(initial={}) {
    const map = new Map(Object.entries(initial)), writes=[];
    return {map,writes,deny:new Set(),denyRead:new Set(),onRead:null,
        getItem(k){if(this.denyRead.has(k))throw Error("fixture denied read");if(this.onRead)this.onRead(k);return map.get(k)??null;},
        setItem(k,v){if(this.deny.has(k))throw Error("fixture denied");writes.push([k,v]);map.set(k,v);}
    };
}
function setup(store,lang="en") {
    const nodes=new Map(), events={}, documentEvents=new Map(), dialogs=[]; let confirm=true, confirmHook=null, focused=null;const pending=[];
    const el=()=>Object.assign(new EventTarget(), {value:"",textContent:"",children:[],classList:{add(){},remove(){},toggle(){}},
        setAttribute(){},focus(){focused=this;},append(...items){this.children.push(...items);},replaceChildren(){this.children=[];}});
    const get=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);};
    const doc={hidden:false,getElementById:get,documentElement:el(),createElement:el,querySelectorAll:()=>[],addEventListener(name,fn){const list=documentEvents.get(name)||[];list.push(fn);documentEvents.set(name,list);}};
    vm.runInNewContext(app,{document:doc,
        window:{LayoutFixerDetection:detection,confirm:message=>{dialogs.push(message);if(confirmHook)confirmHook();return confirm;},addEventListener:(name,fn)=>events[name]=fn},
        navigator:{clipboard:{readText(){return new Promise(resolve=>pending.push(resolve));}}},
        localStorage:store,setTimeout:()=>0,clearTimeout(){}});
    get("uiLang").onchange({target:{value:lang}});
    return {get,pending,visibility:hidden=>{doc.hidden=hidden;for(const fn of documentEvents.get("visibilitychange")||[])fn();},page:name=>events[name]?.({persisted:true}),choose:value=>get("historyMode").onchange({target:{value}}),mode:()=>get("historyMode").value,
        convert(value){get("source").value=value;get("source").oninput();get("convertBtn").onclick();},
        rows:()=>get("history").children.filter(x=>x.children.length===3).map(x=>x.children[0].textContent),
        notice:()=>get("historyPrivacyNotice").textContent,clear:()=>get("clearHistoryBtn").onclick(),
        cancel:()=>{confirm=false;},accept:()=>{confirm=true;},onConfirm:fn=>{confirmHook=fn;},dialogs,focus:()=>focused,event:(key,newValue,storageArea)=>events.storage({key,newValue,storageArea}),toast:()=>get("toast").textContent};
}
test("fresh installs default to Off and never record source or result",()=>{
    const s=storage(),a=setup(s);
    assert.equal(a.mode(),"off");
    a.convert("руддщ");
    assert.equal(a.get("result").value,"hello");
    assert.deepEqual(a.rows(),[]);
    assert.equal(s.writes.length,0);
    assert.deepEqual(setup(s).rows(),[]);
});
test("existing saved rows remain available in session mode without silent persistence",()=>{
    const s=storage({[key]:JSON.stringify([seed])}),a=setup(s);
    assert.equal(a.mode(),"session");assert.match(a.notice(),/Earlier saved history/);
    a.convert("цщкдв");assert.equal(s.writes.length,0);a.choose("session");
    assert.deepEqual(a.rows(),["цщкдв",seed.input]);
    assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
    const b=setup(s);assert.equal(b.mode(),"session");assert.deepEqual(b.rows(),[seed.input]);
});
test("opting in persists future entries only; tab-only text is never backfilled",()=>{
    const s=storage(),a=setup(s);
    a.choose("session");a.convert("руддщ");a.choose("persistent");
    assert.equal(s.map.get(key),undefined);
    a.convert("цщкдв");
    assert.deepEqual(JSON.parse(s.map.get(key)).map(x=>x.input),["цщкдв"]);
    assert.deepEqual(a.rows(),["цщкдв","руддщ"]);
    assert.deepEqual(setup(s).rows(),["цщкдв"]);
});
test("off hides retained history and discards new conversions without affecting editor",()=>{
    const s=storage({[key]:JSON.stringify([seed])}),a=setup(s);
    a.choose("off");a.convert("цщкдв");
    assert.equal(a.get("result").value,"world");
    assert.deepEqual(a.rows(),[]);
    assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
    assert.equal(setup(s).mode(),"off");
    assert.deepEqual(setup(s).rows(),[]);
    a.choose("session");assert.deepEqual(a.rows(),[seed.input]);
});
test("a failed privacy preference write fails closed in this tab and warns of reload",()=>{
    const s=storage({[key]:JSON.stringify([seed])}),a=setup(s);
    s.deny.add(pref);a.choose("off");
    assert.equal(a.mode(),"off");assert.match(a.notice(),/could not be saved/);
    a.convert("цщкдв");assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
    a.choose("persistent");assert.equal(a.mode(),"session");
    a.convert("руддщ");assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
});
test("another tab cannot continue writing when privacy switches off, even before storage event",()=>{
    const s=storage({[key]:JSON.stringify([seed])}),a=setup(s),b=setup(s);
    a.choose("off");b.convert("цщкдв");
    assert.equal(b.mode(),"off");assert.deepEqual(b.rows(),[]);
    assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
    assert.match(b.notice(),/another tab/);
});
test("another tab turning persistent on does not backfill or enable local saving silently",()=>{
    const s=storage(),a=setup(s),b=setup(s);
    a.choose("persistent");b.event(pref);b.convert("руддщ");
    assert.equal(b.mode(),"off");assert.equal(s.map.get(key),undefined);
    b.choose("persistent");b.convert("цщкдв");
    assert.deepEqual(JSON.parse(s.map.get(key)).map(x=>x.input),["цщкдв"]);
});
test("clear all requires confirmation, keeps current editor and honors denied write",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"off"}),a=setup(s);
    a.convert("цщкдв");s.deny.add(key);a.clear();
    assert.match(a.toast(),/Could not clear/);assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
    s.deny.delete(key);a.clear();assert.deepEqual(JSON.parse(s.map.get(key)),[]);
    assert.equal(a.mode(),"off");assert.equal(a.get("source").value,"цщкдв");assert.equal(a.get("result").value,"world");
    assert.equal(a.toast(),"History cleared.");assert.equal(setup(s).mode(),"off");
    const t=storage({[key]:JSON.stringify([seed])}),b=setup(t);b.cancel();b.clear();
    assert.deepEqual(JSON.parse(t.map.get(key)),[seed]);
});
test("empty fresh history clear remains Off after reopening",()=>{
    const s=storage(),a=setup(s);a.convert("руддщ");a.clear();
    assert.deepEqual(a.rows(),[]);assert.equal(setup(s).mode(),"off");
});
test("localized controls and three mode labels are present, notices reflect selection",()=>{
    assert.match(markup,/<label for="historyMode"/);assert.match(markup,/aria-describedby="historyPrivacyNotice"/);
    for(const lang of ["ru","tg"]){
        const a=setup(storage(),lang);a.choose("off");
        assert.ok(a.notice().length>15);assert.doesNotMatch(a.notice(),/New conversions/);
    }
});
test("clear all rejects conflicting saved snapshots, retaining other tab's addition",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"}),a=setup(s),b=setup(s);
    a.convert("цщкдв");const current=s.map.get(key);
    b.clear();assert.equal(s.map.get(key),current);assert.match(b.toast(),/another tab/);
});
test("switching from a full session list to persistent does not erase older saved entries",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
    for(let i=0;i<20;i++)a.convert("цщкдв "+i);
    assert.equal(a.rows().length,20);
    a.choose("persistent");a.convert("сфе");
    assert.deepEqual(JSON.parse(s.map.get(key)).map(x=>x.input),["сфе",seed.input]);
});


test("denied preference read hides retained history and prevents raw writes",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"});s.denyRead.add(pref);
    const a=setup(s);assert.equal(a.mode(),"off");assert.deepEqual(a.rows(),[]);
    a.convert("цщкдв");assert.equal(a.get("result").value,"world");assert.equal(s.writes.length,0);
    s.denyRead.delete(pref);a.convert("руддщ");assert.deepEqual(a.rows(),[]);assert.equal(s.writes.length,0);
});
test("old rendered Open and Delete cannot operate after preference read is denied",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"}),a=setup(s);
    const row=a.get("history").children[0];a.convert("цщкдв");
    s.denyRead.add(pref);const writes=s.writes.length;row.children[1].onclick();row.children[2].onclick();
    assert.equal(a.get("source").value,"цщкдв");assert.equal(a.mode(),"off");assert.deepEqual(a.rows(),[]);
    assert.equal(s.writes.length,writes);
});
test("observed Off event cannot be ignored after preference bytes return to persistent",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"}),a=setup(s);
    a.event(pref,"off",s);a.convert("цщкдв");
    assert.equal(a.mode(),"off");assert.deepEqual(a.rows(),[]);assert.equal(s.writes.length,0);
});
test("unrelated storage area cannot change the current privacy setting",()=>{
    const s=storage({[pref]:"persistent"}),a=setup(s);
    a.event(pref,"off",{});a.convert("цщкдв");
    assert.equal(a.mode(),"persistent");assert.deepEqual(JSON.parse(s.map.get(key)).map(x=>x.input),["цщкдв"]);
});
test("preference switched Off while checking saved bytes cannot publish an entry",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"}),a=setup(s);
    s.onRead=k=>{if(k===key)s.map.set(pref,"off");};
    a.convert("цщкдв");assert.equal(a.mode(),"off");assert.equal(s.writes.length,0);
    assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);assert.deepEqual(a.rows(),[]);
});
test("retired saved row Open cannot load text deleted in another tab",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"}),a=setup(s);
    const row=a.get("history").children[0];s.map.set(key,"[]");
    row.children[1].onclick();assert.equal(a.get("source").value,"");assert.deepEqual(a.rows(),[]);
});

test("observed saved-history deletion ABA hides old rows without overwriting restored bytes",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"}),a=setup(s);
    const row=a.get("history").children[0];a.event(key,"[]",s);
    assert.deepEqual(a.rows(),[]);row.children[1].onclick();assert.equal(a.get("source").value,"");
    a.convert("цщкдв");assert.deepEqual(s.writes,[]);assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
});

test("preference denial between persisted delete checks hides the rendered row immediately",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"}),a=setup(s);
    let reads=0;
    s.onRead=k=>{if(k===key&&++reads===2)s.denyRead.add(pref);};
    a.get("history").children[0].children[2].onclick();
    assert.equal(a.mode(),"off");assert.deepEqual(a.rows(),[]);assert.deepEqual(s.writes,[]);
    assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
});
test("invalid explicit preference is Off, not legacy opt-in",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"corrupt"}),a=setup(s);
    assert.equal(a.mode(),"off");assert.deepEqual(a.rows(),[]);a.convert("цщкдв");
    assert.deepEqual(s.writes,[]);assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
});

test("opening a different history entry never replaces live draft without confirmation",()=>{
 const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
 a.get("source").value="new draft";a.get("source").oninput();
 a.cancel();a.get("history").children[0].children[1].onclick();
 assert.equal(a.dialogs.length,1);assert.equal(a.get("source").value,"new draft");
 assert.equal(a.get("result").value,"");assert.equal(s.writes.length,0);
 a.accept();a.get("history").children[0].children[1].onclick();
 assert.equal(a.get("source").value,seed.input);assert.equal(a.get("result").value,seed.output);
 assert.equal(a.focus(),a.get("source"));assert.equal(s.writes.length,0);
});
test("a stale editor revision during confirmation preserves the newer draft",()=>{
 const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
 a.get("source").value="old draft";a.get("source").oninput();
 a.onConfirm(()=>{a.get("source").value="newer draft";a.get("source").oninput();});
 a.get("history").children[0].children[1].onclick();
 assert.equal(a.dialogs.length,1);assert.equal(a.get("source").value,"newer draft");assert.equal(s.writes.length,0);
});
test("history deletion or Off while confirmation is open never restores old text",()=>{
 for(const changed of [key,pref]){
  const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
  a.get("source").value="current";a.get("source").oninput();
  a.onConfirm(()=>{s.map.set(changed,changed===key?"[]":"off");a.event(changed,s.map.get(changed),s);});
  a.get("history").children[0].children[1].onclick();
  assert.equal(a.dialogs.length,1);assert.equal(a.get("source").value,"current");assert.equal(s.writes.length,0);
 }
});
test("history Open is blocked during IME composition",()=>{
 const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
 a.get("source").value="composing";a.get("source").dispatchEvent(new Event("compositionstart"));
 a.get("history").children[0].children[1].onclick();
 assert.equal(a.dialogs.length,0);assert.equal(a.get("source").value,"composing");
});
test("empty editor opens directly and does not write history",()=>{
 const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
 a.get("history").children[0].children[1].onclick();
 assert.equal(a.dialogs.length,0);assert.equal(a.get("source").value,seed.input);assert.equal(a.get("result").value,seed.output);assert.equal(a.focus(),a.get("source"));assert.equal(s.writes.length,0);
});
test("nested Open cannot consume a second confirmation, and localization is explicit",()=>{
 for(const lang of ["en","ru","tg"]){
  const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s,lang);
  a.get("source").value="different";a.get("source").oninput();
  let called=0;const button=a.get("history").children[0].children[1];
  a.onConfirm(()=>{if(++called===1)button.onclick();});button.onclick();
  assert.equal(a.dialogs.length,1);assert.equal(a.get("source").value,seed.input);
  const re={en:/Replace the current input and result/,ru:/Заменить текущий ввод и результат/,tg:/Матн ва натиҷаи ҷориро иваз/}[lang];
  assert.match(a.dialogs[0],re);
 }
});

test("a failed confirmation and mode ABA cannot discard current text",()=>{
 for(const fail of ["throw","mode"]){
  const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
  a.get("source").value="current";a.get("source").oninput();
  a.onConfirm(()=>{if(fail==="throw")throw Error("dialog unavailable");a.get("ruEn").onclick();a.get("auto").onclick();});
  a.get("history").children[0].children[1].onclick();
  assert.equal(a.dialogs.length,1);assert.equal(a.get("source").value,"current");assert.equal(s.writes.length,0);
 }
});


test("newer pending paste during history Open confirmation supersedes old recovery",async()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
    a.get("source").value="new draft";a.get("source").oninput();
    let paste;a.onConfirm(()=>{paste=a.get("pasteBtn").onclick();});
    a.get("history").children[0].children[1].onclick();
    assert.equal(a.get("source").value,"new draft");
    a.pending[0]("new pasted text");await paste;
    assert.equal(a.get("source").value,"new pasted text");
    assert.equal(a.get("result").value,"");
    assert.equal(s.writes.length,0);
});
test("history Open admitted before a page transition cannot restore stale text",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
    a.get("source").value="new draft";a.get("source").oninput();
    a.onConfirm(()=>{a.page("pagehide");a.page("pageshow");});
    a.get("history").children[0].children[1].onclick();
    assert.equal(a.get("source").value,"new draft");
    assert.equal(a.get("result").value,"");
});

test("nested Clear cannot erase saved history when the original confirmation is cancelled",()=>{
 const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
 let prompts=0;a.onConfirm(()=>{if(++prompts===1){a.clear();a.cancel();}});
 a.clear();assert.equal(a.dialogs.length,1);assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
 assert.equal(s.writes.filter(([k])=>k===key).length,0);
 a.onConfirm(null);a.accept();a.clear();assert.deepEqual(JSON.parse(s.map.get(key)),[]);
});
test("Clear confirmation cancels on page restoration or observed privacy choice ABA",()=>{
 for(const outcome of ["page","mode"]){
  const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
  a.onConfirm(()=>{if(outcome==="page"){a.page("pagehide");a.page("pageshow");}
    else{a.choose("off");a.choose("session");}});
  a.clear();assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
  assert.equal(s.writes.filter(([k])=>k===key).length,0);
 }
});
test("hidden page Clear and a throwing confirmation cannot delete or lock future deliberate Clear",()=>{
 const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
 a.page("pagehide");a.clear();assert.equal(a.dialogs.length,0);a.page("pageshow");
 a.onConfirm(()=>{throw Error("unavailable");});assert.doesNotThrow(()=>a.clear());
 assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
 a.onConfirm(null);a.clear();assert.deepEqual(JSON.parse(s.map.get(key)),[]);
});
test("new conversion during Clear is preserved, including editor and saved row",()=>{
 const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"}),a=setup(s);
 a.onConfirm(()=>a.convert("цщкдв"));a.clear();
 assert.deepEqual(JSON.parse(s.map.get(key)).map(x=>x.input),["цщкдв",seed.input]);
 assert.equal(a.get("source").value,"цщкдв");assert.equal(a.get("result").value,"world");
});
test("prepublication storage read cannot bypass clear confirmation after observed preference ABA",()=>{
 const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
 a.onConfirm(()=>{s.onRead=k=>{if(k===key){s.onRead=null;a.choose("off");a.choose("session");}};});
 a.clear();assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
 assert.equal(s.writes.filter(([k])=>k===key).length,0);
});


test("hidden history controls cannot open, remove, clear or change privacy",()=>{
    for(const mode of ["session","persistent"]){
        const s=storage({[key]:JSON.stringify([seed]),[pref]:mode}),a=setup(s);
        a.get("source").value="unsaved synthetic";a.get("source").oninput();
        const row=a.get("history").children[0],before=s.map.get(key),writes=s.writes.length;
        a.visibility(true);
        row.children[1].onclick();row.children[2].onclick();a.clear();a.choose("persistent");
        assert.equal(a.get("source").value,"unsaved synthetic");assert.equal(a.get("result").value,"");
        assert.deepEqual(a.rows(),[seed.input]);assert.equal(a.mode(),mode);
        assert.equal(s.map.get(key),before);assert.equal(s.map.get(pref),mode);
        assert.equal(s.writes.length,writes);assert.equal(a.dialogs.length,0);
        a.visibility(false);row.children[1].onclick();
        assert.equal(a.get("source").value,seed.input);assert.equal(a.get("result").value,seed.output);
        assert.equal(a.dialogs.length,1);assert.equal(s.writes.length,writes);
    }
});
test("history Open and Clear confirmation cannot cross hidden-visible ABA",()=>{
    const s=storage({[key]:JSON.stringify([seed]),[pref]:"persistent"}),a=setup(s);
    a.get("source").value="unsaved synthetic";a.get("source").oninput();
    const before=s.map.get(key),row=a.get("history").children[0];
    a.onConfirm(()=>{a.visibility(true);a.visibility(false);});
    row.children[1].onclick();
    assert.equal(a.get("source").value,"unsaved synthetic");assert.equal(a.get("result").value,"");
    a.clear();assert.equal(s.map.get(key),before);assert.equal(s.writes.length,0);
    assert.deepEqual(a.rows(),[seed.input]);assert.equal(a.dialogs.length,2);
    a.onConfirm(null);row.children[1].onclick();assert.equal(a.get("source").value,seed.input);
    a.clear();assert.deepEqual(JSON.parse(s.map.get(key)),[]);assert.equal(s.writes.length,1);
});
test("history Delete and privacy choice cannot cross visibility change during storage observation",()=>{
    for(const action of ["delete","mode"]){
        const s=storage({[key]:JSON.stringify([seed]),[pref]:"session"}),a=setup(s);
        const before=s.map.get(key),row=a.get("history").children[0];
        s.onRead=()=>{s.onRead=null;a.visibility(true);a.visibility(false);};
        if(action==="delete")row.children[2].onclick();else a.choose("persistent");
        assert.equal(s.map.get(key),before);assert.equal(s.map.get(pref),"session");assert.equal(s.writes.length,0);
        assert.deepEqual(a.rows(),[seed.input]);assert.equal(a.mode(),"session");
        if(action==="delete"){row.children[2].onclick();assert.deepEqual(a.rows(),[]);}
        else{a.choose("persistent");assert.equal(a.mode(),"persistent");}
        assert.equal(s.writes.length,1);
    }
});

const historyDurabilityNotice={
 en:{
  selected:"Device history is selected. New entries are saved when browser storage accepts them. Tab-only entries stay in memory.",
  unconfirmed:"The latest conversion is in this tab. Saving it on this device could not be confirmed.",
  unavailable:"Saved history is unavailable. New entries stay in this tab only."
 },
 ru:{
  selected:"Выбрано сохранение на устройстве. Новые записи сохраняются, если хранилище браузера их принимает. Записи только вкладки остаются в памяти.",
  unconfirmed:"Последнее преобразование находится в этой вкладке. Не удалось подтвердить его сохранение на устройстве.",
  unavailable:"Сохранённая история недоступна. Новые записи останутся только в этой вкладке."
 },
 tg:{
  selected:"Нигоҳдории таърих дар дастгоҳ интихоб шудааст. Сабтҳои нав ҳангоми қабули онҳо аз тарафи ҳофизаи браузер захира мешаванд. Сабтҳои танҳо ҷадвал дар хотира мемонанд.",
  unconfirmed:"Табдили охирин дар ҳамин ҷадвал аст. Захира шудани он дар дастгоҳ тасдиқ нашуд.",
  unavailable:"Таърихи захирашуда дастрас нест. Сабтҳои нав танҳо дар ҳамин ҷадвал мемонанд."
 }
};
for(const [lang,msg] of Object.entries(historyDurabilityNotice)){
 test(lang+" device history notice truthfully reports rejected actual write and later confirmed save",()=>{
  const s=storage({[pref]:"persistent"}),a=setup(s,lang);
  assert.equal(a.notice(),msg.selected);
  s.deny.add(key);a.convert("руддщ");
  assert.equal(a.mode(),"persistent");assert.equal(a.notice(),msg.unconfirmed);
  assert.deepEqual(a.rows(),["руддщ"]);assert.equal(s.map.get(key),undefined);assert.equal(s.writes.filter(([k])=>k===key).length,0);
  assert.equal(a.get("result").value,"hello");
  s.deny.delete(key);a.convert("цщкдв");
  assert.equal(a.notice(),msg.selected);assert.deepEqual(a.rows(),["цщкдв","руддщ"]);
  assert.deepEqual(JSON.parse(s.map.get(key)).map(r=>r.input),["цщкдв"]);assert.equal(s.writes.filter(([k])=>k===key).length,1);
  assert.deepEqual(setup(s,lang).rows(),["цщкдв"]);
 });
 test(lang+" device history notice reports unavailable when saved history read is denied",()=>{
  const raw=JSON.stringify([seed]),s=storage({[pref]:"persistent",[key]:raw});s.denyRead.add(key);
  const a=setup(s,lang);assert.equal(a.mode(),"persistent");assert.equal(a.notice(),msg.unavailable);
  a.convert("цщкдв");assert.equal(a.notice(),msg.unavailable);assert.deepEqual(a.rows(),["цщкдв"]);
  assert.equal(s.map.get(key),raw);assert.equal(s.writes.filter(([k])=>k===key).length,0);
 });
}
test("observed saved data change cannot advertise persistence; Off never claims tab retention",()=>{
 const raw=JSON.stringify([seed]),s=storage({[pref]:"persistent",[key]:raw}),a=setup(s);
 const external=JSON.stringify([{input:"цщкдв",output:"world",direction:"ruEn"}]);
 s.map.set(key,external);a.event(key,external,s);
 assert.equal(a.notice(),historyDurabilityNotice.en.unavailable);
 a.convert("руддщ");assert.equal(a.notice(),historyDurabilityNotice.en.unavailable);
 assert.equal(s.map.get(key),external);assert.equal(s.writes.filter(([k])=>k===key).length,0);
 a.choose("off");a.convert("цщкдв");assert.deepEqual(a.rows(),[]);
 assert.match(a.notice(),/New conversions are not recorded/);assert.equal(s.map.get(key),external);
});
test("deleting the unsaved latest row retires its retention notice without another storage write",()=>{
 const s=storage({[pref]:"persistent"}),a=setup(s);
 s.deny.add(key);a.convert("руддщ");
 assert.equal(a.notice(),historyDurabilityNotice.en.unconfirmed);
 a.get("history").children[0].children[2].onclick();
 assert.deepEqual(a.rows(),[]);assert.equal(a.notice(),historyDurabilityNotice.en.selected);
 assert.equal(s.writes.filter(([k])=>k===key).length,0);assert.equal(a.get("result").value,"hello");
});
