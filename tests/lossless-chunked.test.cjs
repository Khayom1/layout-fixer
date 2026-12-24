"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),{readFileSync}=require("node:fs"),{createTajikCodec}=require("../layout_fixer_lossless.js");
const app=readFileSync("app.js","utf8"),a=app.indexOf(" const ru="),b=app.indexOf(" const reverse=",a);
const map=JSON.parse(vm.runInNewContext(app.slice(a,b)+"\nJSON.stringify(tjMap)"));
const old=require("./fixtures/lossless-before-chunking.js").createTajikCodec(map),codec=createTajikCodec(map);
test("chunk flush boundaries preserve exact text and encoded bytes with no normalization",()=>{
 for(const n of [4094,4095,4096,4097,8191,8192,8193]){
  for(const prefix of ["~","ғ","Ё","x","😀","и\u0304"]){
   const s=prefix.repeat(n)+"\uFEFF\r\n~g😀";const enc=codec.encode(s),byteLength=Buffer.byteLength(s,"utf8");
   assert.equal(enc,old.encode(s));assert.equal(codec.decode(enc),s);assert.equal(codec.decodeBounded(enc,byteLength),s);
   assert.throws(()=>codec.decodeBounded(enc,byteLength-1));assert.throws(()=>codec.decodeBounded(enc+"~!",byteLength+100));
  }
 }
});
