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

test("history controls reserve 44px and wrap the row without clipping labels",()=>{
 for(const selector of [".history-settings select",".history-settings .btn",".history-item button"]){
  const style=rule(selector);assert.equal(style["min-width"],"44px");assert.equal(style["min-height"],"44px");assert.equal(style["max-width"],"100%");
 }
 assert.equal(rule(".history-item")["flex-wrap"],"wrap");
 assert.equal(rule(".history-item button")["white-space"],"normal");
 assert.equal(rule(".history-item button")["overflow-wrap"],"anywhere");
 assert.equal(rule(".history-text").flex,"1 1 120px");
});

test("physical and lossless controls have wrapping 44px targets while preserving native disclosure and file controls",()=>{
 for(const selector of [".lossless-actions .btn",".physical-actions button",".physical-panel select,.lossless-panel-body select",".physical-panel summary,.lossless-file-panel summary","#physicalProfileFile,#losslessFile,#physicalFingerprintValue"]){
  const s=rule(selector);assert.equal(s["min-height"],"44px");assert.equal(s["min-width"],"44px");assert.equal(s["max-width"],"100%");assert.equal(s.height,undefined);
 }
 assert.equal(rule(".physical-actions button")["overflow-wrap"],"anywhere");
 assert.equal(rule(".lossless-actions .btn")["overflow-wrap"],"anywhere");
 assert.equal(rule(".physical-panel summary,.lossless-file-panel summary")["white-space"],"normal");
 assert.equal(rule("#physicalProfileFile,#losslessFile,#physicalFingerprintValue").border,"1px solid var(--control-line)");
 const picker=rule("#physicalProfileFile::file-selector-button,#losslessFile::file-selector-button");
 assert.equal(picker["min-height"],"44px");assert.equal(picker["max-width"],"100%");
 assert.equal(picker.border,"1px solid var(--control-line)");
 const focus=rule("#physicalProfileFile:focus-visible,#losslessFile:focus-visible,#physicalFingerprintValue:focus-visible,.physical-panel summary:focus-visible,.lossless-file-panel summary:focus-visible");
 assert.equal(focus.outline,"2px solid var(--accent)");
 const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
 assert.match(html,/<details id="physicalPanel"[^>]*>\s*<summary id="physicalHeading">/);
 assert.match(html,/<details id="losslessPanel"[^>]*>\s*<summary[^>]*id="losslessFileTitle">/);
 assert.match(html,/<input type="file" id="physicalProfileFile"/);
 assert.match(html,/<input id="losslessFile" type="file"/);
});
