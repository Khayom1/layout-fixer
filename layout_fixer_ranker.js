// Optional pure suggestion engine, independent of the legacy formatter.
(function(root,factory){
  if(typeof module==="object"&&module.exports)module.exports=factory();
  else root.LayoutFixerRanker=factory();
})(typeof globalThis==="object"?globalThis:this,function(){
  "use strict";
  const ids=["us","ru","tg"];
  const letters="A-Za-zА-Яа-яЁёҒғӢӣҚқӮӯҲҳҶҷ";
  const tokens=text=>(text.match(new RegExp("["+letters+"]+","g"))||[]).map(word=>word.toLowerCase());
  const allowed=new RegExp("^["+letters+" .,!?'\\t\\r\\n-]+$");
  const forbidden=new RegExp("[^"+letters+" .,!?'\\t\\r\\n-]");
  const latin=/[A-Za-z]/,cyr=/[А-Яа-яЁёҒғӢӣҚқӮӯҲҳҶҷ]/,domain=/[A-Za-z0-9-]+\.[A-Za-z]{2,}/;
  const plain=text=>text.length>0&&text.length<=8192&&Array.from(text).length<=4096&&allowed.test(text)&&!forbidden.test(text)&&!domain.test(text)&&!(latin.test(text)&&cyr.test(text));
  const abstain=(reason,candidates=[])=>({status:"abstain",reason,candidates});
  function createRanker(convertProfile,data){
    if(typeof convertProfile!=="function"||data?.version!==1||!data.words)throw new TypeError("Invalid ranking data");
    const words=new Map();
    for(const id of ids){
      const list=data.words[id];
      if(!Array.isArray(list)||!list.length||list.length>256||!list.every(w=>typeof w==="string"&&w.length<=48&&tokens(w).length===1&&tokens(w)[0]===w))throw new TypeError("Invalid lexicon");
      words.set(id,new Set(list));
    }
    return function rankLayout(text,caps="unknown"){
      if(typeof text!=="string"||!["unknown","off","on"].includes(caps))throw new TypeError("Invalid ranking input");
      if(!plain(text))return abstain("protected_or_unsupported");
      const original=tokens(text);
      if(original.length<2||new Set(original).size<2||!/[ \t\r\n]/.test(text))return abstain("insufficient_text");
      if(original.some(word=>ids.some(id=>words.get(id).has(word))))return abstain("already_or_partly_readable");
      const sources=latin.test(text)?["us"]:["ru","tg"],groups=new Map();
      for(const source of sources)for(const target of ids){
        if(source===target)continue;
        const converted=convertProfile(text,source,target,caps),value=converted.text;
        if(value===text||converted.ambiguous||!plain(value))continue;
        const terms=tokens(value);
        if(terms.length<2||new Set(terms).size<2||!terms.every(term=>words.get(target).has(term)))continue;
        const key=JSON.stringify([target,value]);
        if(!groups.has(key))groups.set(key,{target,text:value,source_profiles:[],matched_words:terms.length});
        groups.get(key).source_profiles.push(source);
      }
      const candidates=[...groups.values()].sort((a,b)=>b.matched_words-a.matched_words||ids.indexOf(a.target)-ids.indexOf(b.target)||(a.text<b.text?-1:a.text>b.text?1:0));
      if(candidates.length===1)return {status:"suggestion",reason:"single_full_lexicon_match",candidates};
      return abstain(candidates.length?"ambiguous":"no_full_lexicon_match",candidates);
    };
  }
  return {createRanker};
});
