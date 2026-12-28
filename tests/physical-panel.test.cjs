const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
const manifest=require('./fixtures/profile-manifest.json'),bundle=fs.readFileSync(manifest.name,'utf8'),html=fs.readFileSync('index.html','utf8'),data=require('../keyboard_profiles.json');
function fixture(missing=null,writeText=undefined,webCrypto=crypto.webcrypto,withGate=true){
 const events=new Map(), nodes=new Map(), doc={hidden:false,body:{},documentElement:{lang:'en'},addEventListener(n,fn){events.set('document:'+n,fn)},createElement(tag){return {tag,value:'',textContent:'',children:[],setAttribute(k,v){this[k]=v},append(...all){this.children.push(...all)}}},getElementById(id){if(id===missing)return null;return nodes.get(id)||null;}};
 const make=id=>{let disabled=false;const attrs=new Map(),ownEvents=new Map();return {id,value:'',textContent:'',hidden:id==='physicalPanel',get disabled(){return disabled},set disabled(value){disabled=value;if(value&&doc.activeElement===this)doc.activeElement=null},setAttribute(k,v){attrs.set(k,String(v))},getAttribute(k){return attrs.get(k)||null},focus(){if(!disabled)doc.activeElement=this},children:[],addEventListener(name,fn){ownEvents.set(name,fn);events.set(id+':'+name,fn)},replaceChildren(...all){this.children=all},cloneNode(){return make(id)},replaceWith(next){if(nodes.get(id)!==this)throw Error('detached');nodes.set(id,next);if(doc.activeElement===this)doc.activeElement=doc.body;},trigger(name,event){return ownEvents.get(name)?.(event||{preventDefault(){}})}}};
 for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],make(m[1]));
 for(const id of ['source','result'])nodes.get(id).value='existing '+id;
 let observed=null;
 const sandbox={crypto:webCrypto,navigator:writeText?{clipboard:{writeText}}:{},document:doc,TextEncoder,TextDecoder,ArrayBuffer,MutationObserver:class{constructor(fn){observed=fn}observe(node,opts){assert.equal(node,doc.documentElement);assert.deepEqual(Array.from(opts.attributeFilter),['lang'])}},window:{addEventListener(n,fn){events.set('window:'+n,fn)}},fetch(){throw Error('network not allowed')},localStorage:{setItem(){throw Error('storage not allowed')},getItem(){throw Error('storage not allowed')}},sessionStorage:{setItem(){throw Error('storage not allowed')},getItem(){throw Error('storage not allowed')}}};
 if(withGate){const a=fs.readFileSync("app.js","utf8"),start=a.indexOf(" const copyFlightKey="),end=a.indexOf(" let copyPageEpoch=",start);if(start>=0&&end>start)vm.runInNewContext(a.slice(start,end),sandbox);}
 vm.runInNewContext(bundle,sandbox);
 return {nodes,events,doc,get:id=>nodes.get('physical'+id),language(value){doc.documentElement.lang=value;observed()},exit(){events.get('window:pagehide')()},show(){events.get('window:pageshow')?.()},hidden(value){doc.hidden=value;events.get('document:visibilitychange')?.()}};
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
function chooseFile(f,file){const chooser=f.get('ProfileFile');chooser.trigger('click');chooser.files=file?[file]:[];return chooser.trigger('change')}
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
test('pending fingerprint invalidated on A-B-A selection; fresh owner waits for old exact flight',async()=>{
 const pending=[];const f=fixture(null,undefined,{subtle:{digest:(alg,bytes)=>new Promise(resolve=>pending.push(()=>crypto.webcrypto.subtle.digest(alg,bytes).then(resolve)))}});
 const old=press(f,'Fingerprint');assert.equal(f.get('Fingerprint').getAttribute('aria-disabled'),'true');await press(f,'Fingerprint');assert.equal(pending.length,1);
 change(f,'To','ru');change(f,'To','tg');
 await press(f,'Fingerprint');assert.equal(pending.length,1);pending[0]();await old;assert.equal(f.get('FingerprintValue').value,'');
 const current=press(f,'Fingerprint');assert.equal(pending.length,2);pending[1]();await current;
 const value=f.get('FingerprintValue').value;assert.match(value,/^[0-9a-f]{64}$/);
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

for(const id of ['source','physicalInput','physicalJson']) test('editable literal input '+id+' requests no correction or capitalization without suppressing the text keyboard',()=>{
  const tag=html.match(new RegExp('<textarea id="'+id+'"[^>]*>'))?.[0];
  assert.ok(tag,id);
  for(const attr of ['spellcheck="false"','autocorrect="off"','autocapitalize="off"','autocomplete="off"']) assert.ok(tag.includes(attr),id+' '+attr);
  assert.doesNotMatch(tag,/\b(?:readonly|disabled|inputmode)\b/);
  assert.match(html,new RegExp('<label[^>]*for="'+id+'"'));
});
test('physical preview preserves deliberate uppercase and lowercase input',()=>{
 const f=fixture();change(f,'Caps','off');
 for(const [input,output] of [['wso-=m','қҷҳғӯӣ'],['Wso-=m','Қҷҳғӯӣ']]){
  source(f,input);assert.equal(f.get('Output').value,'');
  press(f,'Preview');assert.equal(f.get('Input').value,input);
  assert.equal(f.get('Output').value,output);
 }
});


test('physical input composition invalidates preview and blocks explicit conversion until finished',()=>{
 const f=fixture();change(f,'Caps','off');source(f,'wso-=m');press(f,'Preview');
 assert.equal(f.get('Output').value,'қҷҳғӯӣ');
 f.get('Input').trigger('compositionstart');
 assert.equal(f.get('Output').value,'');assert.equal(f.get('Preview').disabled,true);
 f.get('Input').value='Wso-=m';f.get('Input').trigger('input',{isComposing:true});
 press(f,'Preview');assert.equal(f.get('Input').value,'Wso-=m');assert.equal(f.get('Output').value,'');
 f.get('Input').trigger('compositionend');assert.equal(f.get('Preview').disabled,false);
 assert.equal(f.get('Output').value,'');press(f,'Preview');assert.equal(f.get('Output').value,'Қҷҳғӯӣ');
});
test('JSON composition cancels pending file read before an input event and blocks import and file staging',async()=>{
 const f=fixture();let resolve;
 const pending=chooseFile(f,{size:10,arrayBuffer:()=>new Promise(r=>resolve=r)});
 f.get('Json').value=custom('during-ime');f.get('Json').trigger('compositionstart');
 assert.equal(f.get('Import').disabled,true);assert.equal(f.get('ProfileFile').disabled,true);
 press(f,'Import');assert.equal(f.get('Json').value,custom('during-ime'));
 let reads=0;await chooseFile(f,{size:10,async arrayBuffer(){reads++;return bytesOf(custom('other'));}});assert.equal(reads,0);
 resolve(bytesOf(custom('late')));await pending;assert.equal(f.get('Json').value,custom('during-ime'));
 f.get('Json').trigger('compositionend');
 assert.equal(f.get('Import').disabled,false);assert.equal(f.get('ProfileFile').disabled,false);
 assert.ok(!f.get('To').children.some(n=>n.value==='during-ime'));
 press(f,'Import');assert.ok(f.get('To').children.some(n=>n.value==='during-ime'));
});
test('composition blocks destructive clear/remove; page exit resets flags and drafts',()=>{
 const f=fixture();f.get('Json').value=custom('kept');press(f,'Import');
 f.get('Json').value=custom('not-yet');f.get('Json').trigger('compositionstart');
 press(f,'Remove');press(f,'Clear');
 assert.equal(f.get('Json').value,custom('not-yet'));assert.ok(f.get('To').children.some(n=>n.value==='kept'));
 f.exit();assert.equal(f.get('Json').value,'');assert.equal(f.get('Import').disabled,false);
 assert.ok(!f.get('To').children.some(n=>n.value==='kept'));
});

test('missing composition end recovers on explicit final input, not an intermediate or generic event',()=>{
 const f=fixture();change(f,'Caps','off');f.get('Input').value='wso-=m';
 f.get('Input').trigger('input',{isComposing:false,inputType:'insertCompositionText'});
 f.get('Input').trigger('input',{});press(f,'Preview');assert.equal(f.get('Output').value,'');
 f.get('Input').trigger('input',{isComposing:false,inputType:'insertText'});
 assert.equal(f.get('Preview').disabled,false);press(f,'Preview');assert.equal(f.get('Output').value,'қҷҳғӯӣ');
 f.get('Json').value=custom('after-final');f.get('Json').trigger('input',{isComposing:true});
 f.get('Json').trigger('input',{});press(f,'Import');assert.ok(!f.get('To').children.some(n=>n.value==='after-final'));
 f.get('Json').trigger('input',{isComposing:false,inputType:'insertText'});assert.equal(f.get('Import').disabled,false);
 press(f,'Import');assert.ok(f.get('To').children.some(n=>n.value==='after-final'));
});

test('only an explicit current native input selection is admitted once; unarmed or detached changes are inert',async()=>{
 const f=fixture();let reads=0;
 const file={size:5,async arrayBuffer(){reads++;return bytesOf(custom('fresh'));}};
 const unarmed=f.get('ProfileFile');unarmed.files=[file];await unarmed.trigger('change');
 assert.equal(reads,0);assert.equal(f.get('Json').value,'');
 const initial=f.get('ProfileFile');assert.notEqual(unarmed,initial);initial.focus();initial.trigger('click');initial.files=[file];await initial.trigger('change');
 assert.equal(reads,1);assert.equal(f.get('Json').value,custom('fresh'));
 const current=f.get('ProfileFile');assert.notEqual(initial,current);assert.equal(f.doc.activeElement,current);
 current.trigger('click');initial.files=[file];await initial.trigger('change');assert.equal(reads,1);
 current.files=[file];await current.trigger('change');assert.equal(reads,2);
});
test('selection scope is retired on JSON edits, cancel, a repeated open and pagehide',async()=>{
 const f=fixture();let reads=0;
 const file={size:5,async arrayBuffer(){reads++;return bytesOf(custom('stale'));}};
 for(const revoke of [()=>{f.get('Json').value='typed';f.get('Json').trigger('input');},()=>f.get('ProfileFile').trigger('cancel'),()=>f.get('ProfileFile').trigger('click'),()=>{f.exit();f.show();}]){
  const old=f.get('ProfileFile');old.trigger('click');revoke();const fresh=f.get('ProfileFile');
  assert.notEqual(old,fresh);fresh.trigger('click');
  old.files=[file];await old.trigger('change');assert.equal(reads,0);
  fresh.trigger('cancel');
 }
 await chooseFile(f,file);assert.equal(reads,1);
});
test('hidden page cannot start or receive a selection, and a hidden pending read never stages',async()=>{
 const f=fixture();let reads=0;
 const file={size:5,async arrayBuffer(){reads++;return bytesOf(custom('hidden'));}};
 f.hidden(true);await chooseFile(f,file);assert.equal(reads,0);
 f.hidden(false);
 let old=f.get('ProfileFile');old.trigger('click');f.hidden(true);old.files=[file];await old.trigger('change');assert.equal(reads,0);
 f.hidden(false);let release;const pending=chooseFile(f,{size:5,arrayBuffer:()=>new Promise(r=>release=r)});
 f.hidden(true);f.hidden(false);release(bytesOf(custom('late')));await pending;assert.equal(f.get('Json').value,'');
 // A legitimate picker may temporarily hide the page; admission is allowed
 // when its result arrives after the same page becomes visible again.
 old=f.get('ProfileFile');old.trigger('click');f.hidden(true);f.hidden(false);old.files=[file];await old.trigger('change');
 assert.equal(reads,1);assert.equal(f.get('Json').value,custom('hidden'));
});

test('hidden physical copy admits no write; visibility restoration enables only a fresh action',async()=>{
 const writes=[],f=fixture(null,async value=>writes.push(value));
 source(f,'wso-=m');change(f,'Caps','off');press(f,'Preview');f.get('Copy').focus();
 f.hidden(true);
 assert.equal(f.get('Copy').getAttribute('aria-disabled'),'true');
 await press(f,'Copy');assert.deepEqual(writes,[]);
 f.hidden(false);assert.equal(f.get('Copy').getAttribute('aria-disabled'),'false');
 assert.equal(f.doc.activeElement,f.get('Copy'));
 await press(f,'Copy');assert.deepEqual(writes,['қҷҳғӯӣ']);
});
test('hidden-visible ABA revokes physical clipboard feedback but holds exact shared flight',async()=>{
 for(const outcome of ['resolve','reject']){
  let finish,writes=0;const f=fixture(null,()=>{writes++;return new Promise((resolve,reject)=>finish=outcome==='resolve'?resolve:()=>reject(Error('denied')))});
  source(f,'wso-=m');change(f,'Caps','off');press(f,'Preview');f.get('Copy').focus();
  const p=press(f,'Copy'),gate=f.doc[Symbol.for('layout-fixer.clipboard-flight-v1')];
  f.hidden(true);f.hidden(false);assert.equal(f.get('CopyStatus').textContent,'');
  assert.equal(f.get('Copy').getAttribute('aria-disabled'),'true');assert.equal(gate.claim(),null);
  await press(f,'Copy');assert.equal(writes,1);
  finish();await p;assert.equal(f.get('CopyStatus').textContent,'');
  assert.equal(f.get('Output').value,'қҷҳғӯӣ');assert.equal(f.doc.activeElement,f.get('Copy'));
  assert.equal(f.get('Copy').getAttribute('aria-disabled'),'false');
  const next=press(f,'Copy');finish();await next;assert.equal(writes,2);
  assert.match(f.get('CopyStatus').textContent,outcome==='resolve'?/Preview copied/:/Could not copy/);
 }
});

test('executed local XKB fixture remains explicit custom selection, not a Windows replacement',async()=>{
 const f=fixture(),raw=fs.readFileSync('tests/fixtures/tj-xkb-basic-evdev.json','utf8'),id='tj-xkb-basic-evdev';
 const editor=[f.nodes.get('source').value,f.nodes.get('result').value];
 await chooseFile(f,fileOf(raw));
 assert.equal(f.get('Json').value,raw);assert.ok(!f.get('To').children.some(n=>n.value===id));
 press(f,'Import');assert.equal(f.get('To').value,'tg');assert.equal(f.get('Output').value,'');
 change(f,'From','us');change(f,'Caps','on');source(f,'\\');press(f,'Preview');
 assert.equal(f.get('Output').value,'/');
 change(f,'To',id);assert.equal(f.get('Output').value,'');press(f,'Preview');assert.equal(f.get('Output').value,'\\');
 for(const [locale,windows] of [['ru','Таджикская (Windows)'],['tg','Тоҷикӣ (Windows)'],['en','Tajik (Windows)']]){
  f.language(locale);assert.equal(f.get('To').value,id);assert.equal(f.get('Output').value,'\\');
  assert.equal(f.get('To').children.find(x=>x.value==='tg').textContent,windows);
  assert.equal(f.get('To').children.find(x=>x.value===id).textContent,id);
 }
 source(f,'|');press(f,'Preview');assert.equal(f.get('Output').value,'/');
 change(f,'Caps','off');source(f,'wso-=m');press(f,'Preview');assert.equal(f.get('Output').value,'қҷҳғӯӣ');
 press(f,'Remove');assert.ok(!f.get('To').children.some(x=>x.value===id));assert.equal(f.get('Output').value,'');
 assert.deepEqual([f.nodes.get('source').value,f.nodes.get('result').value],editor);
});

test('hidden and retired physical click handlers cannot import/remove/clear/preview/inspect/digest',async()=>{
 for(const retired of [false,true]){
  let digestCalls=0;const f=fixture(null,undefined,{subtle:{digest:async(...args)=>{digestCalls++;return crypto.webcrypto.subtle.digest(...args)}}});
  f.get('Json').value=custom();press(f,'Import');change(f,'To','my-layout');source(f,'wso-=m');press(f,'Preview');press(f,'Inspect');
  if(retired)f.exit();else f.hidden(true);
  f.get('Json').value=custom('different');
  const before={json:f.get('Json').value,input:f.get('Input').value,output:f.get('Output').value,to:f.get('To').value,choices:f.get('To').children.map(n=>n.value),status:f.get('Status').textContent,imp:f.get('ImportStatus').textContent,inspect:f.get('InspectStatus').textContent};
  for(const name of ['Import','Remove','Clear','Preview','Inspect','Fingerprint'])await press(f,name);
  assert.deepEqual({json:f.get('Json').value,input:f.get('Input').value,output:f.get('Output').value,to:f.get('To').value,choices:f.get('To').children.map(n=>n.value),status:f.get('Status').textContent,imp:f.get('ImportStatus').textContent,inspect:f.get('InspectStatus').textContent},before);
  assert.equal(digestCalls,0);assert.equal(f.get('FingerprintValue').value,'');
  if(retired)f.show();else f.hidden(false);
  await press(f,'Fingerprint');assert.equal(digestCalls,1);assert.match(f.get('FingerprintValue').value,/^[a-f0-9]{64}$/);
  press(f,'Import');assert.ok(f.get('To').children.some(n=>n.value==='different'));
 }
});
test('hidden-visible and pagehide/pageshow revoke pending digest disclosure while retaining one exact flight',async()=>{
 for(const retired of [false,true])for(const outcome of ['resolve','reject']){
  const pending=[],f=fixture(null,undefined,{subtle:{digest:(alg,bytes)=>new Promise((resolve,reject)=>pending.push(()=>outcome==='resolve'?crypto.webcrypto.subtle.digest(alg,bytes).then(resolve):reject(Error('fake denied'))))}});
  const old=press(f,'Fingerprint');assert.equal(pending.length,1);
  if(retired){f.exit();f.show();}else{f.hidden(true);f.hidden(false);}
  assert.equal(f.get('FingerprintValue').value,'');assert.equal(f.get('FingerprintStatus').textContent,'');
  assert.equal(f.get('Fingerprint').getAttribute('aria-disabled'),'true');
  for(let i=0;i<5;i++)await press(f,'Fingerprint');assert.equal(pending.length,1);
  pending[0]();await old;assert.equal(f.get('FingerprintValue').value,'');assert.equal(f.get('FingerprintStatus').textContent,'');
  assert.equal(f.get('Fingerprint').getAttribute('aria-disabled'),'false');
  const fresh=press(f,'Fingerprint');assert.equal(pending.length,2);pending[1]();await fresh;
  if(outcome==='resolve')assert.match(f.get('FingerprintValue').value,/^[a-f0-9]{64}$/);else assert.match(f.get('FingerprintStatus').textContent,/unavailable/);
 }
});

test('physical lazy loader cannot begin hidden or auto-open after observed visibility ABA',()=>{
 const name=html.match(/<script src="(physical-loader\.[a-f0-9]+\.js)" defer><\/script>/)[1],code=fs.readFileSync(name,'utf8');
 const handlers=new Map(),scripts=[];let focus=0;
 const button={addEventListener(n,f){handlers.set('button:'+n,f)}},panel={hidden:true,open:false,querySelector(){return {focus(){focus++}}}},status={};
 const doc={hidden:false,documentElement:{lang:'en'},baseURI:'https://layout.example/',getElementById(id){return {openPhysicalPanel:button,physicalPanel:panel,physicalLoadStatus:status}[id]},addEventListener(n,f){handlers.set('document:'+n,f)},createElement(){return {}},head:{appendChild(s){scripts.push(s)}}};
 const ctx={document:doc,URL,window:{addEventListener(n,f){handlers.set('window:'+n,f)}},MutationObserver:class{observe(){}}};vm.runInNewContext(code,ctx);
 const click=()=>handlers.get('button:click')(),hidden=value=>{doc.hidden=value;handlers.get('document:visibilitychange')?.()};
 hidden(true);click();assert.equal(scripts.length,0);
 hidden(false);click();assert.equal(scripts.length,1);
 hidden(true);hidden(false);panel.hidden=false;scripts[0].onload();
 assert.equal(panel.open,false);assert.equal(focus,0);
 click();assert.equal(panel.open,true);assert.equal(focus,1);assert.equal(scripts.length,1);
 panel.open=false;handlers.get('window:pagehide')();click();assert.equal(panel.open,false);assert.equal(focus,1);
 handlers.get('window:pageshow')();click();assert.equal(panel.open,true);assert.equal(focus,2);
});


test('physical lazy load opens requested panel without stealing newer editor focus',()=>{
 const name=html.match(/<script src="(physical-loader\.[a-f0-9]+\.js)" defer><\/script>/)[1],code=fs.readFileSync(name,'utf8');
 function fixture(){
  const handlers=new Map(),scripts=[],body={},source={id:'source'},other={id:'other'};let focused=0,disabled=false;
  const button={addEventListener(n,f){handlers.set('button:'+n,f)},get disabled(){return disabled},set disabled(v){disabled=v;if(v&&doc.activeElement===button)doc.activeElement=body;}};
  const summary={focus(){focused++;doc.activeElement=summary;}},panel={hidden:true,open:false,querySelector(){return summary;}},status={};
  const doc={activeElement:button,body,hidden:false,documentElement:{lang:'en'},baseURI:'https://layout.example/',getElementById(id){return {openPhysicalPanel:button,physicalPanel:panel,physicalLoadStatus:status}[id]},addEventListener(n,f){handlers.set('document:'+n,f)},createElement(){return {}},head:{appendChild(s){scripts.push(s)}}};
  const ctx={document:doc,URL,window:{addEventListener(n,f){handlers.set('window:'+n,f)}},MutationObserver:class{observe(){}}};vm.runInNewContext(code,ctx);
  const click=()=>handlers.get('button:click')(),move=target=>{doc.activeElement=target;handlers.get('document:focusin')?.({target})};
  return {doc,button,body,source,other,summary,panel,scripts,click,move,focused:()=>focused,finish(){panel.hidden=false;scripts.at(-1).onload();}};
 }
 for(const moving of ['source','source-body','already-source','another-control']){
  const f=fixture();
  if(moving==='already-source')f.move(f.source);
  f.click();assert.equal(f.scripts.length,1);
  if(moving==='source'||moving==='source-body')f.move(f.source);
  if(moving==='source-body')f.move(f.body);
  if(moving==='another-control')f.move(f.other);
  const active=f.doc.activeElement;f.finish();
  assert.equal(f.panel.open,true,moving);assert.equal(f.doc.activeElement,active,moving);assert.equal(f.focused(),0,moving);
  f.panel.open=false;f.click();assert.equal(f.panel.open,true);assert.equal(f.doc.activeElement,f.summary);assert.equal(f.focused(),1);assert.equal(f.scripts.length,1);
 }
 const retained=fixture();retained.click();assert.equal(retained.doc.activeElement,retained.body);retained.finish();
 assert.equal(retained.panel.open,true);assert.equal(retained.doc.activeElement,retained.summary);assert.equal(retained.focused(),1);
});

test('physical ambiguity disclosure lists only actual unresolved glyph types with possible outputs',()=>{
 const f=fixture();source(f,'w-w.-=m');press(f,'Preview');
 assert.equal(f.get('Output').value,'қ-қ.-=ӣ');assert.match(f.get('Status').textContent,/4/);
 assert.equal(f.get('AmbiguityDetails').hidden,false);assert.equal(f.get('AmbiguityDetails').open,false);
 assert.match(f.get('AmbiguityHeading').textContent,/3/);assert.match(f.get('AmbiguityHelp').textContent,/only if you know/);
 const rows=f.get('AmbiguityList').children;
 assert.deepEqual(rows.map(r=>Array.from(r.children.filter(n=>n.tag==='bdi'),n=>n.textContent)),[['-','Ғ','ғ'],['.','Ю','ю'],['=','Ӯ','ӯ']]);
 for(const [l,label] of Object.entries({ru:'Неоднозначные символы',tg:'Аломатҳои номуайян',en:'Review unresolved glyphs'})){f.language(l);assert.ok(f.get('AmbiguityHeading').textContent.startsWith(label));assert.equal(f.get('AmbiguityList').children.length,3);assert.equal(f.get('Output').value,'қ-қ.-=ӣ');assert.match(f.get('AmbiguityHeading').textContent,/3/);}
 change(f,'Caps','off');assert.equal(f.get('AmbiguityDetails').hidden,true);assert.equal(f.get('AmbiguityList').children.length,0);
 press(f,'Preview');assert.equal(f.get('Output').value,'қғқюғӯӣ');assert.equal(f.get('AmbiguityDetails').hidden,true);
 change(f,'Caps','unknown');press(f,'Preview');f.get('AmbiguityDetails').open=true;source(f,'w');assert.equal(f.get('AmbiguityDetails').hidden,true);assert.equal(f.get('AmbiguityDetails').open,false);
 press(f,'Preview');assert.equal(f.get('AmbiguityList').children.length,0);assert.equal(f.get('Output').value,'қ');
});
test('physical custom ambiguity disclosure isolates Unicode glyphs and retires on exit',()=>{
 const f=fixture();const rows=structuredClone(data.profiles.us.states);rows.base='א'+rows.base.slice(1);
 f.get('Json').value=JSON.stringify({version:1,keys:data.keys,profiles:[{id:'rtl-layout',states:rows}]});press(f,'Import');change(f,'To','rtl-layout');source(f,'`');press(f,'Preview');
 assert.equal(f.get('AmbiguityDetails').hidden,false);const row=f.get('AmbiguityList').children[0];const glyphs=row.children.filter(n=>n.tag==='bdi');
 assert.ok(glyphs.some(n=>n.textContent==='א'&&n.dir==='auto'));assert.ok(row.children.some(n=>typeof n==='string'&&n.includes('U+05D0')));
 const en=f.get('AmbiguityHelp').textContent;f.language('ru');assert.notEqual(f.get('AmbiguityHelp').textContent,en);f.language('tg');assert.notEqual(f.get('AmbiguityHelp').textContent,en);
 f.get('AmbiguityDetails').open=true;press(f,'Remove');assert.equal(f.get('AmbiguityDetails').hidden,true);assert.equal(f.get('AmbiguityList').children.length,0);assert.equal(f.get('AmbiguityDetails').open,false);f.exit();assert.equal(f.get('AmbiguityDetails').hidden,true);assert.equal(f.get('AmbiguityList').children.length,0);assert.equal(f.get('Output').value,'');
});

test('ordinary profile JSON edits report unvalidated draft without changing an active preview',()=>{
 const expected={en:'JSON draft changed. Validate and import to use it.',ru:'Черновик JSON изменён. Проверьте и импортируйте его.',tg:'Матни JSON тағйир ёфт. Барои истифода онро санҷед ва ворид кунед.'};
 for(const language of ['en','ru','tg'])for(const failed of [false,true]){
  const f=fixture();f.get('Json').value=custom();press(f,'Import');change(f,'To','my-layout');change(f,'Caps','off');source(f,'`');press(f,'Preview');
  if(failed){f.get('Json').value='invalid';press(f,'Import');press(f,'Preview');}
  f.language(language);assert.notEqual(f.get('ImportStatus').textContent,expected[language]);
  const draft=custom('new-unvalidated','♣');f.get('Json').value=draft;f.get('Json').trigger('input');
  assert.equal(f.get('ImportStatus').textContent,expected[language]);assert.equal(f.get('Json').value,draft);assert.equal(f.get('To').value,'my-layout');assert.equal(f.get('Output').value,'★');
  assert.ok(!f.get('To').children.some(n=>n.value==='new-unvalidated'));f.get('Json').trigger('input');assert.equal(f.get('ImportStatus').textContent,expected[language]);
  f.language(language==='en'?'ru':'en');f.language(language);assert.equal(f.get('ImportStatus').textContent,expected[language]);assert.equal(f.get('Json').value,draft);
 }
});
