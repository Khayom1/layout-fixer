"use strict";
// Exact P67 candidate, P64 predecessor and historical P48 tool/HTML faults; real loopback HTTP/Fetch plus a
// deliberately simulated Cache API/lifecycle. No browser or production claim.
const assert=require("node:assert/strict");
const fs=require("node:fs");const path=require("node:path");const http=require("node:http");const vm=require("node:vm");
const {createHash,webcrypto}=require("node:crypto");
const {gzipSync,gunzipSync,brotliCompressSync,brotliDecompressSync,constants}=require("node:zlib");
const ROOT=path.resolve(__dirname,"..");
const file=n=>fs.readFileSync(path.join(ROOT,n));
const sha=b=>createHash("sha256").update(b).digest("hex");
const blob=b=>createHash("sha1").update(Buffer.concat([Buffer.from("blob "+b.length+"\0"),b])).digest("hex");
const currentWorker=file("sw.js"),oldWorker=file("tests/fixtures/p64-sw.js");
const newEntry=file("index.html"),oldEntry=file("tests/fixtures/p64-index.html");
const oldApp=file("tests/fixtures/p64-app.js"),staleApp=file("tests/fixtures/p63-app.js"),historicalApp62=file("tests/fixtures/p62-app.js"),historicalApp60=file("tests/fixtures/p60-app.js"),historicalApp59=file("tests/fixtures/p59-app.js"),historicalApp58=file("tests/fixtures/p58-app.js"),historicalApp57=file("tests/fixtures/p57-app.js"),historicalApp55=file("tests/fixtures/p55-app.js"),staleEntry=oldEntry,historicalEntry63=file("tests/fixtures/p63-index.html"),historicalEntry62=file("tests/fixtures/p62-index.html"),historicalEntry61=file("tests/fixtures/p61-index.html"),historicalEntry60=file("tests/fixtures/p60-index.html"),historicalEntry56=file("tests/fixtures/p56-index.html"),historicalApp=file("tests/fixtures/p49-app.js"),historicalApp50=file("tests/fixtures/p50-app.js"),historicalApp51=file("tests/fixtures/p51-app.js"),historicalApp52=file("tests/fixtures/p52-app.js"),historicalApp53=file("tests/fixtures/p53-app.js"),historicalApp54=file("tests/fixtures/p54-app.js"),historicalEntry55=file("tests/fixtures/p55-index.html"),historicalEntry51=file("tests/fixtures/p51-index.html"),historicalEntry=file("tests/fixtures/p48-index.html");
assert.equal(blob(currentWorker),"c31e056f818bab8ccd141a48d40af62d5dd62d4f");
assert.equal(blob(oldWorker),"ef40b48b9af8a9d50429599f6090655e285b5e16");
assert.equal(blob(oldEntry),"ee9ff42ffacfdb4fa49558b583b1d6e1596f88f3");
assert.equal(blob(oldApp),"44d59ac6b905eeb283b27828b1087b35c6296ce8");
assert.equal(sha(historicalEntry),"16191c12af556e06f2b05bdba5710176d15747cd4a986456c1c89f6b09c8dbf2");
assert.equal(sha(newEntry),"a105163189bb650dc716b13c507efcfe5ba24c0a76876f53f60a07d11f66a7e7");
assert.equal(blob(historicalApp),"b18099ce5019a36e44fe260984ee05523599d62f");assert.notEqual(sha(historicalApp),sha(oldApp));assert.equal(blob(historicalApp50),"c0236b5380cce2a0e872fd76b3eb5f9c1bd06189");assert.notEqual(sha(historicalApp50),sha(oldApp));assert.notDeepEqual(oldEntry,newEntry);assert.deepEqual(historicalEntry60,file("tests/fixtures/p59-index.html"));assert.notDeepEqual(oldEntry,historicalEntry60);assert.equal(blob(historicalEntry61),"4717cbba94fd7fc4c760966e3e0b400c50d2913f");assert.notDeepEqual(historicalEntry61,oldEntry);assert.notDeepEqual(historicalEntry61,historicalEntry60);assert.equal(blob(historicalEntry62),"a397f9139e3ff7f961ca6b1597f6f8f5765c298b");assert.notDeepEqual(historicalEntry62,oldEntry);assert.notDeepEqual(historicalEntry62,historicalEntry61);assert.equal(blob(historicalApp51),"9cac2777e87e87421ae18c0041cc450f377cdace");assert.notEqual(sha(historicalApp51),sha(oldApp));assert.equal(blob(historicalApp52),"e4c434a7a642b252a203c9b40ad5e502eefe2443");assert.notEqual(sha(historicalApp52),sha(oldApp));assert.equal(blob(historicalApp53),"7b9c3fba9886811db53bab1ea212b2166e539b05");assert.notEqual(sha(historicalApp53),sha(oldApp));assert.equal(blob(historicalApp54),"f7864c9eeaf75dae6f2141800b55df5cdd42902c");assert.notEqual(sha(historicalApp54),sha(oldApp));assert.equal(blob(historicalEntry51),"b59159de09c8c858110575fe3bbc6c66b29b8be8");assert.notEqual(sha(historicalEntry51),sha(newEntry));assert.notEqual(sha(historicalEntry),sha(newEntry));assert.equal(sha(oldApp),sha(file("app.js")));assert.notEqual(sha(staleApp),sha(oldApp));assert.equal(blob(staleApp),"ef21418cf1ad4a1890eb9e1ae045119e8d85347e");assert.equal(blob(historicalEntry63),"f7ba1531a47ff3501e2385438f40034bcb82d31c");assert.deepEqual(historicalApp62,file("tests/fixtures/p61-app.js"));assert.equal(blob(historicalApp62),"c16988d9ca29821389f8288af6aa31e5ff5e6282");assert.notDeepEqual(oldApp,historicalApp62);assert.equal(blob(historicalApp60),"5c41e077fbe454b6c41ef410591b4f0ac9093f52");assert.notEqual(sha(historicalApp60),sha(oldApp));assert.equal(blob(historicalApp59),"5943896b32511b14c30dfbb8764b0a45b01e8fc8");assert.notEqual(sha(historicalApp59),sha(oldApp));assert.deepEqual(historicalApp57,file("tests/fixtures/p56-app.js"));assert.notEqual(sha(historicalApp57),sha(oldApp));assert.equal(blob(historicalApp58),"e390ae3ea29ce621e0d5be2bcf89715dc4c3ff42");assert.notEqual(sha(historicalApp58),sha(oldApp));assert.notEqual(sha(historicalApp58),sha(historicalApp57));assert.equal(blob(historicalApp55),"bbf6f91c11a66f3a5ba279bbf8074ebc2f5e8972");assert.notEqual(sha(historicalApp55),sha(oldApp));assert.equal(blob(historicalEntry56),"ba9daf8fdff8c2a6aa9667534d1496685ed76782");assert.notEqual(sha(historicalEntry56),sha(oldEntry));assert.notEqual(sha(staleEntry),sha(newEntry));assert.equal(blob(historicalEntry55),"263aa024094fdec79639328a1084b0e7d491430c");assert.notEqual(sha(historicalEntry55),sha(oldEntry));assert.notEqual(sha(historicalEntry55),sha(newEntry));
const pins=b=>Object.fromEntries([...b.toString().matchAll(/^  "(\.\/[^"]*)": "([a-f0-9]{64})"[,]?$/gm)].map(m=>[m[1],m[2]]));
const currentPins=pins(currentWorker),oldPins=pins(oldWorker);
assert.equal(Object.keys(currentPins).length,12);
const replacements=new Map([["./physical-panel.911008d54f0be420.js", "./physical-panel.1cd8ebde2e536873.js"], ["./physical-loader.0d41ce9ae5243e0f.js", "./physical-loader.99375f82275cebda.js"], ["./lossless-panel.8721174f7fe3a72f.js", "./lossless-panel.11eef5c66e16479b.js"], ["./layout_fixer_detection.497971c867ee0c37.js", "./layout_fixer_detection.js"]]);
const name=url=>url.slice(2)||"index.html";
const previous=p=>name(p)==="index.html"?oldEntry:name(p)==="app.js"?oldApp:file(name(p));
assert.equal(Object.keys(oldPins).length,12);assert.deepEqual(Object.keys(currentPins),Object.keys(oldPins).map(p=>p.replace("physical-panel.c170e8dedc338574.js","physical-panel.911008d54f0be420.js").replace("physical-loader.368aa941b0a2045d.js","physical-loader.0d41ce9ae5243e0f.js").replace("layout_fixer_detection.js","layout_fixer_detection.497971c867ee0c37.js")));
const historicalPins=pins(file("tests/fixtures/p48-sw.js"));
const p65Worker=file("tests/fixtures/p65-sw.js"),p65Entry=file("tests/fixtures/p65-index.html"),p65App=file("tests/fixtures/p65-app.js"),p65Pins=pins(p65Worker);
assert.equal(sha(p65Worker),"b592199302268d611354cf6f0180b790c2f780f197042ed1da47846c9f52e8bf");
assert.equal(sha(p65Entry),"7b850e057498d85a0e625f59229f4cf1352fddf89fc6c5957e6b6d09fcc8a4b0");
assert.equal(sha(p65App),"306efa54de41be9f90c8bb912bdcf2b170e2a664b4ffce3514b95bad191a618b");assert.deepEqual(p65App,oldApp);
for(const [p,d] of Object.entries(currentPins)){
 assert.equal(sha(file(name(p))),d);

 if(replacements.has(p)){const old=replacements.get(p);assert.equal(sha(file(name(old))),historicalPins[old]);assert.notEqual(d,historicalPins[old]);}
}
for(const [p,d] of Object.entries(oldPins))assert.equal(sha(previous(p)),d);
const priorLoader="./physical-loader.17f57863b22932bb.js",currentLoader="./physical-loader.0d41ce9ae5243e0f.js";const priorLoaderBody=file(name(priorLoader));const p61Pins=pins(file("tests/fixtures/p61-sw.js"));assert.equal(sha(priorLoaderBody),p61Pins[priorLoader]);assert.ok(!oldPins[priorLoader]);assert.equal(oldPins["./physical-loader.368aa941b0a2045d.js"],sha(file("physical-loader.368aa941b0a2045d.js")));assert.notEqual(oldPins["./physical-loader.368aa941b0a2045d.js"],currentPins[currentLoader]);assert.notEqual(sha(priorLoaderBody),currentPins[currentLoader]);
function mime(n){
 if(n.endsWith(".js"))return "text/javascript";
 if(n.endsWith(".svg"))return "image/svg+xml";
 if(n.endsWith(".webmanifest"))return "application/manifest+json";
 return "text/html; charset=utf-8";
}
function compressed(raw,coding){
 const payload=coding==="gzip"?gzipSync(raw,{level:9}):brotliCompressSync(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:11}});
 assert.deepEqual(coding==="gzip"?gunzipSync(payload):brotliDecompressSync(payload),raw);
 return payload;
}
function storage(){
 const entries=new Map();
 return {entries,api:{
  async keys(){return [...entries.keys()];},
  async open(key){
   if(!entries.has(key))entries.set(key,new Map());
   const records=entries.get(key);
   return {async match(url){return records.get(url)?.clone();},async put(url,response){records.set(url,response.clone());}};
  },
  async delete(key){return entries.delete(key);}
 }};
}
function worker(source,scope,cache,coding) {
 const handlers={};let requests=0,skip=0,claims=0;
 vm.runInNewContext(source.toString(),{
  URL,Request,Response,Uint8Array,AbortController,crypto:webcrypto,
  setTimeout,clearTimeout,caches:cache.api,
  self:{registration:{scope},location:{origin:new URL(scope).origin},addEventListener(n,fn){handlers[n]=fn;},
    skipWaiting(){skip++;},clients:{claim(){claims++;}}},
  async fetch(req){
   requests++;
   if(req instanceof Request){
    assert.equal(req.redirect,"error");assert.equal(req.cache,"reload");assert.equal(req.credentials,"same-origin");
   }
   const headers=new Headers(req.headers);headers.set("Accept-Encoding",coding);
   return fetch(new Request(req,{headers}));
  }
 });
 function life(n){let p;handlers[n]({waitUntil(v){p=v;}});assert.ok(p);return p;}
 function request(relative,mode="cors"){
  let p;handlers.fetch({request:{url:new URL(relative,scope).href,method:"GET",mode},respondWith(v){p=v;}});
  assert.ok(p);return p;
 }
 return {install:()=>life("install"),activate:()=>life("activate"),request,counts:()=>[requests,skip,claims]};
}
async function observe(w,relative,expected,mode="cors"){
 const r=await w.request(relative,mode);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),expected);
}
async function trial(mount,coding){
 const assets=new Map();
 for(const key of Object.keys(currentPins)){
  const raw=file(name(key));assets.set(mount+key.slice(2),{raw,packed:compressed(raw,coding),type:mime(name(key))});
 }
 assets.set(mount+"sw.js",{raw:currentWorker,packed:compressed(currentWorker,coding),type:mime("sw.js")});
 const oldAssets=new Map();
 for(const p of Object.keys(oldPins)){const raw=previous(p);oldAssets.set(mount+p.slice(2),{raw,packed:compressed(raw,coding),type:mime(name(p))});}
 const staleAssets=new Map(oldAssets);
 for(const p of [mount,mount+"index.html"])staleAssets.set(p,{raw:staleEntry,packed:compressed(staleEntry,coding),type:mime("index.html")});staleAssets.set(mount+"app.js",{raw:staleApp,packed:compressed(staleApp,coding),type:mime("app.js")});
 for(const [newPath,oldPath] of replacements){const raw=file(name(oldPath));staleAssets.set(mount+newPath.slice(2),{raw,packed:compressed(raw,coding),type:mime(name(newPath))});}
 let prior=true,bad=null,corrupt=null;const delivered=[];
 const server=http.createServer((req,res)=>{
  let asset=assets.get(req.url);
  if(prior&&oldAssets.has(req.url))asset=oldAssets.get(req.url);
  else if(bad===req.url&&staleAssets.has(req.url))asset=staleAssets.get(req.url);
  if(!asset){res.writeHead(404);res.end();return;}
  const encoded=req.headers["accept-encoding"]===coding;
  const truncated=encoded&&corrupt===req.url;
  const body=truncated?asset.packed.subarray(0,Math.floor(asset.packed.length/2)):encoded?asset.packed:asset.raw;
  const headers={"content-type":asset.type,"content-length":body.length,"cache-control":"no-store","vary":"Accept-Encoding"};
  if(encoded)headers["content-encoding"]=coding;
  delivered.push({url:req.url,coding:encoded?coding:"identity",bytes:body.length,sha:sha(asset.raw),truncated});
  res.writeHead(200,headers);res.end(body);
 });
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
 const base="http://127.0.0.1:"+server.address().port,scope=base+mount;
 const cache=storage(),key=rev=>"layout-fixer-shell:"+encodeURIComponent(scope)+":"+rev;
 const oldKey=key("prototype-64-capability-fallback"),newKey=key("prototype-67-activation-retirement"),future=key("future-compressed-fixture");
 const close=async()=>{if(server.listening){const done=new Promise(r=>server.close(r));server.closeAllConnections();await done;}};
 try{
  // Fetch exact current worker and every identity/coded response from real origin.
  prior=false;
  for(const [url,asset] of assets){
   const r=await fetch(base+url,{headers:{"Accept-Encoding":coding}});
   assert.equal(r.status,200);assert.equal(r.url,base+url);assert.equal(r.headers.get("content-type"),asset.type);assert.equal(r.headers.get("content-encoding"),coding);assert.equal(Number(r.headers.get("content-length")),asset.packed.length);
   assert.deepEqual(Buffer.from(await r.arrayBuffer()),asset.raw);
   const identity=await fetch(base+url,{headers:{"Accept-Encoding":coding+";q=0"}});
   assert.equal(identity.status,200);assert.equal(identity.url,base+url);assert.equal(identity.headers.get("content-encoding"),null);assert.equal(Number(identity.headers.get("content-length")),asset.raw.length);assert.deepEqual(Buffer.from(await identity.arrayBuffer()),asset.raw);
  }
  assert.equal((await fetch(scope+"missing")).status,404);
  assert.equal(delivered.length,26);
  const compressedBytes=delivered.filter(x=>x.coding===coding).reduce((n,x)=>n+x.bytes,0);
  const identityBytes=delivered.filter(x=>x.coding==="identity").reduce((n,x)=>n+x.bytes,0);
  prior=true;const oldW=worker(oldWorker,scope,cache,coding);await oldW.install();await oldW.activate();
  const futureValue=new Response("future bytes",{status:200});cache.entries.set(future,new Map([[scope+"future",futureValue]]));
  async function preserved(){
   const oldRequests=oldW.counts()[0];
   assert.ok(cache.entries.has(oldKey)&&cache.entries.has(future));assert.ok(!cache.entries.has(newKey));
   assert.equal(await cache.entries.get(future).get(scope+"future").clone().text(),"future bytes");
   for(const p of Object.keys(oldPins))await observe(oldW,p,previous(p),p==="./"||p==="./index.html"?"navigate":"cors");
   assert.equal(oldW.counts()[0],oldRequests);
  }
  prior=false;const next=worker(currentWorker,scope,cache,coding);
  for(const wrong of [mount,mount+"index.html",mount+"app.js",...[...replacements.keys()].map(p=>mount+p.slice(2))]){
   bad=wrong;const start=delivered.length;
   await assert.rejects(next.install(),/Pinned shell content mismatch/);
   assert.ok(delivered.slice(start).some(x=>x.url===wrong&&x.coding===coding&&x.sha===sha(staleAssets.get(wrong).raw)&&!x.truncated));
   await preserved();
  }
  // The exact installed P61 loader also fails independently under the new URL.
  bad=mount+currentLoader.slice(2);staleAssets.set(bad,{raw:priorLoaderBody,packed:compressed(priorLoaderBody,coding),type:mime(name(currentLoader))});
  const priorLoaderFault=delivered.length;await assert.rejects(next.install(),/Pinned shell content mismatch/);assert.ok(delivered.slice(priorLoaderFault).some(x=>x.url===bad&&x.coding===coding&&x.sha===sha(priorLoaderBody)&&!x.truncated));await preserved();
  // Exact P64 immutable bodies fail independently at new P67 URLs.
  for(const [target,older] of [["./physical-panel.911008d54f0be420.js","./physical-panel.c170e8dedc338574.js"],["./physical-loader.0d41ce9ae5243e0f.js","./physical-loader.368aa941b0a2045d.js"]]){
   const raw=file(name(older));assert.equal(sha(raw),oldPins[older]);assert.notEqual(sha(raw),currentPins[target]);
   bad=mount+target.slice(2);const saved=staleAssets.get(bad);
   staleAssets.set(bad,{raw,packed:compressed(raw,coding),type:mime(name(target))});
   const faultStart=delivered.length;await assert.rejects(next.install(),/Pinned shell content mismatch/);
   assert.ok(delivered.slice(faultStart).some(x=>x.url===bad&&x.coding===coding&&x.sha===sha(raw)&&!x.truncated));await preserved();staleAssets.set(bad,saved);
  }
  for(const [target,older] of [["./physical-panel.911008d54f0be420.js","./physical-panel.ee775f64b6ff65f2.js"],["./physical-loader.0d41ce9ae5243e0f.js","./physical-loader.c4978a7536c53b60.js"]]){
   const raw=file(name(older));assert.equal(sha(raw),p65Pins[older]);assert.notEqual(sha(raw),currentPins[target]);
   bad=mount+target.slice(2);const saved=staleAssets.get(bad);
   staleAssets.set(bad,{raw,packed:compressed(raw,coding),type:mime(name(target))});
   const faultStart=delivered.length;await assert.rejects(next.install(),/Pinned shell content mismatch/);
   assert.ok(delivered.slice(faultStart).some(x=>x.url===bad&&x.coding===coding&&x.sha===sha(raw)&&!x.truncated));await preserved();staleAssets.set(bad,saved);
  }
  bad=mount+currentLoader.slice(2);
  const historicalLoader=file(name(replacements.get(currentLoader)));staleAssets.set(bad,{raw:historicalLoader,packed:compressed(historicalLoader,coding),type:mime(name(currentLoader))});
  for(const wrong of [mount,mount+"index.html"]){
   for(const raw of [historicalEntry,historicalEntry51,historicalEntry55,historicalEntry56,historicalEntry60,historicalEntry61,historicalEntry62,historicalEntry63,p65Entry]){
    bad=wrong;staleAssets.set(bad,{raw,packed:compressed(raw,coding),type:mime("index.html")});
    const historicStart=delivered.length;await assert.rejects(next.install(),/Pinned shell content mismatch/);
    assert.ok(delivered.slice(historicStart).some(x=>x.url===bad&&x.coding===coding&&x.sha===sha(raw)&&!x.truncated));await preserved();
   }
   staleAssets.set(bad,{raw:staleEntry,packed:compressed(staleEntry,coding),type:mime("index.html")});
  }
  for(const raw of [historicalApp,historicalApp50,historicalApp51,historicalApp52,historicalApp53,historicalApp54,historicalApp55,historicalApp57,historicalApp58,historicalApp59,historicalApp60,historicalApp62]){
   bad=mount+"app.js";staleAssets.set(bad,{raw,packed:compressed(raw,coding),type:mime("app.js")});
   const historicStart=delivered.length;await assert.rejects(next.install(),/Pinned shell content mismatch/);
   assert.ok(delivered.slice(historicStart).some(x=>x.url===bad&&x.coding===coding&&x.sha===sha(raw)&&!x.truncated));await preserved();
  }
  staleAssets.set(mount+"app.js",{raw:staleApp,packed:compressed(staleApp,coding),type:mime("app.js")});
  bad=null;corrupt=mount+"app.js";const corruptStart=delivered.length;
  await assert.rejects(next.install());
  assert.ok(delivered.slice(corruptStart).some(x=>x.url===corrupt&&x.coding===coding&&x.truncated));
  await preserved();corrupt=null;
  await next.install();
  assert.ok(cache.entries.has(oldKey)&&cache.entries.has(future));await observe(oldW,"./",oldEntry,"navigate");await observe(oldW,"app.js",oldApp);for(const p of Object.keys(oldPins))await observe(oldW,p,previous(p));
  for(const p of Object.keys(currentPins))await observe(next,p,file(name(p)),p==="./"||p==="./index.html"?"navigate":"cors");
  await next.activate();assert.ok(!cache.entries.has(oldKey));assert.ok(cache.entries.has(future)&&cache.entries.has(newKey));
  const current=cache.entries.get(newKey);assert.ok(current.delete(scope+"index.html"));assert.ok(current.delete(scope+"app.js"));
  const before=delivered.length;const missing=await next.request("index.html","navigate");
  assert.equal(missing.status,503);await missing.text();assert.equal(delivered.length,before);
  bad=mount+"index.html";const failed=await next.request("index.html?lf-repair=1","navigate");
  assert.equal(failed.status,503);await failed.text();
  assert.ok(!current.has(scope+"index.html")&&!current.has(scope+"app.js"));
  assert.ok(delivered.slice(before).some(x=>x.url===bad&&x.sha===sha(staleEntry)&&x.coding===coding));
  bad=mount+"app.js";const partialStart=delivered.length;
  const partial=await next.request("index.html?lf-repair=1","navigate");assert.equal(partial.status,503);await partial.text();
  assert.ok(current.has(scope+"index.html")&&!current.has(scope+"app.js"));
  assert.deepEqual(delivered.slice(partialStart).map(x=>[x.url,x.sha]),[[mount+"index.html",sha(newEntry)],[mount+"app.js",sha(staleApp)]]);
  assert.deepEqual(Buffer.from(await current.get(scope+"index.html").clone().arrayBuffer()),newEntry);
  bad=null;const finalStart=delivered.length;
  await Promise.all([observe(next,"index.html?lf-repair=1",newEntry,"navigate"),observe(next,"./?lf-repair=1",newEntry,"navigate")]);
  assert.deepEqual(delivered.slice(finalStart).map(x=>[x.url,x.sha]),[[mount+"app.js",sha(file("app.js"))]]);
  assert.ok(current.has(scope+"app.js")&&cache.entries.has(future));assert.equal(await cache.entries.get(future).get(scope+"future").clone().text(),"future bytes");
  // A valid old immutable bundle under the new URL cannot repair the shell.
  for(const [newPanel,oldPanel] of replacements){
  assert.ok(current.delete(scope+newPanel.slice(2)));bad=mount+newPanel.slice(2);
  const panelStart=delivered.length;
  const panelFailure=await next.request("index.html?lf-repair=1","navigate");assert.equal(panelFailure.status,503);await panelFailure.text();
  assert.ok(!current.has(scope+newPanel.slice(2)));
  assert.deepEqual(delivered.slice(panelStart).map(x=>[x.url,x.sha]),[[bad,sha(previous(oldPanel))]]);
  bad=null;const panelRepair=delivered.length;
  await Promise.all([observe(next,"index.html?lf-repair=1",newEntry,"navigate"),observe(next,"./?lf-repair=1",newEntry,"navigate")]);
  assert.deepEqual(delivered.slice(panelRepair).map(x=>[x.url,x.sha]),[[mount+newPanel.slice(2),sha(file(name(newPanel)))]]);
  }
  // The exact prior P61 loader also cannot repair the new immutable URL.
  assert.ok(current.delete(scope+currentLoader.slice(2)));bad=mount+currentLoader.slice(2);staleAssets.set(bad,{raw:priorLoaderBody,packed:compressed(priorLoaderBody,coding),type:mime(name(currentLoader))});
  const loaderRepairFailure=delivered.length;const refused=await next.request("index.html?lf-repair=1","navigate");assert.equal(refused.status,503);await refused.text();assert.ok(!current.has(scope+currentLoader.slice(2)));assert.deepEqual(delivered.slice(loaderRepairFailure).map(x=>[x.url,x.sha]),[[bad,sha(priorLoaderBody)]]);
  bad=null;const loaderRepairStart=delivered.length;await Promise.all([observe(next,"index.html?lf-repair=1",newEntry,"navigate"),observe(next,"./?lf-repair=1",newEntry,"navigate")]);assert.deepEqual(delivered.slice(loaderRepairStart).map(x=>[x.url,x.sha]),[[mount+currentLoader.slice(2),sha(file(name(currentLoader)))]]);
  await close();
  const stopped=delivered.length,stoppedRequests=next.counts()[0];
  for(const p of Object.keys(currentPins))await observe(next,p,file(name(p)),p==="./"||p==="./index.html"?"navigate":"cors");
  assert.equal(delivered.length,stopped);assert.equal(next.counts()[0],stoppedRequests);assert.equal(next.counts()[1],0);assert.equal(next.counts()[2],0);
  return {mount,coding,encoded_bytes:compressedBytes,identity_bytes:identityBytes,origin_rows:delivered.length,actual_worker_fetches:next.counts()[0],stale_root_entry_app_and_four_immutable_assets_rejected:true,truncated_encoding_rejected:true,partial_repair_and_duplicate_request_coalesced:true,origin_stopped:true};
 }finally{await close();}
}
(async()=>{
 const rows=[];
 for(const mount of ["/","/layout-fixer/"])for(const coding of ["gzip","br"])rows.push(await trial(mount,coding));
 console.log(JSON.stringify(rows,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
