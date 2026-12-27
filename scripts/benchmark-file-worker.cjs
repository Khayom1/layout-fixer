"use strict";
// Actual exact worker in Node worker_threads, not browser/physical device.
// No real files/user input; always explicit synthetic byte inputs.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {Worker}=require("node:worker_threads"),{performance}=require("node:perf_hooks"),{createHash}=require("node:crypto");
const root=path.resolve(__dirname,".."),manifest=require("../tests/fixtures/panel-manifest.json");
const sha=b=>createHash("sha256").update(b).digest("hex"),read=n=>fs.readFileSync(path.join(root,n));
assert.equal(sha(read(manifest.name)),manifest.hash);assert.equal(sha(read(manifest.panelName)),manifest.panelHash);
const sw=read("sw.js").toString("utf8");
const pins=JSON.parse(sw.match(/const SHELL_DIGESTS = new Map\(Object.entries\((\{[\s\S]*?\})\).map/)[1]);
for(const [url,digest] of Object.entries(pins))assert.equal(sha(read(url==="./"?"index.html":url.slice(2))),digest);
const wrapper=path.join(root,"tests/fixtures/node-worker-wrapper.cjs"),samples=12,warmups=2;
const rawUnit="\ufeffруддщ\r\nцщкдв\rеуые\n😀~",encodedUnit="\ufeffhello\r\nworld\rtest\n😀~!~";
function pattern(n,unitLength,unit,encoded){
 const repeats=Math.floor(n/unitLength),suffix=" ".repeat(n%unitLength);
 return {raw:Buffer.from(unit.repeat(repeats)+suffix),encoded:Buffer.from("LF-TJ1:"+encoded.repeat(repeats)+suffix)};
}
const corpora=[
 {name:"10k-codepoints-mixed",...pattern(10000,Array.from(rawUnit).length,rawUnit,encodedUnit)},
 {name:"2MiB-mixed",...pattern(2*1024*1024,Buffer.byteLength(rawUnit),rawUnit,encodedUnit)},
 {name:"2MiB-max-expansion",raw:Buffer.from("~".repeat(2*1024*1024)),encoded:Buffer.from("LF-TJ1:"+"~!~".repeat(2*1024*1024))}
];
assert.equal(Array.from(corpora[0].raw.toString()).length,10000);assert.equal(corpora[1].raw.length,2*1024*1024);assert.equal(corpora[2].encoded.length,6291463);
function quantile(values){
 const sorted=[...values].sort((a,b)=>a-b),n=sorted.length;
 const r=x=>Math.round(x*1000)/1000;
 return {p50Ms:r(n%2?sorted[n>>1]:(sorted[n/2-1]+sorted[n/2])/2),p95Ms:r(sorted[Math.ceil(n*.95)-1]),maxMs:r(sorted[n-1])};
}
async function operation(mode,input,expected){
 // Clone outside timer; in UI the file reader produces the transferred bytes.
 const bytes=Uint8Array.from(input).buffer;
 const started=performance.now(),w=new Worker(wrapper,{workerData:{name:manifest.name}});
 let hello,posted,received,exited=false;
 try{
  const result=await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error("Synthetic worker deadline")),30000);
   const fail=e=>{clearTimeout(timeout);reject(e)};
   w.once("error",fail);w.once("exit",code=>{if(!exited)fail(Error("Premature worker exit "+code))});
   w.on("message",m=>{
    try{
     if(hello===undefined){
      assert.deepEqual(m,{type:"hello",version:manifest.version});hello=performance.now();
      posted=performance.now();w.postMessage({mode,bytes,version:manifest.version,id:1},[bytes]);assert.equal(bytes.byteLength,0);return;
     }
     received=performance.now();assert.equal(m.type,"result");assert.equal(m.version,manifest.version);assert.equal(m.id,1);assert.equal(m.status,"ready");
     assert.ok(m.bytes instanceof ArrayBuffer);assert.deepEqual(Buffer.from(m.bytes),expected);
     clearTimeout(timeout);resolve({startup:hello-started,request:received-posted,total:received-started});
    }catch(e){fail(e)}
   });
  });
  return result;
 }finally{exited=true;await w.terminate();}
}
(async()=>{
 const rows=[];
 for(const corpus of corpora){
  for(const mode of ["encode","decode"]){
   const input=mode==="encode"?corpus.raw:corpus.encoded,expected=mode==="encode"?corpus.encoded:corpus.raw;
   for(let i=0;i<warmups;i++)await operation(mode,input,expected);
   const values=[];
   for(let i=0;i<samples;i++)values.push(await operation(mode,input,expected));
   rows.push({corpus:corpus.name,mode,inputBytes:input.length,outputBytes:expected.length,
    inputSha256:sha(input),outputSha256:sha(expected),
    startup:quantile(values.map(x=>x.startup)),request:quantile(values.map(x=>x.request)),total:quantile(values.map(x=>x.total)),verification:samples+warmups});
  }
 }
 console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model,samples,warmups,
  worker:manifest.name,workerSha256:manifest.hash,wrapperSha256:sha(read("tests/fixtures/node-worker-wrapper.cjs")),
  panelSha256:manifest.panelHash,serviceWorkerSha256:sha(read("sw.js")),rows,
  caveat:"Fresh Node worker each sample. Timers exclude input clone, assertion and termination; startup and message transfer included, no FileReader/DOM/real browser/device or network. p95 nearest rank is max with 12 samples."},null,2));
})().catch(error=>{console.error(error);process.exitCode=1});
