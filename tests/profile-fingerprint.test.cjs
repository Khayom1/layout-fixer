const test=require('node:test'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{createHash,webcrypto}=require('node:crypto'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const data=require('../keyboard_profiles.json'),{createProfileConverter}=require('../layout_fixer_profiles.js');
const states=['base','shift','caps','capsShift'];
function custom(){const rows=structuredClone(data.profiles.us.states);rows.base='😀'+rows.base.slice(1);return {version:1,keys:[...data.keys],profiles:[{id:'custom',states:rows},{id:'other',states:structuredClone(rows)}]};}
test('75 selected configuration pairs have Python, JavaScript and independent canonical hash parity',async()=>{
 const extra=custom(),convert=createProfileConverter(data,extra),ids=['us','ru','tg','custom','other'],pairs=ids.flatMap(a=>ids.flatMap(b=>['off','on','unknown'].map(c=>[a,b,c])));
 const py='import json,sys; from layout_profiles import create_profile_converter; d=json.load(sys.stdin); c=create_profile_converter(d["custom"]); print(json.dumps([c.fingerprint(*x) for x in d["pairs"]]))';
 const expected=JSON.parse(execFileSync(process.env.PYTHON||'python3',['-c',py],{cwd:path.resolve(__dirname,'..'),input:JSON.stringify({custom:extra,pairs}),encoding:'utf8'}));
 const rows=id=>states.map(state=>Array.from((data.profiles[id]||extra.profiles.find(x=>x.id===id)).states[state],ch=>ch.codePointAt(0)));
 for(const [i,[a,b,c]] of pairs.entries()){
  const got=await convert.fingerprint(a,b,c);
  const digest=createHash('sha256').update(JSON.stringify(['LF-PROFILE-1',a,b,c,data.keys,states,rows(a),rows(b)])).digest('hex');
  assert.deepEqual(got,expected[i]);assert.equal(got.sha256,digest);
 }
 const before=await convert.fingerprint('custom','tg','off');extra.profiles[0].states.caps='★'+extra.profiles[0].states.caps.slice(1);
 assert.deepEqual(await convert.fingerprint('custom','tg','off'),before);
 assert.notDeepEqual(await createProfileConverter(data,extra).fingerprint('custom','tg','off'),before);
});
test('browser-shaped crypto unavailable fails only fingerprint, ordinary conversion unaffected',async()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../layout_fixer_profiles.js'),'utf8');
 for(const crypto of [undefined,webcrypto]){
  const ctx=vm.createContext({crypto,TextEncoder,raw:JSON.stringify(data)});vm.runInContext(source,ctx);
  const converter=vm.runInContext('LayoutFixerProfiles.createProfileConverter(JSON.parse(raw))',ctx);
  assert.equal(converter('wso-=m','us','tg','off').text,'қҷҳғӯӣ');
  if(crypto)assert.match((await converter.fingerprint('us','tg','off')).sha256,/^[a-f0-9]{64}$/);
  else await assert.rejects(converter.fingerprint('us','tg','off'),/unavailable/);
 }
});
