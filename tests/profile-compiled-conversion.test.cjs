"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const bundled=require("../keyboard_profiles.json");
const {createProfileConverter,parseCustomProfiles}=require("../layout_fixer_profiles.js");
const states=["base","shift","caps","capsShift"],capsStates={off:states.slice(0,2),on:states.slice(2),unknown:states};
function customFixture(){
 // Valid punctuation that would be unsafe if interpolated as regex syntax,
 // supplementary glyphs, overlapping rows and mixed unique/ambiguous results.
 const unusual=["[","]","-","^","\\","$","𐐀","🫨","★","Ӯ","Ғ","é","。","🧪","𠀀","а"];
 return {version:1,keys:[...bundled.keys],profiles:Array.from({length:16},(_,i)=>{
  const rows={};
  for(let j=0;j<states.length;j++){
   const row=Array.from(bundled.profiles.us.states[states[(j+i)%4]]);
   row[0]=unusual[i];row[1]=unusual[(i+j+1)%16];row[2]=unusual[i];
   rows[states[j]]=row.join("");
  }
  return {id:"fixture-"+i,states:rows};
 })};
}
function oracle(config,custom,text,source,target,caps){
 const profiles={...Object.fromEntries(Object.entries(config.profiles).map(([k,v])=>[k,v.states])),...Object.fromEntries(custom.profiles.map(v=>[v.id,v.states]))};
 const candidates=new Map();
 for(const state of capsStates[caps]){
  const a=Array.from(profiles[source][state]),b=Array.from(profiles[target][state]);
  for(let i=0;i<a.length;i++){if(!candidates.has(a[i]))candidates.set(a[i],new Set());candidates.get(a[i]).add(b[i]);}
 }
 let ambiguous=0,output=[];
 for(const ch of text){
  const results=candidates.get(ch);
  if(results?.size>1)ambiguous++;
  output.push(results?.size===1?[...results][0]:ch);
 }
 return {text:output.join(""),ambiguous};
}
test("all built-in and 16 custom profile pairs, all Caps states, cache eviction and immutable original rows",()=>{
 const custom=customFixture(),original=structuredClone(custom);
 const convert=createProfileConverter(bundled,parseCustomProfiles(JSON.stringify(custom)));
 const profiles=["us","ru","tg",...custom.profiles.map(x=>x.id)];
 const corpus=[...Object.values(bundled.profiles).flatMap(x=>Object.values(x.states)),...custom.profiles.flatMap(x=>Object.values(x.states))].join("")+"\r\n\t\x00e\u0301🙂\ud800x\udfff";
 const text=[...new Set(Array.from(corpus))].join("");
 const requests=profiles.flatMap(src=>profiles.flatMap(dst=>Object.keys(capsStates).map(caps=>[text,src,dst,caps])));
 for(const args of requests)assert.deepEqual(convert(...args),oracle(bundled,original,...args));
 // 1083 distinct selections exceed the 64-entry cache; revisit in reverse.
 for(const args of requests.reverse())assert.deepEqual(convert(...args),oracle(bundled,original,...args));
 custom.profiles[0].states.base="a".repeat(47);
 const args=["[1]𐐀$^^𐐀\r\n","fixture-0","fixture-15","unknown"];
 assert.deepEqual(convert(...args),oracle(bundled,original,...args));
});
test("large dense, sparse and unchanged text, malformed UTF-16 retained without normalization",()=>{
 const custom=customFixture(),convert=createProfileConverter(bundled,custom);
 const inputs=[
  ["wso-=m!? ABC xyz".repeat(100000),"us","tg","unknown"],
  ["Ω العربية 😀 e\u0301\r\n\x00".repeat(100000)+"wso-=m","us","tg","off"],
  ["𐐀\ud800x\udfff🫨$[\u0301]".repeat(20000),"fixture-6","fixture-7","on"],
  ["no changes \r\n𐐀🫨\ud800x\udfff".repeat(50000),"tg","tg","unknown"]
 ];
 for(const args of inputs)assert.deepEqual(convert(...args),oracle(bundled,custom,...args));
});
test("Python independently agrees on astral and regex punctuation mappings, exact ambiguity and noncanonical text",()=>{
 const custom=customFixture(),convert=createProfileConverter(bundled,custom);
 const text="[]-^\\$𐐀🫨★ӮҒé。🧪𠀀а\r\n\t\x00e\u0301🙂";
 const requests=custom.profiles.flatMap(({id},i)=>Object.keys(capsStates).flatMap(caps=>[[text,id,"us",caps],[text,"us",id,caps],[text,id,custom.profiles[(i+1)%16].id,caps]]));
 const script="import json,sys; from layout_profiles import create_profile_converter; x=json.load(sys.stdin); c=create_profile_converter(custom=x['custom']); print(json.dumps([c(*a) for a in x['requests']]))";
 const py=JSON.parse(execFileSync(process.env.PYTHON||"python3",["-c",script],{input:JSON.stringify({custom,requests}),encoding:"utf8"}));
 assert.deepEqual(requests.map(args=>convert(...args)),py);
 for(const invalid of [null,{},1,["us"],"not-a-profile"])assert.throws(()=>convert("x",invalid,"tg","unknown"),TypeError);
});
