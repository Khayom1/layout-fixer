const test=require('node:test');const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const crypto=require('node:crypto');const data=require('../keyboard_profiles.json');
const profiles=require('../layout_fixer_profiles.js');
function fixture(ch){const rows=structuredClone(data.profiles.us.states);rows.base=ch+rows.base.slice(1);return {version:1,keys:data.keys,profiles:[{id:'fixture',states:rows}]};}
function jsValidate(ch){try{const f=profiles.createProfileConverter(data,profiles.parseCustomProfiles(JSON.stringify(fixture(ch))));return [true,f('`','us','fixture','off').text]}catch{return [false,null]}}
const chars=['A','Ғ','ӣ','𐐀','★','🫨','\u1c89','\u{10d40}','\u{1fae9}','\u034f','\u200d','\u202e','\ud800','\u0000','\u{10ffff}','\u{e000}',' '];
const pyScript="import sys,json; from layout_profiles import create_profile_converter; data=json.load(sys.stdin); out=[]\nfor d in data:\n try: out.append([True,create_profile_converter(d)('`','us','fixture','off')['text']])\n except (ValueError,TypeError): out.append([False,None])\nprint(json.dumps(out))";
test('actual custom glyph validation parity, including post Unicode 15 assigned letters and symbols',()=>{
 const py=JSON.parse(execFileSync('python3',['-c',pyScript],{input:JSON.stringify(chars.map(fixture)),encoding:'utf8'}));
 const expected=chars.map((ch,i)=>i<6?[true,ch]:[false,null]);
 assert.deepEqual(py,expected);assert.deepEqual(chars.map(jsValidate),expected);
});
test('every Unicode code point has same pinned predicate in both platforms',()=>{
 assert.equal(typeof profiles.isProfileGlyph,'function');
 const bits=Buffer.alloc(Math.ceil(0x110000/8));let count=0;
 for(let cp=0;cp<0x110000;cp++)if(profiles.isProfileGlyph(String.fromCodePoint(cp))){bits[cp>>3]|=1<<(cp&7);count++}
 const py=execFileSync('python3',['-c','import hashlib;from layout_profiles import is_profile_glyph\nb=bytearray((0x110000+7)//8);n=0\nfor cp in range(0x110000):\n if is_profile_glyph(chr(cp)):b[cp>>3]|=1<<(cp&7);n+=1\nprint(n,hashlib.sha256(b).hexdigest())'],{encoding:'utf8'}).trim();
 assert.equal(count,146547);const digest=crypto.createHash('sha256').update(bits).digest('hex');assert.equal(digest,'eb4053bda21e83560dadd56fea8252884cf55ae9e107017d0717fcb51335dcbd');assert.equal(py,count+' '+digest);
 for(const ch of ['', 'ab','a\u0304','\u{1f1fa}\u{1f1f8}',null]) assert.equal(profiles.isProfileGlyph(ch),false);
});
test('numerically equivalent JSON profile version accepted equally without accepting booleans',()=>{
 const raw=JSON.stringify(fixture('★')).replace('"version":1','"version":1.0');
 assert.equal(profiles.createProfileConverter(data,profiles.parseCustomProfiles(raw))('`','us','fixture','off').text,'★');
 const py=execFileSync('python3',['-c','from layout_profiles import create_profile_converter;import sys,json; print(create_profile_converter(json.load(sys.stdin))("`","us","fixture","off")["text"])'],{input:raw,encoding:'utf8'});
 assert.equal(py.trim(),'★');
 assert.throws(()=>profiles.parseCustomProfiles(raw.replace('1.0','true')));
});
