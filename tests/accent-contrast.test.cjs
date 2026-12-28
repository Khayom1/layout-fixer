"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const css=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8").match(/<style>([\s\S]*?)<\/style>/)[1];
const rule=selector=>{
  const escaped=selector.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const match=css.match(new RegExp("(?:^|})\\s*"+escaped+"\\{([^}]+)\\}"));
  assert.ok(match,selector);
  return Object.fromEntries(match[1].split(";").filter(Boolean).map(v=>v.split(":").map(x=>x.trim())));
};
const luminance=hex=>{
  hex=hex==="white"?"#ffffff":hex;
  if (/^#[0-9a-f]{3}$/i.test(hex)) hex="#"+[...hex.slice(1)].map(c=>c+c).join("");
  assert.match(hex,/^#[0-9a-f]{6}$/i);
  return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
    .map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
    .reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
};
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
for(const theme of [":root",":root.light"]){
  test(theme+" filled direction and action contrast at least 4.5:1",()=>{
    const palette=rule(theme);
    const resolve=value=>value.startsWith("var(")?palette[value.slice(4,-1)]:value;
    for(const selector of [".segment button.active",".btn.primary"]){
      const style=rule(selector);
      assert.ok(ratio(resolve(style.color),resolve(style.background))>=4.5,selector);
    }
    // Primary hover must not brighten the actual text/background pair.
    const hover=rule(".btn.primary:hover:not(:disabled):not([aria-disabled=true])");
    assert.equal(hover.filter,"none");
    assert.equal(hover["box-shadow"],"inset 0 0 0 1px var(--on-accent)");
    assert.equal(rule(".segment button.active").color,"var(--on-accent)");
    assert.equal(rule(".btn.primary").color,"var(--on-accent)");
    assert.equal(rule(".segment button").color,"var(--muted)");
  });
}

// Identifiable enabled control boundaries must not rely on the decorative
// card divider, especially in the light theme.
for(const theme of [":root",":root.light"]){
  test(theme+" interactive control boundaries contrast at least 3:1",()=>{
    const palette=rule(theme);
    const resolve=value=>value.startsWith("var(")?palette[value.slice(4,-1)]:value;
    for(const selector of [".iconbtn,.btn,select",".clear-input,.copy-inline",".pane",".physical-panel textarea",".physical-panel summary,.lossless-file-panel summary","#physicalProfileFile,#losslessFile,#physicalFingerprintValue","#physicalProfileFile::file-selector-button,#losslessFile::file-selector-button"]){
      const border=resolve(rule(selector).border.split(" ").at(-1));
      for(const adjacent of ["--bg","--panel","--panel2"]){
        assert.ok(ratio(border,palette[adjacent])>=3,selector+" against "+adjacent);
      }
    }
    assert.equal(rule(".card").border,"1px solid var(--line)");
    assert.equal(rule(".btn.primary")["border-color"],"var(--accent)");
  });
}
