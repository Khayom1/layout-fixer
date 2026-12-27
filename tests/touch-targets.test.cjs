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
test("compact clear and copy controls reserve a 44px target without fixed-height clipping",()=>{
  const style=rule(".clear-input,.copy-inline");
  assert.equal(style["min-width"],"44px");
  assert.equal(style["min-height"],"44px");
  assert.equal(style.height,undefined);
  assert.equal(style["white-space"],"normal");
  assert.equal(style["overflow-wrap"],"anywhere");
});
test("compact header actions reserve 44px targets without flex shrinking",()=>{
  const style=rule(".iconbtn");
  assert.equal(style.width,"44px");
  assert.equal(style.height,"44px");
  assert.equal(style.flex,"0 0 44px");
});
test("pane status and actions can reflow at narrow widths",()=>{
  const style=rule(".pane-tools,.result-tools");
  assert.equal(style["flex-wrap"],"wrap");
  assert.equal(style["min-width"],"0");
  assert.equal(style["max-width"],"100%");
  assert.equal(rule(".pane-foot")["flex-wrap"],"wrap");
});
test("conversion directions and common editor actions reserve full 44px targets",()=>{
  for(const selector of [".segment button",".actions .btn,.review-controls .btn,.review-actions .btn"]){
    const style=rule(selector);
    assert.equal(style["min-width"],"44px");
    assert.equal(style["min-height"],"44px");
    assert.equal(style["max-width"],"100%");
    assert.equal(style["white-space"],"normal");
    assert.equal(style["overflow-wrap"],"anywhere");
    assert.equal(style.height,undefined);
  }
});
