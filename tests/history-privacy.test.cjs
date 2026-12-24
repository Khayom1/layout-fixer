"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const detection = require("../layout_fixer_detection.js");
const app = fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
const markup = fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const key = "layout-fixer-history-v41", pref = "layout-fixer-history-mode-v1";
const seed = {input:"руддщ",output:"hello",direction:"ruEn"};
function storage(initial={}) {
    const map = new Map(Object.entries(initial)), writes=[];
    return {map,writes,deny:new Set(),
        getItem(k){return map.get(k)??null;},
        setItem(k,v){if(this.deny.has(k))throw Error("fixture denied");writes.push([k,v]);map.set(k,v);}
    };
}
function setup(store,lang="en") {
    const nodes=new Map(), events={}; let confirm=true;
    const el=()=>({value:"",textContent:"",children:[],classList:{add(){},remove(){},toggle(){}},
        setAttribute(){},focus(){},append(...items){this.children.push(...items);},replaceChildren(){this.children=[];}});
    const get=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);};
    vm.runInNewContext(app,{document:{getElementById:get,documentElement:el(),createElement:el,querySelectorAll:()=>[]},
        window:{LayoutFixerDetection:detection,confirm:()=>confirm,addEventListener:(name,fn)=>events[name]=fn},
        localStorage:store,setTimeout:()=>0,clearTimeout(){}});
    get("uiLang").onchange({target:{value:lang}});
    return {get,choose:value=>get("historyMode").onchange({target:{value}}),mode:()=>get("historyMode").value,
        convert(value){get("source").value=value;get("source").oninput();get("convertBtn").onclick();},
        rows:()=>get("history").children.filter(x=>x.children.length===3).map(x=>x.children[0].textContent),
        notice:()=>get("historyPrivacyNotice").textContent,clear:()=>get("clearHistoryBtn").onclick(),
        cancel:()=>{confirm=false;},event:key=>events.storage({key}),toast:()=>get("toast").textContent};
}
test("fresh installs default to tab-only and never persist source or result",()=>{
    const s=storage(),a=setup(s);
    assert.equal(a.mode(),"session");
    a.convert("руддщ");
    assert.equal(a.get("result").value,"hello");
    assert.deepEqual(a.rows(),["руддщ"]);
    assert.equal(s.writes.length,0);
    assert.deepEqual(setup(s).rows(),[]);
});
test("existing saved rows retain their legacy default; switching to tab-only never deletes them",()=>{
    const s=storage({[key]:JSON.stringify([seed])}),a=setup(s);
    assert.equal(a.mode(),"persistent");
    a.choose("session");a.convert("цщкдв");
    assert.deepEqual(a.rows(),["цщкдв",seed.input]);
    assert.deepEqual(JSON.parse(s.map.get(key)),[seed]);
    const b=setup(s);assert.equal(b.mode(),"session");assert.deepEqual(b.rows(),[seed.input]);
});
test("opting in persists future entries only; tab-only text is never backfilled",()=>{
    const s=storage(),a=setup(s);
    a.convert("руддщ");a.choose("persistent");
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
    assert.equal(b.mode(),"session");assert.equal(s.map.get(key),undefined);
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
test("empty fresh history clear remains tab-only after reopening",()=>{
    const s=storage(),a=setup(s);a.convert("руддщ");a.clear();
    assert.deepEqual(a.rows(),[]);assert.equal(setup(s).mode(),"session");
});
test("localized controls and three mode labels are present, notices reflect selection",()=>{
    assert.match(markup,/<label for="historyMode"/);assert.match(markup,/aria-describedby="historyPrivacyNotice"/);
    for(const lang of ["ru","tg"]){
        const a=setup(storage(),lang);a.choose("off");
        assert.ok(a.notice().length>15);assert.doesNotMatch(a.notice(),/New conversions/);
    }
});
test("clear all rejects conflicting saved snapshots, retaining other tab's addition",()=>{
    const s=storage({[key]:JSON.stringify([seed])}),a=setup(s),b=setup(s);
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
