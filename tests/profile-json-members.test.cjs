const {test}=require('node:test'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const data=require('../keyboard_profiles.json'),p=require('../layout_fixer_profiles.js');
const rows=structuredClone(data.profiles.us.states);
const valid=JSON.stringify({version:1,keys:data.keys,profiles:[{id:'fixture',states:rows}]});
const cases=[
 ['valid',valid,true],
 ['escaped structural glyphs in values',JSON.stringify({version:1,keys:data.keys,profiles:[{id:'fixture',states:{...rows,base:'{[,"\\]}'+rows.base.slice(7)}}]}),true],
 ['independent rows legitimate same keys',JSON.stringify({version:1,keys:data.keys,profiles:[{id:'fixture',states:rows},{id:'other',states:rows}]}),true],
 ['exact 64KiB',valid+' '.repeat(65536-Buffer.byteLength(valid)),true],
 ['over 64KiB',valid+' '.repeat(65537-Buffer.byteLength(valid)),false],
 ['duplicate root same value',valid.replace('"version":1','"version":1,"version":1'),false],
 ['duplicate root overwritten invalid',valid.replace('"version":1','"version":2,"version":1'),false],
 ['escaped duplicate root',valid.replace('"version":1','"ver\\u0073ion":1,"version":1'),false],
 ['duplicate nested profile id',valid.replace('"id":"fixture"','"id":"us","id":"fixture"'),false],
 ['escaped nested state key',valid.replace('"base":','"b\\u0061se":"invalid","base":'),false],
 ['duplicate profile list',valid.replace('"profiles":','"profiles":[],"profiles":'),false],
 ['duplicate keys array',valid.replace('"keys":','"keys":[],"keys":'),false],
 ['duplicate row same value',valid.replace('"shift":','"shift":'+JSON.stringify(rows.shift)+',"shift":'),false],
 ['deep nesting','['.repeat(10000)+'0'+']'.repeat(10000),false],
 ['trailing junk',valid+'x',false],
 ['literal surrogate',valid.replace('"fixture"','"fi\ud800xture"'),false],
 ['NaN',valid.replace('"version":1','"version":NaN'),false],
 ['prototype key duplicate',valid.replace('"version":1','"__proto__":{},"__proto__":{},"version":1'),false]
];
function js(raw){try{p.parseCustomProfiles(raw);return true}catch{return false}}
const pyCode="import json,sys,layout_profiles as p; from pathlib import Path; import tempfile\nitems=json.load(sys.stdin); out=[]\nwith tempfile.TemporaryDirectory() as d:\n for raw in items:\n  try:\n   f=Path(d)/'x.json';f.write_bytes(raw.encode('utf-8','strict'));p._read_custom_file(f);out.append(True)\n  except (ValueError,TypeError,UnicodeError,RecursionError):out.append(False)\nprint(json.dumps(out))";
test('bounded custom import rejects duplicate decoded member names at any object depth, with exact Python/JS parity',()=>{
 const expected=cases.map(x=>x[2]),actualJS=cases.map(x=>js(x[1]));
 const actualPY=JSON.parse(execFileSync('python3',['-c',pyCode],{input:JSON.stringify(cases.map(x=>x[1])),encoding:'utf8'}));
 for(let i=0;i<cases.length;i++){assert.equal(actualJS[i],expected[i],cases[i][0]+' JS');assert.equal(actualPY[i],expected[i],cases[i][0]+' Python')}
 assert.equal(Object.prototype.polluted,undefined);
});
test('256 deterministic valid literal punctuation rows and their escaped duplicate-member pairs agree',()=>{
 const chars=['a','Ғ','ӣ','★','😀','{','}','[',']',',',':','"','\\','/','~','0','!'];
 let seed=0x7e57b00;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed};
 const raws=[],expected=[];
 for(let j=0;j<256;j++){
  const base=Array.from({length:47},()=>chars[random()%chars.length]).join('');
  const doc={version:1,keys:data.keys,profiles:[{id:'synthetic-'+j,states:{...rows,base}}]};
  const raw=JSON.stringify(doc);
  raws.push(raw,raw.replace('"base":','"b\\u0061se":"ignored","base":'));expected.push(true,false);
 }
 const py=JSON.parse(execFileSync('python3',['-c',pyCode],{input:JSON.stringify(raws),encoding:'utf8',maxBuffer:2*1024*1024}));
 assert.deepEqual(raws.map(js),expected);assert.deepEqual(py,expected);
});
