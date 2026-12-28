"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),test=require("node:test");
const detection=require("../layout_fixer_detection.497971c867ee0c37.js");
const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
const historyKey="layout-fixer-history-v41",modeKey="layout-fixer-history-mode-v1";
function setup(){
 const nodes=new Map(),listeners=new Map(),documentListeners=new Map();let active,denyWrite=false,blurTo=null,writes=0,onReplace=null;
 const element=()=>Object.assign(new EventTarget(),{
  value:"",textContent:"",children:[],attrs:{},classList:{add(){},remove(){},toggle(){}},
  setAttribute(k,v){this.attrs[k]=v;},focus(){active=this;},
  append(...items){this.children.push(...items);},
  replaceChildren(){if(this.children.some(r=>r.children.includes(active)))active=blurTo||body;this.children=[];if(onReplace&&this.id==="history"){const callback=onReplace;onReplace=null;callback();}}
 });
 const body=element();active=body;
 const get=id=>{if(!nodes.has(id)){const n=element();n.id=id;nodes.set(id,n);}return nodes.get(id);};
 const document={body,hidden:false,addEventListener(k,fn){const list=documentListeners.get(k)||[];list.push(fn);documentListeners.set(k,list);},get activeElement(){return active;},getElementById:get,documentElement:element(),createElement:element,querySelectorAll:()=>[]};
 const initial=[{input:"руддщ",output:"hello",direction:"ruEn"},{input:"цщкдв",output:"world",direction:"ruEn"}];
 const map=new Map([[historyKey,JSON.stringify(initial)],[modeKey,"persistent"]]);
 const localStorage={getItem:k=>map.get(k)??null,setItem(k,v){if(k===historyKey){writes++;if(denyWrite)throw Error("denied");}map.set(k,v);}};
 const window={LayoutFixerDetection:detection,confirm:()=>true,addEventListener(k,fn){listeners.set(k,fn);}};
 vm.runInNewContext(app,{document,window,localStorage,setTimeout:()=>0,clearTimeout(){}});
 const rows=()=>get("history").children.filter(r=>r.children.length===3);
 return {get,rows,body,visibility(hidden){document.hidden=hidden;for(const fn of documentListeners.get("visibilitychange")||[])fn();},active:()=>active,writes:()=>writes,fail:()=>{denyWrite=true;},blurTo:n=>{blurTo=n;},onReplace:fn=>{onReplace=fn;},map,
  language(v){get("uiLang").onchange({target:{value:v}});},
  event(k,e={}){listeners.get(k)?.(e);},
  remove(i){const b=rows()[i].children[2];b.focus();b.onclick();}
 };
}
test("successful deletion moves keyboard focus to the next open action, then privacy control",()=>{
 const f=setup();f.remove(0);
 assert.equal(f.rows().length,1);
 assert.equal(f.active(),f.rows()[0].children[1]);
 f.remove(0);assert.equal(f.rows().length,0);assert.equal(f.active(),f.get("historyMode"));
});
test("denied storage deletion restores the same exact delete action and does not remove",()=>{
 const f=setup();f.fail();f.remove(1);
 assert.equal(f.rows().length,2);assert.equal(f.active(),f.rows()[1].children[2]);
 assert.equal(JSON.parse(f.map.get(historyKey)).length,2);
});
test("a detached row cannot delete after language rerender; labels and description identify current row",()=>{
 const f=setup(),old=f.rows()[0].children[2];old.focus();f.language("ru");
 const row=f.rows()[0].children;assert.equal(f.active(),row[2]);
 assert.equal(row[1].attrs["aria-label"],"Открыть запись истории 1");
 assert.equal(row[2].attrs["aria-label"],"Удалить запись истории 1");
 assert.equal(row[1].attrs["aria-describedby"],row[0].id);
 assert.equal(row[2].attrs["aria-describedby"],row[0].id);
 old.onclick();assert.equal(f.writes(),0);assert.equal(f.rows().length,2);
 f.language("tg");assert.equal(f.rows()[1].children[1].attrs["aria-label"],"Кушодани сабти таърихи 2");
 assert.equal(f.rows()[1].children[2].attrs["aria-label"],"Ҳазфи сабти таърихи 2");
});
test("cross-tab observed Off removes focused rows and moves to privacy control, no write",()=>{
 const f=setup();f.rows()[0].children[1].focus();f.map.set(modeKey,"off");f.event("storage",{key:modeKey,newValue:"off"});
 assert.equal(f.rows().length,0);assert.equal(f.active(),f.get("historyMode"));assert.equal(f.writes(),0);
});
test("rerender does not steal focus from another control or synchronous focus transfer",()=>{
 const f=setup();f.get("source").focus();f.language("ru");assert.equal(f.active(),f.get("source"));
 f.rows()[0].children[2].focus();f.blurTo(f.get("source"));f.language("tg");assert.equal(f.active(),f.get("source"));
});

test("reentrant focus-related rerender cannot append duplicate stale rows",()=>{
 const f=setup();f.rows()[0].children[2].focus();
 f.onReplace(()=>f.language("tg"));f.language("ru");
 assert.equal(f.rows().length,2);
 assert.equal(f.rows()[0].children[2].attrs["aria-label"],"Ҳазфи сабти таърихи 1");
});

test("history focus restoration cannot cross observed visibility or page ABA during rerender",()=>{
 for(const change of [f=>{f.visibility(true);f.visibility(false);},f=>{f.event("pagehide");f.event("pageshow");}]){
  const f=setup();f.rows()[0].children[2].focus();f.onReplace(()=>change(f));f.language("ru");
  assert.equal(f.rows().length,2);assert.equal(f.active(),f.body);assert.equal(f.writes(),0);
  f.rows()[0].children[2].focus();f.language("tg");assert.equal(f.active(),f.rows()[0].children[2]);
 }
});
