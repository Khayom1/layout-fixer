#!/usr/bin/env python3
"""Editor-only native Chromium acceptance on a disposable loopback origin."""
import argparse
import functools
import http.server
from pathlib import Path
import shutil
import tempfile
import threading
from chromium_fixture import Driver, verify, wait_for

HISTORY="layout-fixer-history-v41"
PREFERENCE="layout-fixer-history-mode-v1"


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        super().end_headers()
    def log_message(self,*_):
        pass


def value(driver, ident):
    return driver.js("return document.getElementById(arguments[0]).value",ident)


def input_text(driver,text):
    driver.js("""const e=document.getElementById('source');e.value=arguments[0];
       e.dispatchEvent(new Event('input',{bubbles:true}));""",text)


def choose(driver, ident, value):
    driver.js("""const e=document.getElementById(arguments[0]);e.value=arguments[1];
       e.dispatchEvent(new Event('change',{bubbles:true}));""",ident,value)


def storage(driver,key):
    return driver.js("return localStorage.getItem(arguments[0])",key)


def check_keyboard(driver):
    driver.click("#ruEn")
    driver.click("#source")
    driver.type_keys("#source","руддщ")
    driver.type_keys("#source","\ue009\ue007\ue000") # W3C Ctrl+Enter; release modifier.
    verify(value(driver,"result")=="hello","native keyboard Ctrl+Enter converts source")
    verify(driver.js("return document.activeElement.id")=="source","successful shortcut retains source focus")
    verify(storage(driver,HISTORY) is None and value(driver,"historyMode")=="off" and driver.js("return !document.querySelector('.history-item')"),
           "fresh Off conversion records no raw history")
    input_text(driver,"")
    driver.click("#convertBtn")
    verify(value(driver,"result")=="" and driver.js("return document.querySelector('#copyBtn').disabled"),
           "empty conversion leaves no stale copy action")
    verify(driver.js("return document.activeElement.id")=="source","empty conversion returns useful source focus")


def check_review(driver):
    driver.click("#ruEn")
    input_text(driver,"prefix руддщ suffix")
    driver.js("const e=document.querySelector('#source');e.focus();e.setSelectionRange(7,12,'backward')")
    driver.click("#previewSelectionBtn")
    verify(driver.js("return !document.querySelector('#reviewPanel').hidden && document.querySelector('#reviewBefore').textContent==='руддщ' && document.querySelector('#reviewAfter').textContent==='hello'"),
           "actual range before/after is visible")
    verify(driver.js("return document.activeElement.id")=="reviewTitle","preview heading receives focus")
    verify(value(driver,"source")=="prefix руддщ suffix","preview does not modify input")
    driver.click("#applyReviewBtn")
    verify(value(driver,"source")=="prefix hello suffix","explicit apply only replaces reviewed selection")
    verify(value(driver,"result")=="" and driver.js("return document.querySelector('#copyBtn').disabled"),"apply invalidates prior result")
    driver.click("#undoReviewBtn")
    verify(driver.js("""const s=document.querySelector('#source');return s.value==='prefix руддщ suffix'
       && s.selectionStart===7 && s.selectionEnd===12 && s.selectionDirection==='backward'"""),
           "native undo restores source, offsets and direction")
    input_text(driver,"руддщ цщкдв")
    driver.js("document.querySelector('#source').setSelectionRange(0,5,'backward')")
    driver.click("#previewSelectionBtn")
    driver.click("#applyReviewBtn")
    driver.js("document.querySelector('#source').setSelectionRange(6,11)")
    driver.click("#previewSelectionBtn")
    verify(driver.js("return document.querySelector('#reviewAfter').textContent==='world' && !document.querySelector('#undoReviewBtn').disabled"),
           "second preview retains last actual correction undo")
    driver.click("#cancelReviewBtn")
    driver.js("document.querySelector('#source').setSelectionRange(5,5)")
    driver.click("#previewSelectionBtn")
    verify(driver.js("return document.querySelector('#reviewPanel').hidden && !document.querySelector('#undoReviewBtn').disabled"),
           "refused empty preview retains last actual correction undo")
    driver.click("#undoReviewBtn")
    verify(driver.js("""const s=document.querySelector('#source');return s.value==='руддщ цщкдв' &&
        s.selectionStart===0 && s.selectionEnd===5 && s.selectionDirection==='backward'"""),
           "native second preview and refusal preserve original exact undo")
    input_text(driver,"keep руддщ  tail")
    driver.js("const e=document.querySelector('#source');e.focus();e.setSelectionRange(12,12)")
    driver.click("#previewLastWordBtn")
    verify(driver.js("return document.querySelector('#reviewBefore').textContent==='руддщ'"),"last complete word selected before caret")
    driver.click("#applyReviewBtn")
    verify(value(driver,"source")=="keep hello  tail","last-word replacement preserves surrounding spaces")
    driver.click("#undoReviewBtn")
    input_text(driver,"и\u0304")
    driver.click("#tgEn")
    driver.js("document.querySelector('#source').setSelectionRange(0,1)")
    driver.click("#previewSelectionBtn")
    verify(driver.js("return document.querySelector('#reviewPanel').hidden"),"native partial grapheme is refused")
    verify(storage(driver,HISTORY) is None,"selection and undo create no persistent history")


def check_history_focus(driver):
    choose(driver,"uiLang","en")
    choose(driver,"historyMode","session")
    driver.click("#ruEn")
    for text in ("руддщ","цщкдв"):
        input_text(driver,text)
        driver.click("#convertBtn")
    verify(driver.js("""const rows=[...document.querySelectorAll('.history-item')];return rows.length===2&&
      rows.every((r,i)=>{const [label,open,del]=r.children;return open.getAttribute('aria-label')==='Open history item '+(i+1)&&
        del.getAttribute('aria-label')==='Delete history item '+(i+1)&&open.getAttribute('aria-describedby')===label.id&&
        del.getAttribute('aria-describedby')===label.id&&open.getBoundingClientRect().height>=40&&del.getBoundingClientRect().width>=40;});"""),
        "native history actions have distinct labels, matching descriptions and usable target sizes")
    driver.js("window.staleHistoryDelete=document.querySelector('.history-item button:nth-of-type(2)');window.staleHistoryDelete.focus()")
    choose(driver,"uiLang","ru")
    verify(driver.js("""return document.activeElement===document.querySelector('.history-item button:nth-of-type(2)')&&
      document.activeElement.getAttribute('aria-label')==='Удалить запись истории 1'"""),"native focused history action survives locale rerender")
    driver.js("window.staleHistoryDelete.click();delete window.staleHistoryDelete")
    verify(driver.js("return document.querySelectorAll('.history-item').length===2"),"detached old history action cannot delete a current row")
    choose(driver,"uiLang","tg")
    verify(driver.js("return document.activeElement.getAttribute('aria-label')==='Ҳазфи сабти таърихи 1'"),"Tajik focused action label localized")
    choose(driver,"uiLang","en")
    driver.type_keys(".history-item button:nth-of-type(2)","\ue007")
    verify(driver.js("""return document.querySelectorAll('.history-item').length===1&&
       document.activeElement===document.querySelector('.history-item button:first-of-type')"""),"native keyboard deletion focuses next non-destructive Open")
    driver.type_keys(".history-item button:nth-of-type(2)","\ue007")
    verify(driver.js("""return !document.querySelector('.history-item')&&document.activeElement.id==='historyMode'"""),"native final deletion focuses privacy selector")
    verify(driver.js("return JSON.parse(localStorage.getItem(arguments[0])||'[]').length===0",HISTORY),"session navigation and deletion do not persist raw text")
    choose(driver,"historyMode","off")


def check_file_and_privacy(driver,origin):
    choose(driver,"historyMode","session")
    driver.click("#ruEn")
    input_text(driver,"руддщ")
    driver.click("#convertBtn")
    driver.js("""const real=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){};try{document.querySelector('#importBtn').click()}finally{HTMLInputElement.prototype.click=real;}
      const p=document.querySelector('#fileInput');const dt=new DataTransfer();
      dt.items.add(new File([new Uint8Array([255,254])],'invalid.txt'));p.files=dt.files;
      p.dispatchEvent(new Event('change',{bubbles:true}));""")
    wait_for(lambda:driver.js("return document.querySelector('#toast').textContent.includes('not valid UTF-8')"),"invalid File diagnostic")
    verify(value(driver,"source")=="руддщ" and value(driver,"result")=="hello","malformed synthetic File preserves editor")
    choose(driver,"historyMode","persistent")
    verify(storage(driver,HISTORY) is None,"opting into storage does not backfill tab-only text")
    input_text(driver,"цщкдв")
    driver.click("#convertBtn")
    verify(driver.js("const h=JSON.parse(localStorage.getItem(arguments[0]));return h.length===1&&h[0].input==='цщкдв'&&h[0].output==='world'",HISTORY),
           "explicit persistent mode saves only new conversion")
    driver.goto(origin+"/index.html")
    verify(value(driver,"historyMode")=="persistent" and storage(driver,HISTORY) is not None,"history survives actual reload")
    saved=storage(driver,HISTORY)
    input_text(driver,"unsaved draft")
    driver.click(".history-item button")
    verify("Replace the current input and result" in driver.call("GET","/alert/text"),"history replacement confirmation is explicit")
    driver.call("POST","/alert/dismiss",{})
    verify(value(driver,"source")=="unsaved draft" and value(driver,"result")=="" and storage(driver,HISTORY)==saved,"canceled history Open preserves draft and saved bytes")
    driver.click(".history-item button")
    driver.call("POST","/alert/accept",{})
    verify(value(driver,"source")=="цщкдв" and value(driver,"result")=="world" and storage(driver,HISTORY)==saved
           and driver.js("return document.activeElement.id==='source'"),"confirmed history Open restores exact input/result and focus without recording another entry")
    verify(driver.js("""const original=window.confirm,button=document.querySelector('#clearHistoryBtn'),
      key=arguments[0],before=localStorage.getItem(key);let calls=0;
      try{window.confirm=()=>{if(++calls===1){button.click();return false;}return true;};button.click();}
      finally{window.confirm=original;}
      return calls===1&&localStorage.getItem(key)===before;""",HISTORY),
           "native DOM nested Clear cannot erase data when original confirmation is cancelled")
    verify(driver.js("""const original=window.confirm,button=document.querySelector('#clearHistoryBtn'),
      control=document.querySelector('#historyMode'),key=arguments[0],before=localStorage.getItem(key),mode=control.value;
      try{window.confirm=()=>{control.value='off';control.dispatchEvent(new Event('change',{bubbles:true}));
        control.value=mode;control.dispatchEvent(new Event('change',{bubbles:true}));return true;};button.click();}
      finally{window.confirm=original;}
      return control.value===mode&&localStorage.getItem(key)===before;""",HISTORY),
           "native DOM privacy choice ABA invalidates earlier Clear confirmation")
    verify(value(driver,"source")=="цщкдв" and value(driver,"result")=="world",
           "stale clear confirmations preserve current editor")
    driver.click("#clearHistoryBtn")
    driver.call("POST","/alert/dismiss",{})
    verify(storage(driver,HISTORY) is not None,"native clear confirmation cancellation preserves data")
    driver.click("#clearHistoryBtn")
    driver.call("POST","/alert/accept",{})
    verify(driver.js("return JSON.parse(localStorage.getItem(arguments[0])||'[]').length===0",HISTORY),"explicit confirmed clear removes saved rows")
    choose(driver,"historyMode","off")
    input_text(driver,"руддщ")
    driver.click("#convertBtn")
    verify(driver.js("return JSON.parse(localStorage.getItem(arguments[0])||'[]').length===0",HISTORY)
           and storage(driver,PREFERENCE)=="off","off mode does not record later conversion")



def check_ingest_lifecycle(driver):
    # Synthetic lifecycle events and clipboard adapter on the disposable native
    # DOM only; no OS clipboard permission, data or actual BFCache claim.
    choose(driver,"uiLang","en")
    driver.click("#ruEn")
    input_text(driver,"руддщ")
    driver.click("#convertBtn")
    before=[value(driver,"source"),value(driver,"result")]
    driver.js("""window.fixtureReads=0;window.fixturePicker=0;window.fixturePayload=null;
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText(){
        window.fixtureReads++;if(window.fixturePayload!==null)return Promise.resolve(window.fixturePayload);
        return new Promise(resolve=>window.fixtureResolve=resolve);
      }}});
      window.fixturePickerClick=HTMLInputElement.prototype.click;
      HTMLInputElement.prototype.click=function(){if(this.id==='fileInput')window.fixturePicker++;else window.fixturePickerClick.call(this);};""")
    try:
        driver.click("#pasteBtn")
        verify(driver.js("return window.fixtureReads===1"),"deliberate paste starts one synthetic clipboard read")
        driver.js("""window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
          document.querySelector('#pasteBtn').click();document.querySelector('#importBtn').click();
          window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
          window.fixtureResolve('old page text');""")
        verify(driver.js("return window.fixtureReads===1 && window.fixturePicker===0"),"hidden document admits no synthetic clipboard or picker action")
        verify([value(driver,"source"),value(driver,"result")]==before,"old pending paste cannot overwrite restored DOM editor")
        driver.js("""const source=document.querySelector('#source');
          window.fixtureCompositionStart=0;window.fixtureCompositionEnd=0;
          source.addEventListener('compositionstart',()=>window.fixtureCompositionStart++,{once:true});
          source.addEventListener('compositionend',()=>window.fixtureCompositionEnd++,{once:true});
          window.fixtureBeforeIMEPicker=document.querySelector('#fileInput');
          source.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,data:'synthetic'}));
          document.querySelector('#pasteBtn').click();document.querySelector('#importBtn').click();""")
        verify(driver.js("return window.fixtureCompositionStart===1 && window.fixtureCompositionEnd===0"),"actual DOM start event received before composition ends")
        verify(driver.js("return window.fixtureReads===1 && window.fixturePicker===0 && document.querySelector('#fileInput')===window.fixtureBeforeIMEPicker"),"composition blocks both ingest actions")
        verify([value(driver,"source"),value(driver,"result")]==before,"composition retains existing editor text and result")
        driver.js("document.querySelector('#source').dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'synthetic'}))")
        verify(driver.js("return window.fixtureCompositionEnd===1"),"actual DOM end event received before new chooser")
        # Two dialog admissions, actual detached/native input nodes and
        # synthetic File/changed events; no operating-system picker opens.
        driver.js("""document.querySelector('#importBtn').click();window.oldPicker=document.querySelector('#fileInput');
          document.querySelector('#importBtn').click();window.latestPicker=document.querySelector('#fileInput');
          const d=new DataTransfer();d.items.add(new File(['old dialog text'],'old.txt'));
          window.oldPicker.files=d.files;window.fixtureOldFileReads=0;const read=File.prototype.arrayBuffer;
          File.prototype.arrayBuffer=function(){window.fixtureOldFileReads++;return read.call(this);};
          try{window.oldPicker.dispatchEvent(new Event('change',{bubbles:true}));}finally{File.prototype.arrayBuffer=read;}""")
        verify(driver.js("return window.oldPicker!==window.latestPicker&&!window.oldPicker.isConnected&&window.fixturePicker===2&&window.fixtureOldFileReads===0"),"each explicit chooser owns a distinct native input")
        verify([value(driver,"source"),value(driver,"result")]==before,"older dialog event cannot replace editor")
        driver.js("""const d=new DataTransfer();d.items.add(new File(['fresh picker text'],'new.txt'));
          window.latestPicker.files=d.files;window.latestPicker.dispatchEvent(new Event('change',{bubbles:true}));""")
        wait_for(lambda:value(driver,"source")=="fresh picker text","latest explicit chooser accepts exact file")
        input_text(driver,"руддщ");driver.click("#convertBtn")
        verify([value(driver,"source"),value(driver,"result")]==before,"restore synthetic editor for paste acceptance")
        driver.js("window.fixturePayload='😀'.repeat(524288)+'x';document.querySelector('#pasteBtn').click()")
        wait_for(lambda:driver.js("return document.querySelector('#toast').textContent.includes('Clipboard text exceeds 2 MiB')"),"oversized UTF-8 paste reports local limit")
        verify([value(driver,"source"),value(driver,"result")]==before,"oversized paste preserves existing editor")
        # A failed read must not discard the sole undo of an explicit correction.
        driver.js("document.querySelector('#source').setSelectionRange(0,5)")
        driver.click("#previewSelectionBtn")
        driver.click("#applyReviewBtn")
        verify(value(driver,"source")=="hello" and driver.js("return !document.querySelector('#undoReviewBtn').disabled"),"selection correction creates undo before failed ingest")
        driver.js("window.fixturePayload='😀'.repeat(524288)+'x';document.querySelector('#pasteBtn').click()")
        wait_for(lambda:driver.js("return document.querySelector('#toast').textContent.includes('Clipboard text exceeds 2 MiB')"),"failed paste while correction undo exists")
        verify(value(driver,"source")=="hello" and driver.js("return !document.querySelector('#undoReviewBtn').disabled"),"failed paste retains exact undo")
        driver.click("#undoReviewBtn")
        verify([value(driver,"source"),value(driver,"result")]==before,"undo after failed paste restores exact editor and result")
        driver.js("window.fixturePayload='fresh synthetic text';document.querySelector('#pasteBtn').click()")
        wait_for(lambda:value(driver,"source")=="fresh synthetic text","explicit fresh paste succeeds after invalidation")
        verify(value(driver,"result")=="" and driver.js("return document.querySelector('#copyBtn').disabled"),"fresh paste invalidates the old result")
    finally:
        driver.js("HTMLInputElement.prototype.click=window.fixturePickerClick;delete navigator.clipboard;")


def check_viewports(driver):
    for lang in ("en","ru","tg"):
        choose(driver,"uiLang",lang)
        for width in (320,360):
            driver.call("POST","/goog/cdp/execute",{"cmd":"Emulation.setDeviceMetricsOverride",
                "params":{"width":width,"height":800,"deviceScaleFactor":1,"mobile":False}})
            dims=driver.js("""const width=innerWidth;
              const list=[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length)
                .map(e=>{const r=e.getBoundingClientRect();return {name:e.id||e.className?.baseVal||e.className||e.tagName,
                  left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width)}})
                .filter(r=>r.left < -1 || r.right > width+1).slice(0,15);
              return {viewport:width,scroll:document.documentElement.scrollWidth,overflowing:list}""")
            verify(dims["viewport"]==width and dims["scroll"]<=width,
                   f"{lang} {width}px viewport has no horizontal overflow: {dims}")
            header=driver.js("""return ['#uiLang','#themeBtn','#helpBtn'].map(s=>{
              const e=document.querySelector(s),r=e.getBoundingClientRect();
              return {id:e.id,left:r.left,right:r.right,width:r.width,height:r.height};})""")
            verify(all(r["width"]>0 and r["height"]>0 and r["left"]>=-1 and r["right"]<=width+1 for r in header),
                   f"{lang} {width}px all header controls visible: {header}")
            rect=driver.js("""const button=document.querySelector('#convertBtn');
              button.scrollIntoView({block:'center',inline:'nearest'});
              const r=button.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,
                height:r.height,order:!!(document.querySelector('#source').compareDocumentPosition(button)&Node.DOCUMENT_POSITION_FOLLOWING),
                beforeHistory:!!(button.compareDocumentPosition(document.querySelector('#history'))&Node.DOCUMENT_POSITION_FOLLOWING)}""")
            verify(rect["height"]>0 and rect["left"]>=-1 and rect["right"]<=width+1 and rect["top"]>=-1 and rect["bottom"]<=801 and rect["order"] and rect["beforeHistory"],
                   f"{lang} {width}px primary action reachable after input and before history")


def zoom_metrics(driver):
    return driver.js("""return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
        pinch:visualViewport.scale,scroll:document.documentElement.scrollWidth}""")


def check_page_zoom(driver, baseline):
    actual=zoom_metrics(driver)
    verify(abs(actual["dpr"]/baseline["dpr"]-2)<0.05
           and abs(actual["width"]/baseline["width"]-0.5)<0.03
           and abs(actual["pinch"]-1)<0.01,
           f"actual browser page zoom 200% (not pinch/CSS emulation): {baseline} -> {actual}")
    for lang in ("en","ru","tg"):
        choose(driver,"uiLang",lang)
        metrics=zoom_metrics(driver)
        verify(metrics["scroll"]<=metrics["width"],
               f"{lang} 200% page zoom has no horizontal overflow: {metrics}")
        for selector in ("label[for='source']","#source","label[for='result']","#result",
                         "#convertBtn","#swapBtn","#pasteBtn","#importBtn","#downloadBtn",
                         "#clearBtn","#previewSelectionBtn","#historyMode","#clearHistoryBtn"):
            rect=driver.js("""const e=document.querySelector(arguments[0]);e.scrollIntoView({block:'center',inline:'nearest'});
              const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,
                width:r.width,height:r.height,viewport:innerWidth,vheight:innerHeight}""",selector)
            verify(rect["width"]>0 and rect["height"]>0 and rect["left"]>=-1 and rect["right"]<=rect["viewport"]+1
                   and rect["top"]>=-1 and rect["bottom"]<=rect["vheight"]+1,
                   f"{lang} 200% control is reachable: {selector}: {rect}")
        driver.click("#ruEn")
        input_text(driver,"руддщ")
        driver.click("#convertBtn")
        verify(value(driver,"result")=="hello",f"{lang} actual conversion works at 200% zoom")
    verify(storage(driver,HISTORY) is None,"zoomed conversion retains default Off privacy")


def run(root):
    with tempfile.TemporaryDirectory(prefix="layout-editor-") as temporary:
        work=Path(temporary);site=work/"site";site.mkdir();(work/"downloads").mkdir()
        # Serve unchanged editor resources only. Deliberately omit the service worker
        # so this diagnostic cannot consume a cached or cross-PR app release.
        for name in ("index.html","app.js","layout_fixer_detection.js","manifest.webmanifest","assets/icon.svg","assets/layout-fixer-hero.svg","physical-loader.37245e38937f030a.js","physical-panel.19ca02941a14f251.js","lossless-panel.879304d4153fccde.js","lossless-worker.d47dea7070e50e09.js"):
            target=site/name;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(root/name,target)
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=site))
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        driver=None
        try:
            driver=Driver(work)
            origin=f"http://127.0.0.1:{server.server_port}"
            driver.goto(origin+"/index.html")
            wait_for(lambda:driver.js("return !document.querySelector('#reviewControls').hidden"),"editor scripts")
            baseline=zoom_metrics(driver)
            check_keyboard(driver)
            check_review(driver)
            check_file_and_privacy(driver,origin)
            check_history_focus(driver)
            check_ingest_lifecycle(driver)
            check_viewports(driver)
            driver.close();driver=None
            zoom_work=work/"zoom-profile";zoom_work.mkdir();(zoom_work/"downloads").mkdir()
            driver=Driver(zoom_work,page_zoom=2.0)
            driver.goto(origin+"/index.html")
            wait_for(lambda:driver.js("return !document.querySelector('#reviewControls').hidden"),"zoomed editor scripts")
            check_page_zoom(driver,baseline)
        finally:
            if driver:driver.close()
            server.shutdown();server.server_close();thread.join(timeout=5)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    run(parser.parse_args().root.resolve())
