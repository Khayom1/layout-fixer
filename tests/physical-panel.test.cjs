const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
const manifest=require('./fixtures/profile-manifest.json'),bundle=fs.readFileSync(manifest.name,'utf8'),html=fs.readFileSync('index.html','utf8'),data=require('../keyboard_profiles.json');
function fixture(missing=null,writeText=undefined,webCrypto=crypto.webcrypto,withGate=true){
 const events=new Map(), nodes=new Map(), doc={documentElement:{lang:'en'},createElement(){return {value:'',textContent:''}},getElementById(id){if(id===missing)return null;return nodes.get(id)||null;}};
 const make=id=>{let disabled=false;const attrs=new Map();return {id,value:'',textContent:'',hidden:id==='physicalPanel',get disabled(){return disabled},set disabled(value){disabled=value;if(value&&doc.activeElement===this)doc.activeElement=null},setAttribute(k,v){attrs.set(k,String(v))},getAttribute(k){return attrs.get(k)||null},focus(){if(!disabled)doc.activeElement=this},children:[],addEventListener(name,fn){events.set(id+':'+name,fn)},replaceChildren(...all){this.children=all},trigger(name){return events.get(id+':'+name)?.()}}};
 for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],make(m[1]));
 for(const id of ['source','result'])nodes.get(id).value='existing '+id;
 let observed=null;
 const sandbox={crypto:webCrypto,navigator:writeText?{clipboard:{writeText}}:{},document:doc,TextEncoder,TextDecoder,ArrayBuffer,MutationObserver:class{constructor(fn){observed=fn}observe(node,opts){assert.equal(node,doc.documentElement);assert.deepEqual(Array.from(opts.attributeFilter),['lang'])}},window:{addEventListener(n,fn){events.set('window:'+n,fn)}},fetch(){throw Error('network not allowed')},localStorage:{setItem(){throw Error('storage not allowed')},getItem(){throw Error('storage not allowed')}},sessionStorage:{setItem(){throw Error('storage not allowed')},getItem(){throw Error('storage not allowed')}}};
 if(withGate){const a=fs.readFileSync("app.js","utf8"),start=a.indexOf(" const copyFlightKey="),end=a.indexOf(" let copyPageEpoch=",start);if(start>=0&&end>start)vm.runInNewContext(a.slice(start,end),sandbox);}
 vm.runInNewContext(bundle,sandbox);
 return {nodes,events,doc,get:id=>nodes.get('physical'+id),language(value){doc.documentElement.lang=value;observed()},exit(){events.get('window:pagehide')()}};
}
function source(f,text){f.get('Input').value=text;f.get('Input').trigger('input')}
function change(f,name,value){f.get(name).value=value;f.get(name).trigger('change')}
function press(f,name){return f.get(name).trigger('click')}
function custom(id='my-layout',ch='★'){const rows=structuredClone(data.profiles.us.states);rows.base=ch+rows.base.slice(1);return JSON.stringify({version:1,keys:data.keys,profiles:[{id,states:rows}]});}
test('hashed exact bundle and HTML mount; only deliberate preview, main editor untouched',()=>{assert.equal(crypto.createHash('sha256').update(bundle).digest('hex'),manifest.hash);const loaderName=html.match(/<script src="(physical-loader\.[a-f0-9]+\.js)" defer><\/script>/)[1];const loader=fs.readFileSync(loaderName,"utf8");assert.equal(crypto.createHash("sha256").update(loader).digest("hex").slice(0,16),loaderName.split(".")[1]);assert.ok(loader.includes(manifest.name));assert.ok(loader.includes("sha256-"+Buffer.from(manifest.hash,"hex").toString("base64")));const f=fixture();assert.equal(f.get('Panel').hidden,false);assert.equal(f.get('Output').value,'');source(f,'wso-=m');assert.equal(f.get('Output').value,'');change(f,'Caps','off');press(f,'Preview');assert.equal(f.get('Output').value,'қҷҳғӯӣ');assert.equal(f.nodes.get('source').value,'existing source');assert.equal(f.nodes.get('result').value,'existing result');source(f,'new');assert.equal(f.get('Output').value,'');assert.match(f.get('Status').textContent,/Preview again/);});
test('localized controls and preserved output/ambiguity, no auto convert',()=>{const f=fixture();f.get('Json').value=custom();press(f,'Import');change(f,'To','my-layout');source(f,'`');press(f,'Preview');assert.equal(f.get('Output').value,'`');assert.match(f.get('Status').textContent,/1/);for(const l of ['ru','tg','en']){f.language(l);assert.equal(f.get('Output').value,'`');assert.equal(f.get('To').value,'my-layout');assert.match(f.get('Status').textContent,/1/)}f.language('tg');assert.equal(f.get('Preview').textContent,'Пешнамоиш');assert.ok(f.get('From').children.some(n=>n.value==='ru'&&n.textContent.includes('Русӣ')));});
test('validated custom import, invalid import retains previous mapping but clears stale preview',()=>{const f=fixture();f.get('Json').value=custom();press(f,'Import');assert.equal(f.get('Json').value,'');change(f,'To','my-layout');change(f,'Caps','off');source(f,'`');press(f,'Preview');assert.equal(f.get('Output').value,'★');f.get('Json').value=custom('new-layout','\u1c89');press(f,'Import');assert.equal(f.get('Output').value,'');assert.equal(f.get('To').value,'my-layout');assert.match(f.get('ImportStatus').textContent,/Previous layouts retained/);press(f,'Preview');assert.equal(f.get('Output').value,'★');press(f,'Remove');assert.equal(f.get('Output').value,'');assert.ok(!f.get('To').children.some(n=>n.value==='my-layout'));assert.equal(f.get('Json').value,'');});
test('bounded text/import, explicit resets and no hidden persistence',()=>{const f=fixture();source(f,'😀'.repeat(16384));press(f,'Preview');assert.equal(f.get('Output').value.length,32768);source(f,'😀'.repeat(16385));press(f,'Preview');assert.equal(f.get('Output').value,'');assert.match(f.get('Status').textContent,/exceeds/);f.get('Json').value=' '.repeat(65537);press(f,'Import');assert.match(f.get('ImportStatus').textContent,/oversized/);press(f,'Clear');assert.equal(f.get('Input').value,'');assert.equal(f.get('Json').value,'');f.get('Json').value=custom('off');press(f,'Import');f.language('ru');assert.equal(f.get('Caps').children.find(n=>n.value==='off').textContent,'Выкл.');f.exit();assert.ok(!f.get('To').children.some(n=>n.value==='off'));assert.equal(f.get('Input').value,'');});
test('missing mounted control leaves panel hidden and legacy editor unaffected',()=>{const f=fixture('physicalJson');assert.equal(f.get('Panel').hidden,true);assert.equal(f.nodes.get('source').value,'existing source')});
function bytesOf(text){return new TextEncoder().encode(text).buffer}
function chooseFile(f,file){f.get('ProfileFile').files=file?[file]:[];return f.get('ProfileFile').trigger('change')}
function fileOf(text){const bytes=bytesOf(text);return{size:bytes.byteLength,arrayBuffer:async()=>bytes}}
test('strict local JSON file staging requires explicit import and duplicate rejection preserves prior profile',async()=>{
 const f=fixture();await chooseFile(f,fileOf(custom()));assert.equal(f.get('Json').value,custom());assert.ok(!f.get('To').children.some(n=>n.value==='my-layout'));assert.match(f.get('ImportStatus').textContent,/loaded/);
 press(f,'Import');change(f,'To','my-layout');change(f,'Caps','off');source(f,'`');press(f,'Preview');assert.equal(f.get('Output').value,'★');
 await chooseFile(f,fileOf(custom('new-layout').replace('"version":1','"ver\\u0073ion":2,"version":1')));press(f,'Import');
 assert.equal(f.get('Output').value,'');assert.equal(f.get('To').value,'my-layout');assert.match(f.get('ImportStatus').textContent,/duplicate fields/);press(f,'Preview');assert.equal(f.get('Output').value,'★');
});
test('profile file size, malformed UTF-8, raw BOM and read failure never overwrite active import',async()=>{
 const f=fixture();f.get('Json').value=custom();press(f,'Import');change(f,'To','my-layout');source(f,'`');change(f,'Caps','off');press(f,'Preview');
 const stale=f.get('Json').value;let reads=0;
 await chooseFile(f,{size:65537,arrayBuffer:async()=>{reads++;return bytesOf('')}});assert.equal(reads,0);
 await chooseFile(f,{size:1,arrayBuffer:async()=>new ArrayBuffer(65537)});assert.match(f.get('ImportStatus').textContent,/exceeds/);
 await chooseFile(f,{size:1,arrayBuffer:async()=>Uint8Array.from([255]).buffer});assert.match(f.get('ImportStatus').textContent,/UTF-8/);assert.equal(f.get('Json').value,stale);assert.equal(f.get('Output').value,'★');
 await chooseFile(f,{size:3,arrayBuffer:async()=>{throw Error('synthetic failure')}});assert.match(f.get('ImportStatus').textContent,/Could not read/);
 await chooseFile(f,fileOf('\ufeff'+custom('other')));assert.equal(f.get('Json').value[0],'\ufeff');press(f,'Import');assert.equal(f.get('To').value,'my-layout');assert.match(f.get('ImportStatus').textContent,/Invalid/);
 const exact=custom('another')+' '.repeat(65536-Buffer.byteLength(custom('another')));await chooseFile(f,fileOf(exact));assert.equal(f.get('Json').value,exact);press(f,'Import');assert.ok(f.get('To').children.some(n=>n.value==='another'));
});
test('late file cannot overwrite newer typed JSON, new selection, clear or page exit',async()=>{
 const f=fixture();let resolve;
 const p=chooseFile(f,{size:10,arrayBuffer:()=>new Promise(r=>resolve=r)});assert.equal(f.get('Import').disabled,true);press(f,'Import');assert.ok(!f.get('To').children.some(n=>n.value==='my-layout'));
 f.get('Json').value=custom('typed');f.get('Json').trigger('input');assert.equal(f.get('Import').disabled,false);resolve(bytesOf(custom('stale')));await p;assert.equal(f.get('Json').value,custom('typed'));press(f,'Import');assert.ok(f.get('To').children.some(n=>n.value==='typed'));
 let old;const q=chooseFile(f,{size:10,arrayBuffer:()=>new Promise(r=>old=r)});await chooseFile(f,fileOf(custom('newer')));old(bytesOf(custom('old')));await q;assert.equal(f.get('Json').value,custom('newer'));
 for(const clear of [()=>press(f,'Clear'),()=>f.exit()]){let late;const r=chooseFile(f,{size:8,arrayBuffer:()=>new Promise(r=>late=r)});clear();late(bytesOf(custom('late')));await r;assert.equal(f.get('Json').value,'');assert.equal(f.get('Import').disabled,false);}
});

test('explicit copy uses exact current preview only and leaves editor/history unchanged',async()=>{
 const writes=[],f=fixture(null,async value=>writes.push(value));assert.equal(f.get('Copy').getAttribute('aria-disabled'),'true');await press(f,'Copy');assert.deepEqual(writes,[]);
 source(f,'wso-=m');change(f,'Caps','off');press(f,'Preview');assert.equal(f.get('Copy').getAttribute('aria-disabled'),'false');await press(f,'Copy');assert.deepEqual(writes,['қҷҳғӯӣ']);assert.equal(f.get('CopyStatus').textContent,'Preview copied.');
 assert.equal(f.nodes.get('source').value,'existing source');assert.equal(f.nodes.get('result').value,'existing result');assert.match(f.get('Status').textContent,/Preview ready/);
 source(f,'new');assert.equal(f.get('Copy').getAttribute('aria-disabled'),'true');await press(f,'Copy');assert.equal(writes.length,1);
});
test('copy denial or unavailable clipboard never reports success, retained output manual fallback',async()=>{
 for(const writer of [undefined,async()=>{throw Error('NotAllowedError')}]){const f=fixture(null,writer);source(f,'wso-=m');change(f,'Caps','off');press(f,'Preview');await press(f,'Copy');assert.equal(f.get('Output').value,'қҷҳғӯӣ');assert.match(f.get('CopyStatus').textContent,/Could not copy/);assert.equal(f.get('Copy').getAttribute('aria-disabled'),'false');}
});
test('pending write cannot overlap or attach a stale success after edit/new preview',async()=>{
 let resolve;const writes=[],f=fixture(null,value=>{writes.push(value);return new Promise(r=>resolve=r)});
 source(f,'wso-=m');change(f,'Caps','off');press(f,'Preview');const old=press(f,'Copy');
 assert.equal(f.get('Copy').getAttribute('aria-disabled'),'true');await press(f,'Copy');assert.equal(writes.length,1);
 source(f,'abc');press(f,'Preview');const replacement=f.get('Output').value;assert.notEqual(replacement,writes[0]);
 assert.equal(f.get('Copy').getAttribute('aria-disabled'),'true');assert.match(f.get('CopyStatus').textContent,/earlier copy request/);
 await press(f,'Copy');assert.equal(writes.length,1);resolve();await old;assert.equal(f.get('CopyStatus').textContent,'');assert.equal(f.get('Copy').getAttribute('aria-disabled'),'false');
 const next=press(f,'Copy');assert.equal(writes[1],replacement);resolve();await next;assert.equal(f.get('CopyStatus').textContent,'Preview copied.');
});
test('ambiguous preview warning survives localized copy success; pagehide clears output and stale status',async()=>{
 let resolve;const f=fixture(null,()=>new Promise(r=>resolve=r));f.get('Json').value=custom();press(f,'Import');change(f,'To','my-layout');source(f,'`');press(f,'Preview');
 assert.match(f.get('Status').textContent,/Ambiguous/);const p=press(f,'Copy');f.language('ru');assert.match(f.get('CopyStatus').textContent,/Копирование/);resolve();await p;assert.match(f.get('Status').textContent,/неоднозначных/);assert.equal(f.get('CopyStatus').textContent,'Предпросмотр скопирован.');
 const q=press(f,'Copy');f.exit();resolve();await q;assert.equal(f.get('Output').value,'');assert.equal(f.get('CopyStatus').textContent,'');assert.equal(f.get('Copy').getAttribute('aria-disabled'),'true');
});

test('keyboard copy retains focus while pending, then invalidated and resolved',async()=>{
 let resolve,writes=0;const f=fixture(null,()=>{writes++;return new Promise(r=>resolve=r)});
 source(f,'wso-=m');change(f,'Caps','off');press(f,'Preview');
 f.get('Copy').focus();assert.equal(f.doc.activeElement,f.get('Copy'));
 const p=press(f,'Copy');assert.equal(f.doc.activeElement,f.get('Copy'));
 assert.equal(f.get('Copy').getAttribute('aria-disabled'),'true');
 await press(f,'Copy');assert.equal(writes,1);
 source(f,'new');resolve();await p;
 assert.equal(f.doc.activeElement,f.get('Copy'));assert.equal(f.get('Copy').getAttribute('aria-disabled'),'true');assert.equal(f.get('CopyStatus').textContent,'');
});
test('copy denial or completion never steals focus from another control',async()=>{
 let reject;const f=fixture(null,()=>new Promise((_,r)=>reject=r));
 source(f,'wso-=m');change(f,'Caps','off');press(f,'Preview');f.get('Copy').focus();
 const p=press(f,'Copy');f.get('Input').focus();reject(new Error('denied'));await p;
 assert.equal(f.doc.activeElement,f.get('Input'));assert.equal(f.get('Copy').getAttribute('aria-disabled'),'false');
 assert.match(f.get('CopyStatus').textContent,/Could not copy/);assert.equal(f.get('Output').value,'қҷҳғӯӣ');
});

test('explicit fingerprint matches standalone engine; no document action or clipboard',async()=>{
 const f=fixture();source(f,'synthetic private text');change(f,'Caps','off');
 assert.equal(f.get('FingerprintValue').value,'');await press(f,'Fingerprint');
 const expected=await require('../layout_fixer_profiles.js').createProfileConverter(data).fingerprint('us','tg','off');
 assert.equal(f.get('FingerprintValue').value,expected.sha256);assert.equal(f.get('Output').value,'');
 assert.equal(f.nodes.get('source').value,'existing source');assert.equal(f.nodes.get('result').value,'existing result');
 assert.match(f.get('FingerprintStatus').textContent,/Share only intentionally/);
 for(const locale of ['ru','tg','en']){f.language(locale);assert.equal(f.get('FingerprintValue').value,expected.sha256);assert.ok(f.get('FingerprintStatus').textContent.length>0);}
 assert.match(html,/id="physicalFingerprintValue" readonly/);
});
test('pending fingerprint invalidated on A-B-A selection; new owner wins',async()=>{
 const pending=[];const f=fixture(null,undefined,{subtle:{digest:(alg,bytes)=>new Promise(resolve=>pending.push(()=>crypto.webcrypto.subtle.digest(alg,bytes).then(resolve)))}});
 const old=press(f,'Fingerprint');assert.equal(f.get('Fingerprint').getAttribute('aria-disabled'),'true');await press(f,'Fingerprint');assert.equal(pending.length,1);
 change(f,'To','ru');change(f,'To','tg');
 const current=press(f,'Fingerprint');assert.equal(pending.length,2);pending[1]();await current;
 const value=f.get('FingerprintValue').value;assert.match(value,/^[0-9a-f]{64}$/);pending[0]();await old;assert.equal(f.get('FingerprintValue').value,value);
});
test('clear, pagehide and custom replacement invalidate pending digest; no stale disclosure',async()=>{
 for(const reset of [f=>press(f,'Clear'),f=>f.exit(),f=>{f.get('Json').value=custom();press(f,'Import');}]){
  let finish;const f=fixture(null,undefined,{subtle:{digest:(alg,bytes)=>new Promise(resolve=>finish=()=>crypto.webcrypto.subtle.digest(alg,bytes).then(resolve))}});
  const p=press(f,'Fingerprint');reset(f);finish();await p;assert.equal(f.get('FingerprintValue').value,'');assert.equal(f.get('FingerprintStatus').textContent,'');
 }
});
test('unavailable WebCrypto fails closed without breaking preview',async()=>{
 const f=fixture(null,undefined,null);await press(f,'Fingerprint');assert.equal(f.get('FingerprintValue').value,'');assert.match(f.get('FingerprintStatus').textContent,/unavailable/);
 source(f,'wso-=m');change(f,'Caps','off');press(f,'Preview');assert.equal(f.get('Output').value,'қҷҳғӯӣ');
});

test('explicit mapping inspection reports real configuration counts, never reads/replaces editor text',()=>{
 const f=fixture();assert.equal(f.get('InspectStatus').textContent,'');
 f.get('Input').value='synthetic private 😀';press(f,'Inspect');
 const message=f.get('InspectStatus').textContent;
 assert.match(message,/Source glyphs: 94/);assert.match(message,/Ambiguous: 20/);assert.match(message,/Reverse mismatches: 5/);assert.match(message,/Reverse-only risks: 53/);
 assert.doesNotMatch(message,/synthetic private/);assert.equal(f.get('Output').value,'');assert.equal(f.nodes.get('source').value,'existing source');
 for(const locale of ['ru','tg','en']){f.language(locale);assert.match(f.get('InspectStatus').textContent,/94/);assert.match(f.get('InspectStatus').textContent,/53/);}
 change(f,'Caps','off');assert.equal(f.get('InspectStatus').textContent,'');press(f,'Inspect');assert.match(f.get('InspectStatus').textContent,/Ambiguous: 0/);assert.match(f.get('InspectStatus').textContent,/Reverse-only risks: 71/);
});
test('inspection invalidates on changed input, same profile ID replacement, clear and exit',()=>{
 for(const reset of [f=>source(f,'new'),f=>{f.get('Json').value=custom();press(f,'Import');},f=>press(f,'Clear'),f=>f.exit()]){
  const f=fixture();f.get('Json').value=custom();press(f,'Import');change(f,'To','my-layout');press(f,'Inspect');assert.notEqual(f.get('InspectStatus').textContent,'');
  reset(f);assert.equal(f.get('InspectStatus').textContent,'');
 }
});

test("physical copy rejects shared editor owner without queuing and fails closed without coordinator",async()=>{
 const writes=[],f=fixture(null,async v=>writes.push(v));source(f,"w");change(f,"Caps","off");press(f,"Preview");
 const gate=f.doc[Symbol.for("layout-fixer.clipboard-flight-v1")],owner=gate.claim();
 await press(f,"Copy");assert.deepEqual(writes,[]);assert.match(f.get("CopyStatus").textContent,/earlier copy request/);
 gate.release(owner);await press(f,"Copy");assert.deepEqual(writes,["қ"]);
 const missing=fixture(null,async v=>writes.push(v),crypto.webcrypto,false);source(missing,"w");change(missing,"Caps","off");press(missing,"Preview");await press(missing,"Copy");assert.deepEqual(writes,["қ"]);assert.match(missing.get("CopyStatus").textContent,/Could not copy/);
});

test("without the document coordinator physical copy never writes",async()=>{
 const writes=[],f=fixture(null,async v=>writes.push(v),crypto.webcrypto,false);
 source(f,"w");change(f,"Caps","off");press(f,"Preview");await press(f,"Copy");
 assert.deepEqual(writes,[]);assert.match(f.get("CopyStatus").textContent,/Could not copy/);
});
