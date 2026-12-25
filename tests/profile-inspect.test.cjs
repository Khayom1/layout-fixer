const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{execFileSync}=require('node:child_process');
const data=require('../keyboard_profiles.json'), {createProfileConverter}=require('../layout_fixer_profiles.js');
test('48 pair/caps cases agree with Python and real forward/reverse behavior',()=>{
 const states=structuredClone(data.profiles.us.states);states.base='😀😀'+states.base.slice(2);
 const custom={version:1,keys:[...data.keys],profiles:[{id:'custom',states}]};
 const c=createProfileConverter(data,custom), ids=['us','ru','tg','custom'], pairs=ids.flatMap(a=>ids.flatMap(b=>['off','on','unknown'].map(c=>[a,b,c])));
 const py='import json,sys; from layout_profiles import create_profile_converter; d=json.load(sys.stdin); c=create_profile_converter(d["custom"]); print(json.dumps([c.inspect(*x) for x in d["pairs"]]))';
 const expected=JSON.parse(execFileSync(process.env.PYTHON||'python3',['-c',py],{cwd:path.resolve(__dirname,'..'),input:JSON.stringify({custom,pairs}),encoding:'utf8'}));
 for(const [i,[a,b,cap]] of pairs.entries()){
  const r=c.inspect(a,b,cap);assert.deepEqual(r,expected[i]);
  const universe=[...r.changed,...r.unchanged,...r.ambiguous.map(x=>x.glyph)];
  assert.equal(new Set(universe).size,r.sourceGlyphs);assert.equal(universe.length,r.sourceGlyphs);
  for(const g of universe){const converted=c(g,a,b,cap).text;assert.equal(r.reverseMismatch.includes(g),c(converted,b,a,cap).text!==g);}
  assert.ok(r.reverseOnlyRisk.every(g=>!universe.includes(g)&&c(g,b,a,cap).text!==g));
 }
 const first=c.inspect('custom','tg');c.inspect('custom','tg').changed.push('poison');
 states.base='★'+states.base.slice(2);assert.deepEqual(c.inspect('custom','tg'),first);
});
test('unknown and invalid profile/caps fail closed; inspection needs no crypto',()=>{
 const c=createProfileConverter(data);const r=c.inspect('us','tg','unknown');assert.equal(r.sourceGlyphs,94);assert.equal(r.ambiguous.length,20);assert.equal(r.reverseMismatch.length,5);assert.equal(r.reverseOnlyRisk.length,53);
 for(const args of [['missing','tg'],['us','tg','bad']])assert.throws(()=>c.inspect(...args),TypeError);
});
