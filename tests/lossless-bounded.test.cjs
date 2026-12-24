"use strict";
const assert=require("node:assert/strict");
const test=require("node:test");
const vm=require("node:vm");
const {readFileSync}=require("node:fs");
const {spawnSync}=require("node:child_process");
const {createHash}=require("node:crypto");
const {createTajikCodec}=require("../layout_fixer_lossless.js");
const app=readFileSync("app.js","utf8"),start=app.indexOf(" const ru="),end=app.indexOf(" const reverse=",start);
const map=JSON.parse(vm.runInNewContext(app.slice(start,end)+"\nJSON.stringify(tjMap)"));
const codec=createTajikCodec(map);
const MAX=2097152,hash=v=>createHash("sha256").update(v,"utf8").digest("hex");
const bytes=v=>Buffer.byteLength(v,"utf8");
const describe=(encoded,max)=>{
 try{let value=max===null?codec.decode(encoded):codec.decodeBounded(encoded,max);return {kind:"ok",bytes:bytes(value),hash:hash(value)};}
 catch(e){return {kind:"error"};}
};
test("bounded decoder counts actual UTF-8 scalar bytes, never source units or escapes",()=>{
 const values=["","~","A","Ёп","ғ","и\u0304","\uFEFF\r\n\r\n","é","界","😀","\u007F\u0080\u07FF\u0800\uFFFF\u{10000}\u{10FFFF}","\uFFFD"];
 for(const value of values){
  const n=bytes(value),enc=codec.encode(value);
  assert.equal(codec.decodeBounded(enc,n),value);
  assert.equal(codec.decodeBounded(enc,n+1),value);
  if(n)assert.throws(()=>codec.decodeBounded(enc,n-1),RangeError);
  assert.equal(codec.decode(enc),value);
 }
 assert.deepEqual(["","Ёп","🙂"].map(codec.encode).map(codec.decode),["","Ёп","🙂"]);
 for(const value of ["LF-TJ1:\ud800","LF-TJ1:~!\udfff"])assert.throws(()=>codec.decodeBounded(value,MAX));
 for(const limit of [-1,1.25,NaN,-Infinity,Infinity,true,"4",Number.MAX_SAFE_INTEGER+1])assert.throws(()=>codec.decodeBounded("LF-TJ1:",limit));
 for(const value of ["","LF-TJ1:~","LF-TJ1:~!","LF-TJ1:~_"])assert.throws(()=>codec.decodeBounded(value,MAX));
});
test("2MiB raw worst case and expansion under encoded cap both enforce exact decoded limit",()=>{
 const plain="~".repeat(MAX),encoded=codec.encode(plain);
 assert.equal(bytes(encoded),3*MAX+7);
 assert.equal(codec.decodeBounded(encoded,MAX),plain);
 assert.throws(()=>codec.decodeBounded(encoded,MAX-1),RangeError);
 // Every plain ASCII g decodes to Cyrillic п (2 UTF-8 bytes).
 const expansion="LF-TJ1:"+"g".repeat(MAX/2+1);
 assert.ok(bytes(expansion)<3*MAX+7);
 assert.throws(()=>codec.decodeBounded(expansion,MAX),RangeError);
});
test("bounded JS and Python parity for all ordered letter pairs, scalar cases and worst-case size",()=>{
 const letters=Object.keys(map),texts=[...letters,...letters.flatMap(a=>letters.map(b=>a+b)),"","~","Ёп","ғ","и\u0304","\uFEFF\r\n\r\n","é","界","😀","\u007F\u0080\u07FF\u0800\uFFFF\u{10000}\u{10FFFF}","\uFFFD"];
 const cases=texts.flatMap(x=>{const enc=codec.encode(x),n=bytes(x);return [[enc,n],[enc,n+1],...(n?[[enc,n-1]]:[])];});
 cases.push(["LF-TJ1:\ud800",MAX],["LF-TJ1:~!\udfff",MAX],["LF-TJ1:~!",MAX],["LF-TJ1:~_",MAX],["LF-TJ1:",-1],["LF-TJ1:",true],["LF-TJ1:",1.25]);
 const script=`import json,sys,hashlib
from layout_fixer import decode_lossless_tajik, encode_lossless_tajik
MAX=2097152
def run(encoded,limit):
 try:
  value=decode_lossless_tajik(encoded,max_utf8_bytes=limit)
  raw=value.encode('utf-8')
  return {'kind':'ok','bytes':len(raw),'hash':hashlib.sha256(raw).hexdigest()}
 except (ValueError,TypeError,UnicodeError):
  return {'kind':'error'}
cases=json.load(sys.stdin)
out=[run(e,n) for e,n in cases]
worst=encode_lossless_tajik('~'*MAX)
out.extend([run(worst,MAX),run(worst,MAX-1),run('LF-TJ1:'+'g'*(MAX//2+1),MAX)])
print(json.dumps(out))`;
 const res=spawnSync(process.env.PYTHON||"python3",["-X","utf8","-c",script],{input:JSON.stringify(cases),encoding:"utf8",maxBuffer:8*1024*1024,timeout:30000});
 assert.equal(res.status,0,res.stderr);
 const expected=cases.map(([e,n])=>describe(e,n));
 const worst=codec.encode("~".repeat(MAX));
 expected.push(describe(worst,MAX),describe(worst,MAX-1),describe("LF-TJ1:"+"g".repeat(MAX/2+1),MAX));
 const actual=JSON.parse(res.stdout);
 assert.equal(actual.length,expected.length);
 for(let i=0;i<actual.length;i++)assert.deepEqual(actual[i],expected[i],"Parity case "+i);
 console.log("bounded parity outcomes:",actual.length);
});
