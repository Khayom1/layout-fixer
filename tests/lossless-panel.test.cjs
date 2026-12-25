const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),{Worker}=require("node:worker_threads");
const manifest=require("./fixtures/panel-manifest.json"),html=fs.readFileSync("index.html","utf8"),script=fs.readFileSync(manifest.panelName,"utf8");
function fixture(protocol="https:"){
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
 const nodes=new Map(ids.filter(x=>x.startsWith("lossless")).map(id=>[id,{id,handlers:{},textContent:"",value:"",disabled:false,open:false,hidden:true,addEventListener(n,f){this.handlers[n]=f;}}]));
 let active=null;
 for(const el of nodes.values()){
  let disabled=el.disabled;
  Object.defineProperty(el,"disabled",{get:()=>disabled,set(v){disabled=v;if(v&&active===el)active=null;}});
  el.focus=()=>{if(!el.disabled)active=el;};
 }
 const downloads=[],urls=new Map(),revoked=[],workers=[],events={},mutations=[];
 let currentId=0;
 const doc={get activeElement(){return active;},documentElement:{lang:"en"},getElementById:id=>nodes.get(id),body:{appendChild(){}},createElement(){return {click(){downloads.push({name:this.download,blob:urls.get(this.href)});},remove(){}};}};
 class URLMock extends URL{static createObjectURL(blob){const u="blob:fake/"+ ++currentId;urls.set(u,blob);return u;}static revokeObjectURL(u){revoked.push(u);urls.delete(u);}}
 class Reader{constructor(){this.readyState=0;}readAsArrayBuffer(file){this.readyState=1;file.arrayBuffer().then(bytes=>{if(this.readyState!==1)return;this.readyState=2;this.result=bytes;this.onload?.();},()=>this.onerror?.());}abort(){this.readyState=2;this.onabort?.();}}
 class WorkerMock{constructor(url){assert.equal(new URL(url).origin,"https://layout.invalid");assert.equal(new URL(url).pathname,"/layout-fixer/"+manifest.name);
  const w=new Worker(require.resolve("./fixtures/node-worker-wrapper.cjs"),{workerData:{name:manifest.name}});workers.push(w);this.worker=w;w.on("message",data=>this.onmessage?.({data}));w.on("error",e=>this.onerror?.(e));}
  postMessage(data,transfer){this.worker.postMessage(data,transfer);}terminate(){return this.worker.terminate();}}
 class Observer{constructor(fn){mutations.push(fn);}observe(){}}
 const window={document:doc,Worker:WorkerMock,FileReader:Reader,location:{protocol,href:protocol+"//layout.invalid/layout-fixer/index.html"},URL:URLMock,MutationObserver:Observer,addEventListener(n,f){events[n]=f;},setTimeout,clearTimeout};
 const env={window,document:doc,URL:URLMock,FileReader:Reader,Blob,ArrayBuffer,setTimeout,clearTimeout,console};
 vm.runInNewContext(script,env);
 const n=id=>nodes.get("lossless"+id),fire=(id,e)=>n(id).handlers[e]({target:n(id)});
 async function waitReady(){for(let j=0;j<300&&n("Download").disabled;j++)await new Promise(r=>setTimeout(r,10));assert.equal(n("Download").disabled,false);}
 return {n,fire,active:()=>active,workers,events,urls,downloads,revoked,waitReady,setLang(lang){doc.documentElement.lang=lang;mutations.forEach(fn=>fn());}};
}
test("actual rebuilt browser-shaped bundle + worker uses explicit file UI, language and byte-exact output",async()=>{
 const f=fixture(),n=f.n;assert.equal(n("Panel").hidden,false);assert.equal(f.workers.length,0);
 n("Panel").open=true;f.fire("Panel","toggle");
 const input=Buffer.from("\ufeffҒӯ\r\n😀~и\u0304","utf8");
 n("File").files=[new Blob([input])];f.fire("File","change");assert.equal(f.workers.length,0);
 f.setLang("tg");assert.match(n("Start").textContent,/табдил/);
 f.fire("Start","click");await f.waitReady();assert.equal(f.downloads.length,0);f.fire("Download","click");
 assert.equal(f.downloads[0].name,"layout-fixer.lf-tj1");const encoded=f.downloads[0].blob;
 n("Mode").value="decode";f.fire("Mode","change");assert.equal(n("Download").disabled,true);
 n("File").files=[encoded];f.fire("File","change");f.fire("Start","click");await f.waitReady();
 f.fire("Download","click");assert.equal(f.downloads.at(-1).name,"layout-fixer.txt");assert.deepEqual(Buffer.from(await f.downloads.at(-1).blob.arrayBuffer()),input);
 n("Panel").open=false;f.fire("Panel","toggle");assert.equal(n("Download").disabled,true);
 f.events.pagehide();assert.equal(f.urls.size,0);assert.equal(f.revoked.length,2);await Promise.all(f.workers.map(w=>w.terminate()));
});
test("explicit zero output and bounded download URLs, pagehide cleanup and no silent fallback under file protocol",async()=>{
 const f=fixture();const n=f.n;n("Panel").open=true;f.fire("Panel","toggle");
 n("Mode").value="decode";f.fire("Mode","change");n("File").files=[new Blob(["LF-TJ1:"])];f.fire("File","change");f.fire("Start","click");await f.waitReady();
 for(let i=0;i<5;i++)f.fire("Download","click");
 assert.equal(f.downloads.length,4);assert.equal(f.urls.size,4);assert.equal(f.downloads[0].blob.size,0);assert.match(n("Status").textContent,/Wait/);
 f.events.pagehide();assert.equal(f.urls.size,0);assert.equal(n("Download").disabled,true);await Promise.all(f.workers.map(w=>w.terminate()));
 const local=fixture("file:");assert.equal(local.n("Start").disabled,true);assert.equal(local.n("File").disabled,true);assert.equal(local.workers.length,0);assert.match(local.n("Status").textContent,/served app/);
});
test("rebundled optimized codec through mounted panel and real Worker round-trips maximum file",async()=>{
 const f=fixture(),n=f.n;const original=Buffer.from("~".repeat(2*1024*1024));
 n("Panel").open=true;f.fire("Panel","toggle");n("File").files=[new Blob([original])];f.fire("File","change");f.fire("Start","click");await f.waitReady();f.fire("Download","click");
 const encoded=f.downloads[0].blob;assert.equal(encoded.size,6291463);
 n("Mode").value="decode";f.fire("Mode","change");n("File").files=[encoded];f.fire("File","change");f.fire("Start","click");await f.waitReady();f.fire("Download","click");
 assert.deepEqual(Buffer.from(await f.downloads[1].blob.arrayBuffer()),original);
 f.events.pagehide();assert.equal(f.urls.size,0);await Promise.all(f.workers.map(w=>w.terminate()));
});

test("keyboard start and cancel retain focus on a meaningful enabled control; async result never steals focus",async()=>{
 const f=fixture(),n=f.n;n("Panel").open=true;f.fire("Panel","toggle");
 let resolve;
 n("File").files=[{size:1,arrayBuffer:()=>new Promise(r=>resolve=r)}];f.fire("File","change");
 n("Start").focus();f.fire("Start","click");assert.equal(f.active(),n("Clear"));
 f.fire("Clear","click");assert.equal(f.active(),n("File"));assert.equal(n("Download").disabled,true);
 resolve(Uint8Array.of(65).buffer);await new Promise(r=>setTimeout(r,20));assert.equal(f.workers.length,0);
 n("File").files=[new Blob(["A"])];f.fire("File","change");n("Start").focus();f.fire("Start","click");
 assert.equal(f.active(),n("Clear"));n("Mode").focus();await f.waitReady();
 assert.equal(f.active(),n("Mode"));f.events.pagehide();
 await Promise.all(f.workers.map(w=>w.terminate()));
});
test("download backpressure remains localized through language switch until explicit retry or invalidation",async()=>{
 const f=fixture(),n=f.n;n("Panel").open=true;f.fire("Panel","toggle");
 n("File").files=[new Blob(["A"])];f.fire("File","change");f.fire("Start","click");await f.waitReady();
 for(let i=0;i<5;i++)f.fire("Download","click");
 assert.match(n("Status").textContent,/Wait/);f.setLang("ru");assert.match(n("Status").textContent,/Подождите/);
 f.setLang("tg");assert.match(n("Status").textContent,/интизор/);
 n("File").files=[new Blob(["B"])];f.fire("File","change");assert.match(n("Status").textContent,/Файл интихоб шуд/);
 f.events.pagehide();await Promise.all(f.workers.map(w=>w.terminate()));
});

test("same ordinary editor fixture restores original BOM and mixed newlines through lossless file panel",async()=>{
 const f=fixture(),n=f.n,original=Buffer.from("\ufeffруддщ\r\nцщкдв\rеуые\n😀~");
 try{
  n("Panel").open=true;f.fire("Panel","toggle");n("File").files=[new Blob([original])];f.fire("File","change");
  f.fire("Start","click");await f.waitReady();assert.equal(f.downloads.length,0);f.fire("Download","click");
  const encoded=f.downloads[0].blob;
  assert.deepEqual(Buffer.from(await encoded.arrayBuffer()),Buffer.from("LF-TJ1:\ufeffhello\r\nworld\rtest\n😀~!~"));
  n("Mode").value="decode";f.fire("Mode","change");n("File").files=[encoded];f.fire("File","change");
  f.fire("Start","click");await f.waitReady();assert.equal(f.downloads.length,1);f.fire("Download","click");
  assert.deepEqual(Buffer.from(await f.downloads[1].blob.arrayBuffer()),original);
 }finally{f.events.pagehide();await Promise.all(f.workers.map(w=>w.terminate()));}
});
