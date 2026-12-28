"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),test=require("node:test"),vm=require("node:vm");
const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8"),detection=require("../layout_fixer_detection.497971c867ee0c37.js");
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
 const root=el();root.lang="en";root.classList={add(v){sets.add(v);},contains(v){return sets.has(v);},toggle(v){if(sets.delete(v))return false;sets.add(v);return true;}};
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


test("light theme exposes applied pressed state, restored preference and denied storage without extra writes",()=>{
 const labels={en:"Light theme",ru:"Светлая тема",tg:"Мавзӯи равшан"};
 for(const saved of [null,"light","dark","invalid"]){
  const s=storage(saved===null?{}:{[themeKey]:saved}),a=launch(s),button=a.get("themeBtn");
  assert.equal(button.attributes.get("aria-pressed"),String(saved==="light"));
  assert.equal(a.sets.has("light"),saved==="light");assert.deepEqual(s.writes,[]);
  a.type("руддщ");a.get("ruEn").onclick();a.convert();const editor=[a.get("source").value,a.get("result").value,s.map.get(historyKey)];
  for(const [lang,label] of Object.entries(labels)){
   a.choose(lang);assert.equal(button.attributes.get("aria-label"),label);assert.equal(button.title,label);
   assert.equal(button.attributes.get("aria-pressed"),String(a.sets.has("light")));
   assert.deepEqual([a.get("source").value,a.get("result").value,s.map.get(historyKey)],editor);
  }
  s.denyWrite.add(themeKey);const previous=a.sets.has("light"),writes=s.writes.length;
  button.onclick();assert.equal(a.sets.has("light"),!previous);
  assert.equal(button.attributes.get("aria-pressed"),String(!previous));assert.equal(s.writes.length,writes);
  assert.equal(s.map.get(themeKey),saved===null?undefined:saved);
  assert.deepEqual([a.get("source").value,a.get("result").value,s.map.get(historyKey)],editor);
  assert.equal(launch(s).get("themeBtn").attributes.get("aria-pressed"),String(previous));
 }
 const s=storage({[themeKey]:"light"});s.denyRead.add(themeKey);const a=launch(s);
 assert.equal(a.get("themeBtn").attributes.get("aria-pressed"),"false");assert.equal(a.sets.has("light"),false);assert.deepEqual(s.writes,[]);
 const clean=storage(),active=launch(clean),toggle=active.get("themeBtn");
 toggle.onclick();assert.equal(toggle.attributes.get("aria-pressed"),"true");assert.equal(active.sets.has("light"),true);
 assert.deepEqual(clean.writes,[[themeKey,"light"]]);assert.equal(launch(clean).get("themeBtn").attributes.get("aria-pressed"),"true");
 toggle.onclick();assert.equal(toggle.attributes.get("aria-pressed"),"false");assert.equal(active.sets.has("light"),false);
 assert.deepEqual(clean.writes,[[themeKey,"light"],[themeKey,"dark"]]);assert.equal(launch(clean).get("themeBtn").attributes.get("aria-pressed"),"false");
 const markup=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
 assert.match(markup,/id="themeBtn"[^>]*aria-label="Light theme"[^>]*aria-pressed="false"/);
});
