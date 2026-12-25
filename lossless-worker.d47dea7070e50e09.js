"use strict";

(function attachLayoutFixerLossless(root, factory) {
    const api = factory();
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    if (root) root.LayoutFixerLossless = api;
})(self, function createLayoutFixerLossless() {
    const HEADER = "LF-TJ1:";

    // Use the editor's existing Tajik map. Only the Ё token is changed in the
    // explicitly versioned format. This module is not an automatic detector.
    function createTajikCodec(mapping) {
        const forward = new Map(Object.entries(mapping));
        if (forward.get("Ё") !== "~") throw new TypeError("Expected the legacy Tajik mapping.");
        forward.set("Ё", "~~");
        const reverse = new Map();
        for (const [letter, token] of forward) {
            if (Array.from(letter).length !== 1 ||
                !/^(?:[!-}]|~[A-Za-z~])$/.test(token) ||
                reverse.has(token)) throw new TypeError("Invalid lossless Tajik mapping.");
            reverse.set(token, letter);
        }

        // Join small batches before appending to the final output, so a large
        // input cannot retain one array entry per codepoint until the end.
        function chunkedOutput(initial = "") {
            const chunks = [], batch = [];
            if (initial) batch.push(initial);
            function push(value) {
                batch.push(value);
                if (batch.length >= 4096) {
                    chunks.push(batch.join(""));
                    batch.length = 0;
                }
            }
            function finish() {
                if (batch.length) chunks.push(batch.join(""));
                batch.length = 0;
                return chunks.join("");
            }
            return { push, finish };
        }

        function encode(text) {
            const output = chunkedOutput(HEADER);
            for (const char of text) {
                if (forward.has(char)) output.push(forward.get(char));
                else if (char === "~" || reverse.has(char)) output.push("~!" + char);
                else output.push(char);
            }
            return output.finish();
        }

        function decodeInternal(text, maxUtf8Bytes) {
            if (!text.startsWith(HEADER)) throw new Error("Expected an explicit LF-TJ1: prefix.");
            if (!(maxUtf8Bytes === Infinity || (Number.isSafeInteger(maxUtf8Bytes) && maxUtf8Bytes >= 0))) {
                throw new TypeError("Invalid UTF-8 output limit.");
            }
            const output = chunkedOutput();
            let bytes = 0;
            function emit(ch) {
                if (maxUtf8Bytes === Infinity) { output.push(ch); return; }
                const cp = ch.codePointAt(0);
                const width = cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4;
                if (cp >= 0xd800 && cp <= 0xdfff) throw new Error("Invalid Unicode scalar.");
                if (bytes + width > maxUtf8Bytes) throw new RangeError("Decoded UTF-8 limit exceeded.");
                bytes += width;
                output.push(ch);
            }
            const chars = text.slice(HEADER.length)[Symbol.iterator]();
            for (const char of chars) {
                if (char !== "~") {
                    emit(reverse.get(char) ?? char);
                    continue;
                }
                const suffix = chars.next();
                if (!suffix.done && suffix.value === "!") {
                    const literal = chars.next();
                    if (literal.done) throw new Error("Incomplete LF-TJ1 literal escape.");
                    emit(literal.value);
                } else {
                    const pair = "~" + suffix.value;
                    if (suffix.done || !reverse.has(pair)) throw new Error("Invalid LF-TJ1 escape.");
                    emit(reverse.get(pair));
                }
            }
            return output.finish();
        }

        // Preserve the original unary function contract, including use as an
        // Array.map callback (which supplies index and array arguments).
        function decode(text) { return decodeInternal(text, Infinity); }
        function decodeBounded(text, maxUtf8Bytes) {
            if (!Number.isSafeInteger(maxUtf8Bytes) || maxUtf8Bytes < 0) {
                throw new TypeError("Invalid UTF-8 output limit.");
            }
            return decodeInternal(text, maxUtf8Bytes);
        }

        return { encode, decode, decodeBounded };
    }

    return { HEADER, createTajikCodec };
});

const codec=self.LayoutFixerLossless.createTajikCodec({"ё":"`","й":"q","ц":"w","у":"e","к":"r","е":"t","н":"y","г":"u","ш":"i","щ":"o","з":"p","х":"[","ъ":"]","ф":"a","ы":"s","в":"d","а":"f","п":"g","р":"h","о":"j","л":"k","д":"l","ж":";","э":"'","я":"z","ч":"x","с":"c","м":"v","и":"b","т":"n","ь":"m","б":",","ю":".","Ё":"~","Й":"Q","Ц":"W","У":"E","К":"R","Е":"T","Н":"Y","Г":"U","Ш":"I","Щ":"O","З":"P","Х":"{","Ъ":"}","Ф":"A","Ы":"S","В":"D","А":"F","П":"G","Р":"H","О":"J","Л":"K","Д":"L","Ж":":","Э":"\"","Я":"Z","Ч":"X","С":"C","М":"V","И":"B","Т":"N","Ь":"M","Б":"<","Ю":">","ғ":"~g","ӣ":"~i","қ":"~q","ӯ":"~u","ҳ":"~h","ҷ":"~j","Ғ":"~G","Ӣ":"~I","Қ":"~Q","Ӯ":"~U","Ҳ":"~H","Ҷ":"~J"});
const RAW_LIMIT=2*1024*1024, ENCODED_LIMIT=RAW_LIMIT*3+7;
const inputLimit=mode=>mode==="encode"?RAW_LIMIT:mode==="decode"?ENCODED_LIMIT:null;
const outputLimit=mode=>mode==="encode"?ENCODED_LIMIT:mode==="decode"?RAW_LIMIT:null;
function transform(mode,buffer){
 const limit=inputLimit(mode);
 if(limit===null||!(buffer instanceof ArrayBuffer))return {status:"invalid_format"};
 if(buffer.byteLength>limit)return {status:"too_large"};
 let text;
 try{text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(buffer);}
 catch{return {status:"invalid_utf8"};}
 try{
  const value=mode==="encode"?codec.encode(text):codec.decodeBounded(text,RAW_LIMIT);
  const bytes=new TextEncoder().encode(value);
  if(bytes.byteLength>outputLimit(mode))return {status:"too_large"};
  return {status:"ready",bytes:bytes.buffer};
 }catch(e){return {status:e instanceof RangeError?"too_large":"invalid_format"};}
}

const VERSION="71d650cf28789d20e1276575205d2efa7f3878c7f0aa1ff8ce378825e1221126";
self.onmessage=e=>{
   const data=e.data;
   if(data?.version!==VERSION||!Number.isSafeInteger(data.id)||data.id<1){
    self.postMessage({type:"reject",version:VERSION});return;
   }
   const result=transform(data.mode,data.bytes);
   self.postMessage({type:"result",version:VERSION,id:data.id,...result},result.bytes?[result.bytes]:[]);
  };
  self.postMessage({type:"hello",version:VERSION});
