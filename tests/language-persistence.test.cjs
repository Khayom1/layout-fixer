"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),test=require("node:test"),vm=require("node:vm");
const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8"),detection=require("../layout_fixer_detection.js");
const key="layout-fixer-interface-language-v1", historyKey="layout-fixer-history-v41", historyModeKey="layout-fixer-history-mode-v1", themeKey="layout-fixer-theme";
function storage(initial={}){
 const map=new Map(Object.entries(initial)),writes=[],reads=[];
 return {map,writes,reads,denyRead:new Set(),denyWrite:new Set(),
 getItem(k){reads.push(k);if(this.denyRead.has(k))throw Error("read denied");return map.get(k)??null;},
 setItem(k,v){if(this.denyWrite.has(k))throw Error("write denied");writes.push([k,v]);map.set(k,v);}};
}
function launch(store){
 const nodes=new Map(),sets=new Set(),events={};
 const el=()=>Object.assign(new EventTarget(), {value:"",textContent:"",children:[],attributes:new Map(),classList:{add(v){sets.add(v);},remove(){},toggle(){return false;}},
 setAttribute(k,v){this.attributes.set(k,v);},focus(){},append(...items){this.children.push(...items);},replaceChildren(){this.children=[];}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);};
 const root=el();root.lang="en";
 const labels=[Object.assign(get("convertBtn"),{dataset:{i18n:"convert"}})];
 vm.runInNewContext(app,{document:{getElementById:get,documentElement:root,createElement:el,querySelectorAll:()=>labels},
 window:{LayoutFixerDetection:detection,addEventListener:(k,fn)=>events[k]=fn},localStorage:store,setTimeout:()=>0,clearTimeout(){}});
 return {root,get,sets,events,choose(v){const select=get("uiLang");select.value=v;select.onchange({target:select});},
 type(v){get("source").value=v;get("source").oninput();},convert(){get("convertBtn").onclick();}};
}
const labels={en:"Interface language",ru:"Язык интерфейса",tg:"Забони интерфейс"};
function assertLocale(a,l){assert.equal(a.root.lang,l);assert.equal(a.get("uiLang").value,l);assert.equal(a.get("uiLang").attributes.get("aria-label"),labels[l]);}
test("no browser locale inference or startup write; defaults remain English, AUTO and Off",()=>{
 const s=storage(),a=launch(s);assertLocale(a,"en");assert.equal(a.get("auto").attributes.get("aria-pressed"),"true");assert.equal(a.get("historyMode").value,"off");assert.deepEqual(s.writes,[]);
});
test("explicit Tajik, Russian and English persist across fresh launches with localized accessible label",()=>{
 const s=storage();
 for(const l of ["tg","ru","en"]){const a=launch(s);a.choose(l);assertLocale(a,l);assert.equal(s.map.get(key),l);const b=launch(s);assertLocale(b,l);assert.equal(b.get("auto").attributes.get("aria-pressed"),"true");assert.equal(b.get("historyMode").value,"off");}
 assert.deepEqual(s.writes,[[key,"tg"],[key,"ru"],[key,"en"]]);
});
test("language choice preserves editor, manual direction, theme and history policy",()=>{
 const seed=JSON.stringify([{input:"руддщ",output:"hello",direction:"ruEn"}]);
 const s=storage({[historyKey]:seed,[historyModeKey]:"off",[themeKey]:"light"}),a=launch(s);
 assert.ok(a.sets.has("light"));a.get("ruEn").onclick();a.type("руддщ");a.convert();a.choose("tg");
 assertLocale(a,"tg");assert.equal(a.get("ruEn").attributes.get("aria-pressed"),"true");assert.equal(a.get("source").value,"руддщ");assert.equal(a.get("result").value,"hello");assert.equal(a.get("historyMode").value,"off");assert.equal(s.map.get(historyKey),seed);assert.deepEqual(s.writes,[[key,"tg"]]);
 const b=launch(s);assertLocale(b,"tg");assert.equal(b.get("historyMode").value,"off");assert.ok(b.sets.has("light"));assert.equal(b.get("auto").attributes.get("aria-pressed"),"true");
});
test("invalid stored values are not executed, normalized, or corrected by an unsolicited write",()=>{
 for(const v of ["fr","tg-TJ","","constructor","__proto__", "TG"," tg "]){const s=storage({[key]:v}),a=launch(s);assertLocale(a,"en");assert.deepEqual(s.writes,[]);assert.equal(s.map.get(key),v);}
});
test("invalid interactive values cannot crash or change current preference",()=>{
 const s=storage({[key]:"tg"}),a=launch(s);a.choose("__proto__");assertLocale(a,"tg");assert.deepEqual(s.writes,[]);
});
test("denied language writes remain usable in this session; reload uses last saved choice",()=>{
 const s=storage({[key]:"ru"});s.denyWrite.add(key);const a=launch(s);a.choose("tg");assertLocale(a,"tg");assertLocale(launch(s),"ru");assert.deepEqual(s.writes,[]);
});
test("denied reads use English and explicit choice still functions; no text persisted",()=>{
 const s=storage();s.denyRead.add(key);const a=launch(s);assertLocale(a,"en");a.type("руддщ");a.convert();a.choose("tg");assertLocale(a,"tg");assert.deepEqual(s.writes,[[key,"tg"]]);assert.equal(s.map.has(historyKey),false);
});
test("reloading after storage clear defaults to English with no new write",()=>{
 const s=storage({[key]:"tg"});assertLocale(launch(s),"tg");s.map.clear();assertLocale(launch(s),"en");assert.deepEqual(s.writes,[]);
});
