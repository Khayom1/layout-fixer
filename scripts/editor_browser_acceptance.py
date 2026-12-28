#!/usr/bin/env python3
"""Editor-only native Chromium acceptance on a disposable loopback origin."""
import argparse
import functools
import http.server
from pathlib import Path
import shutil
import tempfile
import threading
from chromium_fixture import Driver, verify, wait_for, stage_current_shell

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


def check_literal_input_hints(driver):
    # Desktop WebDriver DOM/keyboard evidence only, not mobile keyboard evidence.
    for lang in ("en", "ru", "tg"):
        choose(driver, "uiLang", lang)
        verify(driver.js("""return ['source','physicalInput','physicalJson'].every(id=>{
          const e=document.getElementById(id);return e instanceof HTMLTextAreaElement
            && e.getAttribute('autocorrect')==='off' && e.getAttribute('autocapitalize')==='off'
            && e.getAttribute('autocomplete')==='off' && e.getAttribute('spellcheck')==='false'
            && !e.hasAttribute('inputmode') && !e.disabled && !e.readOnly && e.labels.length>0;
          });"""), f"{lang} literal textareas request no correction/capitalization, retain labels and text keyboard")
    choose(driver, "uiLang", "en")
    driver.click("#source")
    driver.type_keys("#source", "wso-=m Wso-=m")
    verify(value(driver, "source")=="wso-=m Wso-=m",
           "desktop ordinary textarea preserves deliberate lower and uppercase")
    input_text(driver, "")
    driver.click("#openPhysicalPanel")
    wait_for(lambda:driver.js("return !document.querySelector('#physicalPanel').hidden && document.querySelector('#physicalPanel').open"),"physical preview available")
    choose(driver, "physicalCaps", "off")
    for text, expected in (("wso-=m", "қҷҳғӯӣ"), ("Wso-=m", "Қҷҳғӯӣ")):
        driver.js("const e=document.querySelector('#physicalInput');e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))")
        driver.click("#physicalInput")
        driver.type_keys("#physicalInput", text)
        verify(value(driver, "physicalInput")==text and value(driver, "physicalOutput")=="",
               "desktop physical input preserved before deliberate preview: "+text)
        driver.click("#physicalPreview")
        verify(value(driver,"physicalOutput")==expected and value(driver,"physicalInput")==text,
               "desktop physical preview preserves exact case: "+text)
    # Real DOM synthetic composition dispatch; no OS IME is used.
    driver.js("""const e=document.querySelector('#physicalInput');e.focus();
      e.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      e.value='wso-=m';e.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true,inputType:'insertCompositionText'}));
      document.querySelector('#physicalPreview').click()""")
    verify(driver.js("return document.querySelector('#physicalPreview').disabled && document.querySelector('#physicalOutput').value==='' && document.activeElement.id==='physicalInput'"),"physical composing input clears stale preview and blocks conversion without focus movement")
    driver.js("document.querySelector('#physicalInput').dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}))")
    verify(driver.js("return !document.querySelector('#physicalPreview').disabled && document.querySelector('#physicalOutput').value===''"),"physical composition ends without automatic preview")
    driver.click("#physicalPreview")
    verify(value(driver,"physicalOutput")=="қҷҳғӯӣ","fresh explicit preview after composition")
    driver.click("#physicalCustomHeading")
    driver.js("""const e=document.querySelector('#physicalJson');e.focus();e.value='{"version":1';
      e.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      document.querySelector('#physicalImport').click();
      document.querySelector('#physicalClear').click();""")
    verify(driver.js("""return document.querySelector('#physicalJson').value==='{"version":1' &&
      document.querySelector('#physicalImport').disabled && document.querySelector('#physicalProfileFile').disabled"""),"composing JSON cannot be imported, overwritten or cleared")
    driver.js("document.querySelector('#physicalJson').dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}))")
    verify(driver.js("return !document.querySelector('#physicalImport').disabled && !document.querySelector('#physicalProfileFile').disabled"),"JSON import and file chooser reenabled after composition")
    # Synthetic visibility and a held digest adapter; no clipboard or actual fingerprint bytes.
    driver.js("""window.fixturePhysicalHidden=Object.getOwnPropertyDescriptor(document,'hidden');
      window.fixturePhysicalDigest=Object.getOwnPropertyDescriptor(crypto.subtle,'digest');
      window.fixturePhysicalDigests=[];
      Object.defineProperty(crypto.subtle,'digest',{configurable:true,value:()=>new Promise(resolve=>fixturePhysicalDigests.push(resolve))});
      const q=id=>document.getElementById('physical'+id);
      window.fixturePhysicalBefore=[q('Input').value,q('Output').value,q('Json').value,q('Status').textContent,q('ImportStatus').textContent,q('InspectStatus').textContent];
      Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
      for(const name of ['Import','Remove','Clear','Preview','Inspect','Fingerprint'])q(name).dispatchEvent(new MouseEvent('click',{bubbles:true}));""")
    try:
        verify(driver.js("""const q=id=>document.getElementById('physical'+id);
          return JSON.stringify([q('Input').value,q('Output').value,q('Json').value,q('Status').textContent,q('ImportStatus').textContent,q('InspectStatus').textContent])===JSON.stringify(fixturePhysicalBefore)
            && fixturePhysicalDigests.length===0 && q('FingerprintValue').value==='';"""),"hidden explicit physical actions do not change input, preview or configuration")
        driver.js("""Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));
          document.querySelector('#physicalFingerprint').click();""")
        verify(driver.js("return fixturePhysicalDigests.length===1"),"fresh visible action starts one synthetic digest")
        driver.js("""Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
          Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));
          for(let i=0;i<5;i++)document.querySelector('#physicalFingerprint').click();""")
        verify(driver.js("""return fixturePhysicalDigests.length===1&&document.querySelector('#physicalFingerprint').getAttribute('aria-disabled')==='true'
          && document.querySelector('#physicalFingerprintValue').value===''&&document.querySelector('#physicalFingerprintStatus').textContent==='';"""),"visibility ABA clears feedback but retains exact pending digest")
        driver.js("fixturePhysicalDigests[0](new Uint8Array(32).buffer)")
        wait_for(lambda:driver.js("return document.querySelector('#physicalFingerprint').getAttribute('aria-disabled')==='false'"),"old digest settles without disclosure")
        verify(driver.js("return document.querySelector('#physicalFingerprintValue').value===''&&document.querySelector('#physicalFingerprintStatus').textContent===''"),"old synthetic digest never disclosed")
        driver.click("#physicalFingerprint")
        verify(driver.js("return fixturePhysicalDigests.length===2"),"explicit fresh action starts second digest only after settlement")
        driver.js("fixturePhysicalDigests[1](new Uint8Array(32).fill(7).buffer)")
        wait_for(lambda:driver.js("return document.querySelector('#physicalFingerprintValue').value==='07'.repeat(32)"),"fresh visible synthetic adapter result disclosed")
    finally:
        driver.js("""if(fixturePhysicalHidden)Object.defineProperty(document,'hidden',fixturePhysicalHidden);else delete document.hidden;
          if(fixturePhysicalDigest)Object.defineProperty(crypto.subtle,'digest',fixturePhysicalDigest);else delete crypto.subtle.digest;
          document.dispatchEvent(new Event('visibilitychange'));""")
    verify(value(driver,"source")=="" and value(driver,"result")=="" and storage(driver,HISTORY) is None,
           "physical literal preview does not change ordinary editor or store history")
    driver.click("#physicalClear")
    driver.click("#physicalHeading")
    verify(driver.js("return !document.querySelector('#physicalPanel').open"),"physical panel collapsed after explicit check")


def check_recovered_feedback(driver):
    for lang, pending, converted, shortcut in (
        ("en","Not converted","Converted","In input: Ctrl / ⌘ + Enter to convert"),
        ("ru","Не преобразовано","Преобразовано","В поле ввода: Ctrl / ⌘ + Enter — преобразовать"),
        ("tg","Табдил нашудааст","Табдил ёфт","Дар майдони воридкунӣ: Ctrl / ⌘ + Enter барои табдил"),
    ):
        choose(driver,"uiLang",lang)
        driver.click("#clearBtn");driver.click("#ruEn")
        verify(driver.js("""const a=document.querySelector('#source'),b=document.querySelector('#result');
          const status=document.querySelector('#resultStatus'),c=document.querySelector('#convertBtn'),h=document.querySelector('#sourceShortcut');
          return a.labels.length===1 && b.labels.length===1 && a.getAttribute('aria-describedby')==='inputLang sourceShortcut detectLabel ordinaryConvertHelp'
            && b.getAttribute('aria-describedby')==='outputLang resultCount resultStatus'
            && a.getAttribute('aria-keyshortcuts')==='Control+Enter Meta+Enter' && c.getAttribute('aria-describedby')===h.id+' ordinaryConvertHelp'
            && h.textContent===arguments[0] && status.getAttribute('role')==='status'
            && status.getAttribute('aria-live')==='polite' && status.getAttribute('aria-atomic')==='true'
            && document.querySelector('#directionGroup').getAttribute('aria-describedby')==='detectLabel layoutMethodNote';""",shortcut),
               f"{lang} localized source shortcut and generic status descriptions")
        before_help=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY),storage(driver,PREFERENCE))
        driver.type_keys("#helpBtn","\ue007")
        verify(driver.js("return document.activeElement.id==='helpBtn'&&!document.querySelector('#workflowHelp').hidden&&document.querySelector('#helpBtn').getAttribute('aria-expanded')==='true'&&document.querySelector('#workflowHelpShortcut').textContent===arguments[0]",shortcut),f"{lang} keyboard Help opens persistent localized guide and retains input-only shortcut")
        verify(driver.js("""const n=document.querySelector('#layoutMethodNote'),p=document.querySelector('#openPhysicalPanel'),s=document.querySelector('#source');
          return /~g → ғ/.test(n.textContent)&&/- → ғ/.test(n.textContent)&&p.getAttribute('aria-describedby')===n.id
          &&!!(p.compareDocumentPosition(s)&Node.DOCUMENT_POSITION_FOLLOWING)&&document.querySelectorAll('#openPhysicalPanel').length===1;"""),f"{lang} visible physical-vs-conventional choice precedes input")
        driver.type_keys("#helpBtn","\ue007")
        verify(driver.js("return document.querySelector('#workflowHelp').hidden&&document.querySelector('#helpBtn').getAttribute('aria-expanded')==='false'"),f"{lang} keyboard Help closes without focus transfer")
        verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY),storage(driver,PREFERENCE))==before_help,f"{lang} Help does not change editor or history")
        driver.js("""window.__feedback=[0,0,0];window.__feedbackObservers=['#resultStatus','#historyPrivacyNotice','#detectLabel'].map((s,i)=>{
          const o=new MutationObserver(records=>window.__feedback[i]+=records.length);o.observe(document.querySelector(s),{childList:true,characterData:true,subtree:true});return o;});""")
        try:
            for text in ("р","ру","руддщ"):input_text(driver,text)
            verify(driver.js("return window.__feedback.join(',')==='1,0,0' && document.querySelector('#resultStatus').textContent===arguments[0]",pending),
                   f"{lang} one generic stale-result mutation, unchanged privacy/mode text")
            driver.js("""const e=document.querySelector('#source');e.focus();
              for(const [flags,consume] of [[{ctrlKey:true,repeat:true},true],[{ctrlKey:true,shiftKey:true},false],
                [{ctrlKey:true,altKey:true},false],[{ctrlKey:true,metaKey:true},false],[{ctrlKey:true,isComposing:true},false]]){
                const ev=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,...flags});
                if(e.dispatchEvent(ev)===consume || ev.defaultPrevented!==consume || document.querySelector('#result').value!=='')throw Error('unexpected shortcut');
              }""")
            driver.click("#convertBtn")
            verify(driver.js("""return window.__feedback.join(',')==='2,0,0' && document.querySelector('#resultStatus').textContent===arguments[0]
               && document.querySelector('#result').value==='hello'""",converted),
                   f"{lang} one explicit result mutation, rejected chords did not convert")
            choose(driver,"uiLang",lang)
            verify(driver.js("return window.__feedback.join(',')==='2,0,0'"),f"{lang} unchanged locale does not rewrite status")
        finally:
            driver.js("window.__feedbackObservers.forEach(o=>o.disconnect());delete window.__feedbackObservers;delete window.__feedback")
        verify(storage(driver,HISTORY) is None, f"{lang} default Off stays local and records no history")
    choose(driver,"uiLang","en")
    driver.click("#clearBtn")



def check_ordinary_full_conversion_limit(driver):
    # Synthetic direct DOM input, not native OS paste or a device benchmark.
    verify(value(driver,"historyMode")=="off" and storage(driver,HISTORY) is None,
        "full-conversion limit fixture starts in default private mode")
    for locale,notice in (
        ("en","Input exceeds 2 MiB of UTF-8. Split it into smaller parts to convert."),
        ("ru","Ввод превышает 2 МиБ UTF-8. Разделите текст на меньшие части для преобразования."),
        ("tg","Матни воридотӣ аз 2 МиБ UTF-8 зиёд аст. Барои табдил онро ба қисмҳои хурдтар ҷудо кунед.")
    ):
        choose(driver,"uiLang",locale);driver.click("#ruEn")
        driver.js("""const s=document.querySelector('#source'),max=2*1024*1024;
          s.value=arguments[0]==='en'?'a'.repeat(max)+'b':'😀'.repeat(max/4)+'b';
          s.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',isComposing:false}));
          s.setSelectionRange(0,1,'backward');""",locale)
        verify(driver.js("return document.querySelector('#ordinaryConvertHelp').textContent.includes('UTF-8')&&document.querySelector('#ordinaryConvertHelp').getBoundingClientRect().height>0"),"localized visible ordinary conversion limit")
        driver.click("#convertBtn")
        verify(driver.js("""const s=document.querySelector('#source'),max=2*1024*1024;
          const expected=arguments[0]==='en'?'a'.repeat(max)+'b':'😀'.repeat(max/4)+'b';
          return s.value===expected&&document.querySelector('#result').value===''&&
            document.querySelector('#toast').textContent===arguments[1]&&s.selectionStart===0&&s.selectionEnd===1&&
            s.selectionDirection==='backward'&&s.value.length===expected.length;""",locale,notice)
            and storage(driver,HISTORY) is None,"over-limit synthetic editor input remains exact with no result/history: "+locale)
    # Exact byte boundary still works, then clear the synthetic disposable text.
    driver.js("""const s=document.querySelector('#source');s.value='😀'.repeat(2*1024*1024/4);
      s.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',isComposing:false}));""")
    driver.click("#convertBtn")
    verify(driver.js("return document.querySelector('#result').value===document.querySelector('#source').value&&document.querySelector('#result').value.length===2*1024*1024/2")
           and storage(driver,HISTORY) is None,"exact two MiB synthetic input remains supported and private")
    driver.click("#clearBtn");choose(driver,"uiLang","en")


def check_control_semantics(driver):
    # Real WebDriver computed accessible names and keyboard activation. This
    # fixture does not stand in for listening with TalkBack or another AT.
    names={
        "en":("Light theme",["RU → EN — Russian to English","EN → RU — English to Russian","TJ → EN — Tajik to English","EN → TJ — English to Tajik","AUTO — Automatic detection"]),
        "ru":("Светлая тема",["RU → EN — с русского на английский","EN → RU — с английского на русский","TJ → EN — с таджикского на английский","EN → TJ — с английского на таджикский","АВТО — Автоопределение"]),
        "tg":("Мавзӯи равшан",["RU → EN — аз русӣ ба англисӣ","EN → RU — аз англисӣ ба русӣ","TJ → EN — аз тоҷикӣ ба англисӣ","EN → TJ — аз англисӣ ба тоҷикӣ","ХУДКОР — Муайянкунии худкор"])
    }
    controls=["ruEn","enRu","tgEn","enTg","auto"]
    theme_key="layout-fixer-theme"
    input_text(driver,"synthetic accessibility draft")
    before=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY),storage(driver,PREFERENCE))
    original=driver.js("return document.documentElement.classList.contains('light')")
    stored=storage(driver,theme_key)
    verify(driver.js("return document.querySelector('#themeBtn').getAttribute('aria-pressed')===String(document.documentElement.classList.contains('light'))"),
           "initial theme pressed state matches applied document")
    # A synthetic preference failure affects only this disposable test origin.
    driver.js("""window.__themeSetItem=Storage.prototype.setItem;
      const old=window.__themeSetItem,key=arguments[0];
      Storage.prototype.setItem=function(k,v){if(k===key)throw Error('fixture theme write denied');return old.call(this,k,v);};""",theme_key)
    try:
        driver.type_keys("#themeBtn","\ue007")
        verify(driver.js("""return document.activeElement.id==='themeBtn' &&
          document.documentElement.classList.contains('light')!==arguments[0] &&
          document.querySelector('#themeBtn').getAttribute('aria-pressed')===String(!arguments[0])""",original),
               "keyboard light-theme toggle reports applied state despite refused storage write")
        verify(storage(driver,theme_key)==stored,"refused theme write preserves saved preference")
        for lang,(theme_name,directions) in names.items():
            choose(driver,"uiLang",lang)
            verify(driver.call("GET",f"/element/{driver.element('#themeBtn')}/computedlabel")==theme_name,
                   f"{lang} computed light-theme toggle name stays stable")
            verify(driver.js("return document.querySelector('#themeBtn').getAttribute('aria-pressed')===String(!arguments[0])",original),
                   f"{lang} locale switch does not change applied theme")
            for ident,expected in zip(controls,directions):
                selector="#"+ident
                verify(driver.call("GET",f"/element/{driver.element(selector)}/computedlabel")==expected,
                       f"{lang} {ident} computed name contains visible code and full localized direction")
                verify(driver.js("""const e=document.getElementById(arguments[0]);return e.textContent.trim()!=='' &&
                    e.getAttribute('aria-label').startsWith(e.textContent.trim()+' — ');""",ident),
                       f"{lang} {ident} exact visible label is a prefix of accessible name")
                driver.type_keys(selector,"\ue007")
                verify(driver.js("""return document.activeElement.id===arguments[0] &&
                  document.getElementById(arguments[0]).getAttribute('aria-pressed')==='true' &&
                  document.querySelectorAll('#directionGroup [aria-pressed=true]').length===1""",ident),
                       f"{lang} {ident} keyboard activation retains focus and exactly one pressed direction")
            verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY),storage(driver,PREFERENCE))==before,
                   f"{lang} accessible direction and theme changes preserve editor and history")
    finally:
        # Return to the exact original applied theme without changing saved bytes.
        try:
            if driver.js("return document.documentElement.classList.contains('light')")!=original:
                driver.type_keys("#themeBtn","\ue007")
        finally:
            driver.js("Storage.prototype.setItem=window.__themeSetItem;delete window.__themeSetItem")
    verify(storage(driver,theme_key)==stored and driver.js("return document.querySelector('#themeBtn').getAttribute('aria-pressed')===String(document.documentElement.classList.contains('light'))"),
           "restored applied theme, unchanged saved preference and matching pressed state")
    choose(driver,"uiLang","en")
    driver.click("#clearBtn")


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


def check_review_direction_context(driver):
    # The focused title and Apply refer to the same visible localized
    # direction; no raw before/after text is added to accessible descriptions.
    labels={
        "en":("Russian → English","Tajik → English","English → Tajik"),
        "ru":("Русский → Английский","Таджикский → Английский","Английский → Таджикский"),
        "tg":("Русӣ → Англисӣ","Тоҷикӣ → Англисӣ","Англисӣ → Тоҷикӣ"),
    }
    try:
        for language,directions in labels.items():
            choose(driver,"uiLang",language)
            for button,text,direction in zip(("ruEn","auto","enTg"),("руддщ","ғ","~g"),directions):
                driver.click("#"+button)
                input_text(driver,text)
                driver.js("const e=document.querySelector('#source');e.focus();e.setSelectionRange(0,e.value.length,'backward')")
                before=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY),storage(driver,PREFERENCE))
                driver.click("#previewSelectionBtn")
                verify(driver.js("""const d=document.querySelector('#reviewDirection');
                  return document.activeElement.id==='reviewTitle'&&!document.querySelector('#reviewPanel').hidden&&
                    d.textContent===arguments[0]&&['reviewTitle','applyReviewBtn'].every(id=>{
                      const e=document.getElementById(id);
                      return e.getAttribute('aria-describedby')==='reviewDirection'&&
                        document.getElementById(e.getAttribute('aria-describedby'))===d;
                    });""",direction),"focused review and Apply describe exact visible "+language+" "+direction)
                verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY),storage(driver,PREFERENCE))==before,
                       "review direction description leaves editor/history unchanged")
                driver.click("#cancelReviewBtn")
                verify(driver.js("return document.querySelector('#reviewPanel').hidden&&document.querySelector('#reviewDirection').textContent===''&&document.activeElement.id==='source'"),
                       "cancel clears direction text and returns focus")
    finally:
        choose(driver,"uiLang","en")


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
    saved=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))
    for language,notice in (("en","Nothing to swap"),("ru","Нет текста для обмена"),("tg","Барои иваз кардан натиҷа нест")):
        choose(driver,"uiLang",language)
        driver.click("#swapBtn")
        verify(driver.js("""const s=document.querySelector('#source');return !document.querySelector('#reviewPanel').hidden&&
            document.querySelector('#reviewAfter').textContent==='world'&&!document.querySelector('#undoReviewBtn').disabled&&
            s.selectionStart===6&&s.selectionEnd===11&&document.querySelector('#toast').textContent===arguments[0];""",notice)
            and (value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==saved,
            "empty Swap retains exact editor, pending preview and Undo: "+language)
    choose(driver,"uiLang","en")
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
    hints={"en":"Select the full intended text; nearby punctuation may represent layout letters.",
           "ru":"Выделите весь нужный текст: соседние знаки могут обозначать буквы раскладки.",
           "tg":"Тамоми матни лозимро интихоб кунед: аломатҳои ҳамсоя метавонанд ҳарфҳои раскладка бошанд."}
    for language,hint in hints.items():
        choose(driver,"uiLang",language)
        for button,text,corrected in (("enRu",".,rf","юбка"),("enRu","[kt,","хлеб"),("enTg","~g","ғ"),("enRu",".\u0301rf","ю\u0301ка"),("enTg","~\uFE0Fg","Ё\uFE0Fп")):
            driver.click("#"+button)
            input_text(driver,text)
            driver.js("const e=document.querySelector('#source');e.setSelectionRange(e.value.length,e.value.length)")
            driver.click("#previewLastWordBtn")
            verify(driver.js("return document.querySelector('#reviewPanel').hidden && document.querySelector('#toast').textContent===arguments[0]",hint)
                   and value(driver,"source")==text,"localized last-word refusal for "+language+" "+text)
            driver.js("const e=document.querySelector('#source');e.setSelectionRange(0,e.value.length)")
            driver.click("#previewSelectionBtn")
            verify(driver.js("return document.querySelector('#reviewAfter').textContent===arguments[0]",corrected),"explicit full selection remains available")
    pair_hints={"en":"Select the whole two-character Tajik layout sequence (for example, ~g).",
                "ru":"Выделите всю двухсимвольную последовательность таджикской раскладки (например, ~g).",
                "tg":"Тамоми пайдарпаии дуаломатии раскладкаи тоҷикиро интихоб кунед (масалан, ~g)."}
    for language,hint in pair_hints.items():
        choose(driver,"uiLang",language)
        driver.click("#enTg")
        input_text(driver,"A ~g Z")
        before=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))
        for start,end in ((2,3),(3,4)):
            driver.js("const e=document.querySelector('#source');e.setSelectionRange(arguments[0],arguments[1],'backward')",start,end)
            driver.click("#previewSelectionBtn")
            verify(driver.js("""const s=document.querySelector('#source');return document.querySelector('#reviewPanel').hidden&&document.querySelector('#applyReviewBtn').disabled&&
               document.querySelector('#toast').textContent===arguments[0]&&s.selectionStart===arguments[1]&&
               s.selectionEnd===arguments[2]&&s.selectionDirection==='backward';""",hint,start,end)
                   and (value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==before,
                   "partial Tajik conversion token refuses without touching editor/history: "+language)
        driver.js("document.querySelector('#source').setSelectionRange(2,4,'backward')")
        driver.click("#previewSelectionBtn")
        verify(driver.js("return document.querySelector('#reviewAfter').textContent==='ғ'"),"complete Tajik two-key range previews exactly")
        driver.click("#applyReviewBtn")
        verify(value(driver,"source")=="A ғ Z","complete Tajik pair replaces only reviewed range")
        driver.click("#undoReviewBtn")
        verify(driver.js("""const s=document.querySelector('#source');return s.value==='A ~g Z'&&
            s.selectionStart===2&&s.selectionEnd===4&&s.selectionDirection==='backward';""")
               and storage(driver,HISTORY)==before[2],"undo restores full token and history: "+language)
    choose(driver,"uiLang","en")
    driver.click("#enRu")
    input_text(driver,"rf .,rf")
    driver.js("document.querySelector('#source').setSelectionRange(0,2)")
    driver.click("#previewSelectionBtn");driver.click("#applyReviewBtn")
    driver.js("const e=document.querySelector('#source');e.setSelectionRange(e.value.length,e.value.length)")
    driver.click("#previewLastWordBtn")
    verify(driver.js("return document.querySelector('#reviewPanel').hidden&&!document.querySelector('#undoReviewBtn').disabled"),"ambiguous refusal preserves previous undo")
    driver.click("#undoReviewBtn")
    verify(value(driver,"source")=="rf .,rf","prior exact undo after ambiguous refusal")
    # Explicit keyboard-token review includes mapped punctuation, while the
    # earlier Unicode last-word refusal remains unchanged.
    for language,label in (
            ("en","Preview keyboard token (incl. punctuation)"),
            ("ru","Предпросмотр клавиатурного токена (со знаками)"),
            ("tg","Пешнамоиши токени клавиатура (бо аломатҳо)")):
        choose(driver,"uiLang",language)
        driver.click("#enRu")
        input_text(driver,"keep .,rf  tail")
        driver.js("const e=document.querySelector('#source');e.focus();e.setSelectionRange(10,10)")
        verify(driver.js("""const b=document.querySelector('#previewKeyboardTokenBtn'),h=document.getElementById(b.getAttribute('aria-describedby'));
            return !b.disabled&&b.textContent===arguments[0]&&h&&h.textContent.trim();""",label),"localized explicit keyboard-token label and help: "+language)
        driver.click("#previewKeyboardTokenBtn")
        verify(driver.js("""return document.querySelector('#reviewBefore').textContent==='.,rf'&&document.querySelector('#reviewAfter').textContent==='юбка'&&
            document.querySelector('#reviewDirection').textContent.trim()&&document.activeElement.id==='reviewTitle'""")
            and value(driver,"source")=="keep .,rf  tail","keyboard token preview exact punctuation and focus: "+language)
        driver.click("#applyReviewBtn")
        verify(value(driver,"source")=="keep юбка  tail","keyboard token applies exact reviewed range: "+language)
        driver.click("#undoReviewBtn")
        verify(driver.js("const e=document.querySelector('#source');return e.value==='keep .,rf  tail'&&e.selectionStart===10&&e.selectionEnd===10"),
            "keyboard token Undo restores original caret and text: "+language)
    choose(driver,"uiLang","en")
    driver.click("#enTg");input_text(driver,"~g~i")
    driver.js("const e=document.querySelector('#source');e.setSelectionRange(1,1)")
    driver.click("#previewKeyboardTokenBtn")
    verify(driver.js("return document.querySelector('#reviewPanel').hidden"),"partial Tajik keyboard token refused")
    driver.js("const e=document.querySelector('#source');e.setSelectionRange(e.value.length,e.value.length)")
    driver.click("#previewKeyboardTokenBtn")
    verify(driver.js("return document.querySelector('#reviewBefore').textContent==='~g~i'&&document.querySelector('#reviewAfter').textContent==='ғӣ'"),"complete Tajik two-key sequences previewed")
    driver.click("#cancelReviewBtn")
    driver.click("#auto")
    verify(driver.js("return document.querySelector('#previewKeyboardTokenBtn').disabled"),"AUTO cannot invoke keyboard-token preview")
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
        del.getAttribute('aria-describedby')===label.id&&[open,del].every(e=>e.getBoundingClientRect().height>=43.99&&e.getBoundingClientRect().width>=43.99);});"""),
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
    # Exact current durability is distinct from the chosen preference.
    # Deny only the synthetic history write, and restore the real method
    # before reloading this disposable origin.
    denied={
      "en":"The latest conversion is in this tab. Saving it on this device could not be confirmed.",
      "ru":"Последнее преобразование находится в этой вкладке. Не удалось подтвердить его сохранение на устройстве.",
      "tg":"Табдили охирин дар ҳамин ҷадвал аст. Захира шудани он дар дастгоҳ тасдиқ нашуд.",
    }
    prior_history=storage(driver,HISTORY)
    driver.js("""window.historyWriteFixture=Storage.prototype.setItem;window.historyDeniedWrites=0;
      const key=arguments[0],old=window.historyWriteFixture;
      Storage.prototype.setItem=function(k,v){if(k===key){window.historyDeniedWrites++;throw Error('synthetic history write denied');}
        return old.call(this,k,v);};""",HISTORY)
    try:
        for number,(lang,message) in enumerate(denied.items(),1):
            choose(driver,"uiLang",lang)
            input_text(driver,"руддщ")
            driver.click("#convertBtn")
            verify(driver.js("""return document.querySelector('#historyPrivacyNotice').textContent===arguments[0]&&
              document.querySelector('#historyMode').value==='persistent'&&
              document.querySelector('.history-item .history-text').textContent==='руддщ'&&window.historyDeniedWrites===arguments[1];""",message,number)
              and value(driver,"result")=="hello" and storage(driver,HISTORY)==prior_history,
              "denied history write is reported accurately without extra writes "+lang)
    finally:
        driver.js("Storage.prototype.setItem=window.historyWriteFixture;delete window.historyWriteFixture;delete window.historyDeniedWrites")
        choose(driver,"uiLang","en")
    driver.goto(origin+"/index.html")
    verify(value(driver,"historyMode")=="persistent" and storage(driver,HISTORY) is not None,"history survives actual reload")
    saved=storage(driver,HISTORY)
    input_text(driver,"unsaved draft")
    verify(driver.js("""const key=arguments[0],pref=arguments[1],row=document.querySelector('.history-item'),
      [label,open,remove]=row.children,clear=document.querySelector('#clearHistoryBtn'),select=document.querySelector('#historyMode'),
      input=document.querySelector('#source'),result=document.querySelector('#result'),saved=localStorage.getItem(key),
      mode=localStorage.getItem(pref),original=window.confirm,hidden=Object.getOwnPropertyDescriptor(document,'hidden');
      let calls=0;
      const visibility=value=>{Object.defineProperty(document,'hidden',{configurable:true,value});document.dispatchEvent(new Event('visibilitychange'));};
      const intact=()=>input.value==='unsaved draft'&&result.value===''&&row.isConnected&&document.querySelectorAll('.history-item').length===1&&
        localStorage.getItem(key)===saved&&localStorage.getItem(pref)===mode&&select.value===mode;
      try{
        window.confirm=()=>{calls++;return true;};visibility(true);
        open.click();remove.click();clear.click();select.value='session';select.dispatchEvent(new Event('change',{bubbles:true}));
        if(calls!==0||!intact())return false;
        visibility(false);window.confirm=()=>{calls++;visibility(true);visibility(false);return true;};
        open.click();clear.click();return calls===2&&intact();
      }finally{window.confirm=original;if(hidden)Object.defineProperty(document,'hidden',hidden);else delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));}""",HISTORY,PREFERENCE),
      "synthetic visibility retirement denies history mutations and confirmation ABA, preserving exact stored bytes and editor")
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
        return new Promise((resolve,reject)=>{window.fixtureResolve=resolve;window.fixtureReject=reject;});
      }}});
      window.fixturePickerClick=HTMLInputElement.prototype.click;
      HTMLInputElement.prototype.click=function(){if(this.id==='fileInput')window.fixturePicker++;else window.fixturePickerClick.call(this);};""")
    try:
        driver.click("#pasteBtn")
        verify(driver.js("return window.fixtureReads===1"),"deliberate paste starts one synthetic clipboard read")
        driver.js("""window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
          document.querySelector('#pasteBtn').click();document.querySelector('#importBtn').click();
          for(const id of ['clearInputBtn','clearBtn','swapBtn','convertBtn','previewSelectionBtn','previewLastWordBtn'])document.getElementById(id).click();
          const key=new KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true});document.getElementById('source').dispatchEvent(key);window.fixtureRetiredKeyConsumed=key.defaultPrevented;
          window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
          window.fixtureResolve('old page text');""")
        verify(driver.js("return window.fixtureReads===1 && window.fixturePicker===0"),"hidden document admits no synthetic clipboard or picker action")
        verify([value(driver,"source"),value(driver,"result")]==before,"old pending paste cannot overwrite restored DOM editor")
        verify(driver.js("return !window.fixtureRetiredKeyConsumed && document.querySelector('#reviewPanel').hidden"),"retired page cannot preview, clear, swap, convert or consume shortcut")
        driver.js("""const source=document.querySelector('#source');
          window.fixtureCompositionStart=0;window.fixtureCompositionEnd=0;
          source.addEventListener('compositionstart',()=>window.fixtureCompositionStart++,{once:true});
          source.addEventListener('compositionend',()=>window.fixtureCompositionEnd++,{once:true});
          window.fixtureBeforeIMEPicker=document.querySelector('#fileInput');
          source.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,data:'synthetic'}));
          document.querySelector('#pasteBtn').click();document.querySelector('#importBtn').click();
          window.fixtureCompositionSelection=[source.selectionStart,source.selectionEnd,source.selectionDirection];
          for(const id of ['clearInputBtn','clearBtn','swapBtn','convertBtn'])document.getElementById(id).click();""")
        verify(driver.js("return window.fixtureCompositionStart===1 && window.fixtureCompositionEnd===0"),"actual DOM start event received before composition ends")
        verify(driver.js("return window.fixtureReads===1 && window.fixturePicker===0 && document.querySelector('#fileInput')===window.fixtureBeforeIMEPicker"),"composition blocks both ingest actions")
        verify([value(driver,"source"),value(driver,"result")]==before,"composition retains existing editor text and result")
        verify(driver.js("const s=document.querySelector('#source');return JSON.stringify([s.selectionStart,s.selectionEnd,s.selectionDirection])===JSON.stringify(window.fixtureCompositionSelection)"),"composition retains selection after destructive editor controls")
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
        # Synthetic permission denial only: never access an OS clipboard or
        # execute the suggested manual paste action.
        manual_guidance={
            "en":"Automatic paste failed. Focus INPUT, then press Ctrl/⌘+V or touch and hold to choose Paste.",
            "ru":"Не удалось вставить автоматически. Выберите поле ВВОД: Ctrl/⌘+V или долгое нажатие → «Вставить».",
            "tg":"Гузоштани худкор нашуд. Майдони МАТНИ ВОРИДОТӢ-ро интихоб кунед: Ctrl/⌘+V ё дароз пахш карда, «Гузоштан»-ро интихоб кунед.",
        }
        paste_history=storage(driver,HISTORY)
        for language,message in manual_guidance.items():
            choose(driver,"uiLang",language)
            driver.js("window.fixturePayload=null;delete window.fixtureReject;window.fixtureBeforeDenied=window.fixtureReads;const s=document.querySelector('#source');s.setSelectionRange(0,5,'backward')")
            driver.click("#pasteBtn")
            wait_for(lambda:driver.js("return typeof window.fixtureReject==='function'&&window.fixtureReads===window.fixtureBeforeDenied+1"),"one deliberate synthetic clipboard read "+language)
            driver.js("document.querySelector('#result').focus();window.fixtureReject(new DOMException('synthetic private failure','NotAllowedError'));delete window.fixtureReject")
            wait_for(lambda:driver.js("return document.querySelector('#toast').textContent===arguments[0]",message),"localized manual paste guidance "+language)
            verify(driver.js("""const s=document.querySelector('#source');return document.activeElement.id==='result'&&
                s.selectionStart===0&&s.selectionEnd===5&&s.selectionDirection==='backward'&&
                window.fixtureReads===window.fixtureBeforeDenied+1;""") and
                [value(driver,"source"),value(driver,"result")]==before and storage(driver,HISTORY)==paste_history,
                "denied paste retains editor, selection, external focus and history with no retry")
        choose(driver,"uiLang","en")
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
        # Empty readText also means no text may exist on the clipboard.
        # It is not an explicit Clear action and cannot discard correction Undo.
        empty_messages={
            "en":"No text was available on the clipboard. Nothing was replaced.",
            "ru":"В буфере обмена нет текста. Ничего не заменено.",
            "tg":"Дар буфери мубодила матн нест. Ҳеҷ чиз иваз нашуд.",
        }
        empty_history=storage(driver,HISTORY)
        for language,message in empty_messages.items():
            choose(driver,"uiLang",language)
            driver.js("window.fixturePayload='';document.querySelector('#pasteBtn').click()")
            wait_for(lambda:driver.js("return document.querySelector('#toast').textContent===arguments[0]",message),"empty synthetic clipboard "+language)
            verify(value(driver,"source")=="hello" and value(driver,"result")=="" and
                   driver.js("return !document.querySelector('#undoReviewBtn').disabled") and
                   storage(driver,HISTORY)==empty_history,"empty clipboard keeps exact pending Undo "+language)
        choose(driver,"uiLang","en")
        driver.click("#undoReviewBtn")
        verify([value(driver,"source"),value(driver,"result")]==before,"undo after failed paste restores exact editor and result")
        driver.js("window.fixturePayload='';document.querySelector('#pasteBtn').click()")
        wait_for(lambda:driver.js("return document.querySelector('#toast').textContent===arguments[0]",empty_messages["en"]),"empty read with existing result")
        verify([value(driver,"source"),value(driver,"result")]==before and storage(driver,HISTORY)==empty_history,
               "empty clipboard does not erase actual result or history")
        driver.js("window.fixturePayload=' \t ';document.querySelector('#pasteBtn').click()")
        wait_for(lambda:value(driver,"source")==" \t ","actual whitespace remains valid clipboard text")
        verify(value(driver,"result")=="" and storage(driver,HISTORY)==empty_history,"whitespace is deliberately admitted text")
        driver.js("window.fixturePayload='fresh synthetic text';document.querySelector('#pasteBtn').click()")
        wait_for(lambda:value(driver,"source")=="fresh synthetic text","explicit fresh paste succeeds after invalidation")
        verify(value(driver,"result")=="" and driver.js("return document.querySelector('#copyBtn').disabled"),"fresh paste invalidates the old result")
        # No-result Swap is a no-op, not a newer accepted editor replacement.
        # Both delayed adapters are synthetic and the origin is disposable.
        saved_history=storage(driver,HISTORY)
        driver.js("window.fixturePayload=null;delete window.fixtureResolve;")
        driver.click("#pasteBtn")
        wait_for(lambda:driver.js("return typeof window.fixtureResolve==='function'"),"explicit pending synthetic paste")
        driver.click("#swapBtn")
        verify(driver.js("return document.querySelector('#toast').textContent==='Nothing to swap'") and value(driver,"source")=="fresh synthetic text","empty Swap leaves pending paste")
        driver.js("window.fixtureResolve('after empty swap paste');delete window.fixtureResolve;")
        wait_for(lambda:value(driver,"source")=="after empty swap paste","original paste settles without another action")
        driver.js("""window.fixtureSwapFileOriginal=File.prototype.arrayBuffer;
          File.prototype.arrayBuffer=function(){if(this.name==='empty-swap.txt')return new Promise(resolve=>window.fixtureSwapFileResolve=resolve);return window.fixtureSwapFileOriginal.call(this);};""")
        try:
            driver.click("#importBtn")
            driver.js("""const p=document.querySelector('#fileInput'),d=new DataTransfer();
              d.items.add(new File(['synthetic'],'empty-swap.txt'));p.files=d.files;p.dispatchEvent(new Event('change',{bubbles:true}));""")
            wait_for(lambda:driver.js("return typeof window.fixtureSwapFileResolve==='function'"),"explicit pending synthetic TXT read")
            driver.click("#swapBtn")
            verify(driver.js("return document.querySelector('#toast').textContent==='Nothing to swap'") and value(driver,"source")=="after empty swap paste","empty Swap leaves pending TXT")
            driver.js("window.fixtureSwapFileResolve(new TextEncoder().encode('after empty swap file').buffer);delete window.fixtureSwapFileResolve;")
            wait_for(lambda:value(driver,"source")=="after empty swap file","original TXT settles without another action")
            verify(value(driver,"result")=="" and storage(driver,HISTORY)==saved_history,"no-result Swap and accepted synthetic reads create no history")
        finally:
            driver.js("File.prototype.arrayBuffer=window.fixtureSwapFileOriginal;delete window.fixtureSwapFileOriginal;")
        # Bound actual unresolved adapter operations, not just the newest
        # logical editor admission; PageTransitionEvent cannot release them.
        input_text(driver,"руддщ");driver.click("#convertBtn")
        verify([value(driver,"source"),value(driver,"result")]==before,"fixture returns to known editor")
        driver.js("""window.fixtureReadLeases=[];window.fixtureFileLease=null;window.fixtureLeaseFileOriginal=File.prototype.arrayBuffer;
          Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText(){return new Promise(resolve=>fixtureReadLeases.push(resolve));}}});
          File.prototype.arrayBuffer=function(){if(this.name==='lease.txt')return new Promise(resolve=>window.fixtureFileLease=resolve);return window.fixtureLeaseFileOriginal.call(this);};
          for(let i=0;i<3;i++)document.querySelector('#pasteBtn').click();
          document.querySelector('#importBtn').click();window.fixtureLeasePicker=document.querySelector('#fileInput');
          const d=new DataTransfer();d.items.add(new File(['older'],'lease.txt'));
          window.fixtureLeasePicker.files=d.files;window.fixtureLeasePicker.dispatchEvent(new Event('change',{bubbles:true}));
          document.querySelector('#pasteBtn').click();document.querySelector('#importBtn').click();""")
        verify(driver.js("return fixtureReadLeases.length===3&&typeof fixtureFileLease==='function'&&fixtureLeasePicker===document.querySelector('#fileInput')&&document.querySelector('#toast').textContent.includes('Wait for earlier text reads')"),"four shared pending adapter leases; no fifth clipboard or picker admission")
        driver.js("""window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
          document.querySelector('#pasteBtn').click();""")
        verify(driver.js("return fixtureReadLeases.length===3"),"restore cannot free unresolved read ownership")
        driver.js("""fixtureReadLeases.forEach(resolve=>resolve('old'));fixtureFileLease(new TextEncoder().encode('older').buffer);
          File.prototype.arrayBuffer=window.fixtureLeaseFileOriginal;""")
        verify([value(driver,"source"),value(driver,"result")]==before,"retired adapter outcomes do not replace restored editor")
        driver.js("document.querySelector('#pasteBtn').click()")
        wait_for(lambda:driver.js("return fixtureReadLeases.length===4"),"new deliberate paste admitted after actual promises settle")
        driver.js("""window.fixtureHiddenOwn=Object.getOwnPropertyDescriptor(document,'hidden');
          Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
          document.querySelector('#pasteBtn').click();
          Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));
          fixtureReadLeases[3]('hidden ABA stale');""")
        verify(driver.js("return fixtureReadLeases.length===4"),"synthetic hidden document refuses fresh clipboard read")
        verify([value(driver,"source"),value(driver,"result")]==before,"observed visibility ABA rejects previous read")
        # The chooser itself may cross the visible-return transition; only
        # an actual pending read is revoked on hiding.
        driver.js("""document.querySelector('#importBtn').click();const p=document.querySelector('#fileInput');
          Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
          Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));
          const d=new DataTransfer();d.items.add(new File(['visible return'],'visible.txt'));p.files=d.files;p.dispatchEvent(new Event('change',{bubbles:true}));""")
        wait_for(lambda:value(driver,"source")=="visible return","native file control may legitimately return visible before beginning its actual read")

    finally:
        driver.js("""HTMLInputElement.prototype.click=window.fixturePickerClick;delete navigator.clipboard;
          if(window.fixtureLeaseFileOriginal)File.prototype.arrayBuffer=window.fixtureLeaseFileOriginal;
          if(Object.hasOwn(window,'fixtureHiddenOwn')){if(window.fixtureHiddenOwn)Object.defineProperty(document,'hidden',window.fixtureHiddenOwn);else delete document.hidden;}""")


def check_ordinary_ime_input_events(driver):
    # Actual DOM InputEvents with explicit synthetic flag/type combinations,
    # not an OS keyboard, IME, clipboard or real composition claim.
    choose(driver,"uiLang","en")
    driver.click("#ruEn")
    for started,flag,kind in ((True,True,"insertCompositionText"),(False,True,"insertText"),(False,False,"insertCompositionText")):
        input_text(driver,"руддщ")
        driver.js("""const s=document.querySelector('#source');
            if(arguments[0])s.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,data:'synthetic'}));
            s.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:arguments[1],inputType:arguments[2]}));
            s.dispatchEvent(new Event('input',{bubbles:true}));s.setSelectionRange(0,5,'backward');""",started,flag,kind)
        before=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))
        driver.js("""const s=document.querySelector('#source');
            const key=new KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true});
            s.dispatchEvent(key);window.fixtureImeKeyConsumed=key.defaultPrevented;""")
        driver.click("#convertBtn")
        verify(driver.js("return !window.fixtureImeKeyConsumed && document.querySelector('#toast').textContent==='Finish typing before converting.'") and
               (value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==before,
               "ordinary intermediate input protects conversion with or without compositionstart")
        driver.click("#previewSelectionBtn")
        driver.click("#clearInputBtn")
        verify(driver.js("""const s=document.querySelector('#source');return document.querySelector('#reviewPanel').hidden&&
               s.selectionStart===0&&s.selectionEnd===5&&s.selectionDirection==='backward';""") and
               (value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==before,
               "ordinary intermediate input protects selection and clear")
        # An intermediate input type wins over its false flag, whereas a
        # generic input event has no isComposing observation at all.
        driver.js("""const s=document.querySelector('#source');s.dispatchEvent(new InputEvent('input',
            {bubbles:true,isComposing:false,inputType:'insertCompositionText'}));""")
        driver.click("#convertBtn")
        verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==before,
               "intermediate input with false flag does not recover prematurely")
        driver.js("""document.querySelector('#source').dispatchEvent(new InputEvent('input',
            {bubbles:true,isComposing:false,inputType:'insertText'}));""")
        verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==before,
               "explicit final input without compositionend never replays conversion")
        driver.click("#convertBtn")
        verify(value(driver,"source")=="руддщ" and value(driver,"result")=="hello","fresh explicit conversion works after final input")


def check_copy_visibility(driver):
    # Actual disposable DOM, synthetic visibility and clipboard only. No
    # real OS clipboard, focus transition or BFCache claim.
    choose(driver,"uiLang","en");driver.click("#ruEn")
    input_text(driver,"руддщ");driver.click("#convertBtn")
    before=[value(driver,"source"),value(driver,"result")]
    driver.js("""window.copyHiddenOwn=Object.getOwnPropertyDescriptor(document,'hidden');
      window.copyClipboardOwn=Object.getOwnPropertyDescriptor(navigator,'clipboard');
      window.copyExecOwn=Object.getOwnPropertyDescriptor(document,'execCommand');
      window.fixtureCopyWrites=[];window.fixtureCopyFallback=0;window.fixtureCopyRequests=[];
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText(value){
        fixtureCopyWrites.push(value);return new Promise((resolve,reject)=>fixtureCopyRequests.push({resolve,reject}));
      }}});
      Object.defineProperty(document,'execCommand',{configurable:true,value:()=>{fixtureCopyFallback++;return true;}});
      const r=document.querySelector('#result');r.setSelectionRange(1,3,'backward');
      Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
      document.querySelector('#copyBtn').click();""")
    try:
        verify(driver.js("return fixtureCopyWrites.length===0&&fixtureCopyFallback===0"),"hidden ordinary copy admits no clipboard call")
        driver.js("Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))")
        driver.click("#copyBtn")
        verify(driver.js("return fixtureCopyWrites.length===1&&fixtureCopyWrites[0]==='hello'"),"fresh explicit ordinary copy starts one adapter request")
        driver.js("""document.querySelector('#toast').textContent='fixture copy sentinel';
          Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
          Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));
          fixtureCopyRequests[0].reject(new DOMException('Synthetic denial','NotAllowedError'));""")
        verify(driver.js("""const r=document.querySelector('#result');return fixtureCopyFallback===0&&
          document.querySelector('#toast').textContent==='fixture copy sentinel'&&
          r.selectionStart===1&&r.selectionEnd===3&&document.activeElement.id==='copyBtn'"""),"observed visibility ABA blocks fallback and preserves focus and selection")
        driver.click("#copyBtn")
        verify(driver.js("return fixtureCopyWrites.length===2"),"fresh visible copy admitted after actual promise settlement")
        driver.js("fixtureCopyRequests[1].resolve()")
        wait_for(lambda:driver.js("return document.querySelector('#toast').textContent==='Result copied'"),"fresh visible copy feedback")
        driver.click("#copyBtn")
        driver.js("""document.querySelector('#toast').textContent='fixture copy sentinel';
          Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));
          fixtureCopyRequests[2].resolve()""")
        verify(driver.js("return document.querySelector('#toast').textContent==='fixture copy sentinel' && fixtureCopyFallback===0"),"hidden fulfilled adapter produces no stale feedback")
        verify([value(driver,"source"),value(driver,"result")]==before,"copy visibility does not change editor")
    finally:
        driver.js("""if(copyHiddenOwn)Object.defineProperty(document,'hidden',copyHiddenOwn);else delete document.hidden;
          if(copyClipboardOwn)Object.defineProperty(navigator,'clipboard',copyClipboardOwn);else delete navigator.clipboard;
          if(copyExecOwn)Object.defineProperty(document,'execCommand',copyExecOwn);else delete document.execCommand;
          document.dispatchEvent(new Event('visibilitychange'));""")


def check_ordinary_download_visibility(driver):
    # Disposable DOM and generated-anchor interceptor only: no real OS save
    # or native visibility transition is claimed.
    choose(driver,"uiLang","en")
    driver.click("#ruEn")
    input_text(driver,"руддщ")
    driver.click("#convertBtn")
    before=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))
    driver.js("""window.ordinaryDownloadFixture={create:URL.createObjectURL,revoke:URL.revokeObjectURL,
      append:document.body.appendChild,appendOwn:Object.getOwnPropertyDescriptor(document.body,'appendChild'),
      hiddenOwn:Object.getOwnPropertyDescriptor(document,'hidden'),click:HTMLAnchorElement.prototype.click,
      created:[],revoked:[],clicks:[],phase:'url'};
      const f=ordinaryDownloadFixture;
      f.restoreHidden=()=>{if(f.hiddenOwn)Object.defineProperty(document,'hidden',f.hiddenOwn);else delete document.hidden;};
      f.retire=()=>{try{Object.defineProperty(document,'hidden',{configurable:true,value:true});
        document.dispatchEvent(new Event('visibilitychange'));
        Object.defineProperty(document,'hidden',{configurable:true,value:false});
        document.dispatchEvent(new Event('visibilitychange'));}finally{f.restoreHidden();}};
      URL.createObjectURL=function(blob){const u=f.create.call(URL,blob);f.created.push(u);
        if(f.phase==='url')f.retire();return u;};
      URL.revokeObjectURL=function(url){f.revoked.push(url);return f.revoke.call(URL,url);};
      document.body.appendChild=function(node){const result=f.append.call(this,node);
        if(node instanceof HTMLAnchorElement&&node.download==='layout-fixed.txt'&&f.phase==='append')f.retire();
        return result;};
      HTMLAnchorElement.prototype.click=function(){
        if(this.download!=='layout-fixed.txt')return f.click.call(this);
        f.clicks.push(this.getAttribute('href'));
      };""")
    try:
        for count,phase in enumerate(("url","append"),1):
            driver.js("ordinaryDownloadFixture.phase=arguments[0]",phase)
            driver.click("#downloadBtn")
            verify(driver.js("""const f=ordinaryDownloadFixture;return f.created.length===arguments[0]&&
                f.revoked.length===arguments[0]&&f.revoked.every((url,i)=>url===f.created[i])&&f.clicks.length===0&&
                !document.querySelector('a[download="layout-fixed.txt"]');""",count),
                "observed hidden-visible retirement at "+phase+" prevents generated anchor dispatch and revokes exact startup URL")
            verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==before,
                "retired ordinary download preserves editor and saved history")
        driver.js("ordinaryDownloadFixture.phase='none'")
        driver.click("#downloadBtn")
        verify(driver.js("""const f=ordinaryDownloadFixture;return f.created.length===3&&f.clicks.length===1&&
            f.clicks[0]===f.created[2]&&!document.querySelector('a[download="layout-fixed.txt"]');"""),
            "fresh deliberate visible retry creates one intercepted anchor")
        wait_for(lambda:driver.js("""const f=ordinaryDownloadFixture;return f.revoked.length===3&&
            f.revoked.every((url,i)=>url===f.created[i]);"""),"all exact synthetic startup URLs revoked once")
        verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==before,
            "fresh intercepted retry preserves editor/history")
    finally:
        driver.js("""const f=ordinaryDownloadFixture;f.restoreHidden();
          // Release any outstanding app-owned startup before restoring the hooks.
          window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
          URL.createObjectURL=f.create;URL.revokeObjectURL=f.revoke;
          if(f.appendOwn)Object.defineProperty(document.body,'appendChild',f.appendOwn);else delete document.body.appendChild;
          HTMLAnchorElement.prototype.click=f.click;
          for(const url of f.created){if(!f.revoked.includes(url))f.revoke.call(URL,url);}
          delete window.ordinaryDownloadFixture;""")


def check_lossless_download_scope(driver):
    # Actual disposable DOM + Worker, synthetic generated-anchor interception
    # and lifecycle events only. No OS file download, picker or BFCache claim.
    choose(driver,"uiLang","en")
    before=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))
    if not driver.js("return document.querySelector('#losslessPanel').open"):
        driver.click("#losslessFileTitle")
    wait_for(lambda:driver.js("return !document.querySelector('#losslessFile').disabled"),"lossless picker available")
    def stage():
        driver.js("""const p=document.querySelector('#losslessFile');
          p.addEventListener('click',event=>event.preventDefault(),{once:true});
          p.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
          const dt=new DataTransfer();dt.items.add(new File(['synthetic fixture'],'fixture.txt'));
          p.files=dt.files;p.dispatchEvent(new Event('change',{bubbles:true}));""")
        verify(driver.js("return !document.querySelector('#losslessStart').disabled"),"synthetic lossless input admitted")
        driver.click("#losslessStart")
        wait_for(lambda:driver.js("return !document.querySelector('#losslessDownload').disabled"),"synthetic lossless Worker ready")
    driver.js("""window.losslessFixture={create:URL.createObjectURL,revoke:URL.revokeObjectURL,
      append:document.body.appendChild,appendOwn:Object.getOwnPropertyDescriptor(document.body,'appendChild'),
      click:HTMLAnchorElement.prototype.click,created:[],revoked:[],clicks:0,phase:'append'};
      const f=losslessFixture;f.retire=()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));};
      URL.createObjectURL=function(blob){const u=f.create.call(URL,blob);f.created.push(u);return u;};
      URL.revokeObjectURL=function(url){f.revoked.push(url);return f.revoke.call(URL,url);};
      document.body.appendChild=function(node){const result=f.append.call(this,node);
        if(node instanceof HTMLAnchorElement&&node.download==='layout-fixer.lf-tj1'&&f.phase==='append')f.retire();
        return result;};
      HTMLAnchorElement.prototype.click=function(){
        if(this.download!=='layout-fixer.lf-tj1')return f.click.call(this);
        f.clicks++;if(f.phase==='click'){f.phase='nested';document.querySelector('#losslessDownload').click();f.retire();}
      };""")
    try:
        stage();driver.click("#losslessDownload")
        verify(driver.js("""const f=losslessFixture;return f.created.length===1&&f.revoked.length===1&&
          f.revoked[0]===f.created[0]&&f.clicks===0&&document.querySelector('#losslessDownload').disabled"""),
          "synthetic retirement before generated anchor click revokes exact URL and admits no click")
        driver.js("losslessFixture.phase='click'")
        stage();driver.click("#losslessDownload")
        verify(driver.js("""const f=losslessFixture;return f.created.length===2&&f.revoked.length===2&&
          f.revoked.every((url,i)=>url===f.created[i])&&f.clicks===1&&document.querySelector('#losslessDownload').disabled"""),
          "nested synthetic activation is denied and retirement during click revokes exact URL once")
        driver.js("losslessFixture.retire()")
        verify(driver.js("return losslessFixture.revoked.length===2&&losslessFixture.clicks===1"),
          "subsequent retirement does not resurrect or revoke a retired startup URL twice")
        verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==before,
          "lossless download retirement preserves editor and saved history")
    finally:
        driver.js("""const f=losslessFixture;
          URL.createObjectURL=f.create;URL.revokeObjectURL=f.revoke;
          if(f.appendOwn)Object.defineProperty(document.body,'appendChild',f.appendOwn);else delete document.body.appendChild;
          HTMLAnchorElement.prototype.click=f.click;
          for(const url of f.created){if(!f.revoked.includes(url))f.revoke.call(URL,url);}
          delete window.losslessFixture;""")
        if driver.js("return document.querySelector('#losslessPanel').open"):driver.click("#losslessFileTitle")


def check_accent_contrast(driver):
    # Disposable native Chromium computed-style evidence, not a physical device test.
    driver.call("POST","/goog/cdp/execute",{"cmd":"Emulation.setDeviceMetricsOverride",
        "params":{"width":320,"height":800,"deviceScaleFactor":1,"mobile":False}})
    choose(driver,"uiLang","tg")
    original=driver.js("return document.documentElement.classList.contains('light')")
    try:
        for light in (False,True):
            if driver.js("return document.documentElement.classList.contains('light')")!=light:
                driver.click("#themeBtn")
            driver.click("#ruEn")
            pairs=driver.js("""const lum=c=>c.match(/[0-9.]+/g).slice(0,3).map(Number)
              .map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
              .reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
              const ratio=s=>{const a=lum(s.color),b=lum(s.backgroundColor);
                 return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
              return ['#ruEn','#convertBtn','#applyReviewBtn','#physicalPreview','#losslessStart'].map(id=>{
                const e=document.querySelector(id),s=getComputedStyle(e);
                return {id,ratio:ratio(s),color:s.color,background:s.backgroundColor};});""")
            verify(all(p["ratio"]>=4.5 for p in pairs),
                   f"Tajik 320px {'light' if light else 'dark'} filled palette contrast: {pairs}")
            boundaries=driver.js("""const root=getComputedStyle(document.documentElement);
              const lum=c=>c.match(/[0-9.]+/g).slice(0,3).map(Number)
                .map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
                .reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
              const probe=document.createElement('span');document.body.append(probe);
              const backgrounds=['--bg','--panel','--panel2'].map(k=>{
                probe.style.backgroundColor=root.getPropertyValue(k).trim();
                return lum(getComputedStyle(probe).backgroundColor);});probe.remove();
              return ['#uiLang','#themeBtn','#swapBtn','#clearInputBtn','.pane',
                '.physical-panel textarea','#physicalHeading','#losslessFileTitle','#physicalProfileFile','#losslessFile','#physicalFingerprintValue'].map(selector=>{
                const s=getComputedStyle(document.querySelector(selector)),a=lum(s.borderTopColor);
                return {selector,ratio:Math.min(...backgrounds.map(b=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05))),
                  width:parseFloat(s.borderTopWidth),style:s.borderTopStyle};});""")
            verify(all(p["ratio"]>=3 and p["width"]>=1 and p["style"]=="solid" for p in boundaries),
                   f"Enabled interactive boundaries are distinguishable in both palettes: {boundaries}")
            verify(driver.js("""return document.querySelector('#ruEn').matches('.active[aria-pressed=true]')
              && document.querySelectorAll('#directionGroup [aria-pressed=true]').length===1"""),
                   "selected direction remains exposed as exactly one pressed button")
            driver.type_keys("#ruEn","\ue004")
            verify(driver.js("""const e=document.querySelector('#enRu'),s=getComputedStyle(e);
              return document.activeElement===e && e.matches(':focus-visible')
                && s.outlineStyle==='solid' && parseFloat(s.outlineWidth)>=2"""),
                   "keyboard direction navigation retains a visible focus indicator")
            point=driver.js("""const e=document.querySelector('#convertBtn');
              e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();
              return {x:r.left+r.width/2,y:r.top+r.height/2};""")
            driver.call("POST","/goog/cdp/execute",{"cmd":"Input.dispatchMouseEvent",
                "params":{"type":"mouseMoved",**point}})
            wait_for(lambda:driver.js("return document.querySelector('#convertBtn').matches(':hover')"),"real pointer hover on primary action")
            verify(driver.js("""const s=getComputedStyle(document.querySelector('#convertBtn'));
              return s.filter==='none' && s.boxShadow.includes('inset')"""),
                   "enabled primary hover keeps the same contrast pair and adds an inset outline")
            verify(driver.js("return document.documentElement.scrollWidth<=innerWidth"),
                   "320px Tajik contrast controls do not introduce horizontal overflow")
    finally:
        if driver.js("return document.documentElement.classList.contains('light')")!=original:
            driver.click("#themeBtn")
        choose(driver,"uiLang","en")


def check_compact_targets(driver, context, selectors=None):
    # Actual CSS geometry + hit testing of each compact button. No clipboard,
    # help, or clear action is activated for this measurement.
    for selector in (selectors or ("#themeBtn","#helpBtn","#clearInputBtn","#copyBtn",
                     "#ruEn","#enRu","#tgEn","#enTg","#auto",
                     "#convertBtn","#swapBtn","#pasteBtn","#importBtn","#downloadBtn","#clearBtn")):
        result=driver.js("""const e=document.querySelector(arguments[0]);
          e.scrollIntoView({block:'center',inline:'nearest'});
          const r=e.getBoundingClientRect(),inset=5;
          const points=[[r.left+inset,r.top+inset],[r.right-inset,r.bottom-inset],
            [r.left+r.width/2,r.top+r.height/2]];
          return {width:r.width,height:r.height,left:r.left,right:r.right,
            top:r.top,bottom:r.bottom,viewport:innerWidth,vheight:innerHeight,
            enabled:!e.disabled,hits:points.every(([x,y])=>e.contains(document.elementFromPoint(x,y)))};""",selector)
        verify(result["width"]>=43.99 and result["height"]>=43.99 and result["enabled"]
               and result["left"]>=-1 and result["right"]<=result["viewport"]+1
               and result["top"]>=-1 and result["bottom"]<=result["vheight"]+1
               and result["hits"],f"{context} accessible 44px compact target {selector}: {result}")


def review_key(driver, key):
    # Genuine W3C keyboard action on the current active element. No synthetic
    # KeyboardEvent and no automatic click fallback.
    driver.call("POST","/actions",{"actions":[{"type":"key","id":"review-native-keys",
        "actions":[{"type":"keyDown","value":key},{"type":"keyUp","value":key}]}]})


def check_review_targets(driver, context):
    history=storage(driver,HISTORY);privacy=storage(driver,PREFERENCE)
    verify(value(driver,"historyMode")=="off" and not driver.js("return !!document.querySelector('.history-item')"),
           f"{context} review target fixture starts with history Off and no displayed rows")
    original="prefix руддщ suffix"
    driver.click("#ruEn");input_text(driver,original)
    driver.js("const e=document.querySelector('#source');e.focus();e.setSelectionRange(7,12,'backward')")
    def exact_original():
        return driver.js("""const e=document.querySelector('#source');return e.value===arguments[0]&&
            e.selectionStart===7&&e.selectionEnd===12&&e.selectionDirection==='backward';""",original)
    def opened():
        return driver.js("""return !document.querySelector('#reviewPanel').hidden&&
          document.activeElement.id==='reviewTitle'&&
          document.querySelector('#reviewBefore').textContent==='руддщ'&&
          document.querySelector('#reviewAfter').textContent==='hello'&&
          ['reviewBefore','reviewAfter'].every(id=>{
            const e=document.getElementById(id),label=document.getElementById(e.getAttribute('aria-labelledby'));
            return e.getAttribute('role')==='region'&&e.tabIndex===0&&label&&label.textContent.trim();
          });""")
    def tab_to(ident):
        review_key(driver,"\ue004")
        verify(driver.js("""const e=document.getElementById(arguments[0]),s=getComputedStyle(e);
          return document.activeElement===e&&e.matches(':focus-visible')&&
          s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=2;""",ident),
               f"{context} actual Tab exposes focus on {ident}")
    check_compact_targets(driver,context,("#previewSelectionBtn","#previewLastWordBtn"))
    driver.click("#previewSelectionBtn")
    verify(opened() and exact_original(),f"{context} exact backward preview and labelled regions")
    verify(driver.js("return document.documentElement.scrollWidth<=innerWidth"),f"{context} open review does not add horizontal overflow")
    check_compact_targets(driver,context,("#applyReviewBtn","#cancelReviewBtn"))
    for ident in ("reviewBefore","reviewAfter","applyReviewBtn","cancelReviewBtn"):
        tab_to(ident)
    review_key(driver,"\ue007")
    verify(exact_original() and driver.js("return document.querySelector('#reviewPanel').hidden&&document.activeElement.id==='source'"),
           f"{context} real Enter on Cancel preserves exact backward selection and source focus")
    driver.click("#previewSelectionBtn")
    verify(opened() and exact_original(),f"{context} new explicit preview after Cancel")
    for ident in ("reviewBefore","reviewAfter","applyReviewBtn"):
        tab_to(ident)
    review_key(driver,"\ue007")
    verify(value(driver,"source")=="prefix hello suffix" and value(driver,"result")=="" and
           driver.js("return document.querySelector('#reviewPanel').hidden&&!document.querySelector('#undoReviewBtn').disabled&&document.activeElement.id==='source'"),
           f"{context} real Enter applies exactly the reviewed selection and invalidates result")
    check_compact_targets(driver,context,("#undoReviewBtn",))
    # Focus the explicitly enabled Undo control, then use native Enter.
    driver.js("document.querySelector('#undoReviewBtn').focus()")
    verify(driver.js("return document.activeElement.id==='undoReviewBtn'"),f"{context} Undo is independently focusable")
    review_key(driver,"\ue007")
    verify(exact_original() and driver.js("return document.querySelector('#undoReviewBtn').disabled&&document.activeElement.id==='source'"),
           f"{context} real Enter on Undo restores exact source, offsets, direction")
    verify(storage(driver,HISTORY)==history and storage(driver,PREFERENCE)==privacy and value(driver,"historyMode")=="off" and
           not driver.js("return !!document.querySelector('.history-item')"),
           f"{context} review and Undo create no history or privacy change")
    driver.click("#enRu")
    input_text(driver,".,rf")
    driver.js("const e=document.querySelector('#source');e.focus();e.setSelectionRange(4,4)")
    check_compact_targets(driver,context,("#previewKeyboardTokenBtn",))
    verify(driver.js("""const b=document.querySelector('#previewKeyboardTokenBtn'),h=document.getElementById(b.getAttribute('aria-describedby'));
      return h&&h.textContent.trim()&&document.documentElement.scrollWidth<=innerWidth"""),
      f"{context} keyboard-token control has explicit help and no horizontal overflow")
    driver.js("document.querySelector('#previewKeyboardTokenBtn').focus()")
    review_key(driver,"\ue007")
    verify(driver.js("return document.querySelector('#reviewBefore').textContent==='.,rf'&&document.querySelector('#reviewAfter').textContent==='юбка'&&document.activeElement.id==='reviewTitle'"),
      f"{context} native Enter opens exact keyboard-token review")
    driver.click("#cancelReviewBtn")
    verify(value(driver,"source")==".,rf" and storage(driver,HISTORY)==history and storage(driver,PREFERENCE)==privacy,
      f"{context} keyboard-token Cancel leaves exact source and history")
    driver.click("#ruEn")
    verify(driver.js("return document.querySelector('#previewKeyboardTokenBtn').disabled"),f"{context} unsupported direction disables keyboard token")
    # Restore an ordinary synthetic conversion for the next context's enabled
    # Copy/Download geometry; history remains Off.
    input_text(driver,"руддщ");driver.click("#convertBtn")
    verify(value(driver,"result")=="hello" and storage(driver,HISTORY)==history,
           f"{context} ordinary conversion restored for next target check")


def check_history_targets(driver, context):
    prior=storage(driver,HISTORY)
    verify(value(driver,"historyMode")=="off" and driver.js("return !document.querySelector('.history-item')"),
           f"{context} starts disposable history check with Off")
    verify(driver.js("""try {const raw=localStorage.getItem(arguments[0]);const rows=JSON.parse(raw??'[]');
      return Array.isArray(rows)&&rows.length===0;}catch{return false;}""",HISTORY),
           f"{context} no saved history rows admitted to target fixture")
    synthetic="руддщ "+context
    created=False
    choose(driver,"historyMode","session")
    try:
        verify(driver.js("return !document.querySelector('.history-item')"),f"{context} tab history also empty")
        driver.click("#ruEn");input_text(driver,synthetic);driver.click("#convertBtn")
        created=driver.js("""const rows=document.querySelectorAll('.history-item');
          if(rows.length!==1||rows[0].querySelector('.history-text')?.textContent!==arguments[0])return false;
          window.__historyTargetRow=rows[0];return true;""",synthetic)
        verify(created,f"{context} exact synthetic tab row admitted")
        check_compact_targets(driver,context,("#historyMode","#clearHistoryBtn",".history-item button:first-of-type",".history-item button:nth-of-type(2)"))
        verify(storage(driver,HISTORY)==prior,f"{context} history target measurement preserves saved bytes")
    finally:
        try:
            # Only the exact disposable row admitted above, never Clear All.
            if created:
                verify(driver.js("""const rows=document.querySelectorAll('.history-item'),row=window.__historyTargetRow;
                  if(rows.length!==1||rows[0]!==row||row.querySelector('.history-text')?.textContent!==arguments[0])return false;
                  row.querySelector('button:nth-of-type(2)').click();
                  return !document.querySelector('.history-item');""",synthetic),f"{context} exact disposable row removed")
        finally:
            driver.js("delete window.__historyTargetRow")
            choose(driver,"historyMode","off")
    verify(storage(driver,HISTORY)==prior and value(driver,"historyMode")=="off",f"{context} Off restored after target checks")


def check_tool_targets(driver,context):
    # Separate disposable panels, no real chooser, clipboard, or download.
    before=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))
    wait_for(lambda:driver.js("return !document.querySelector('#openPhysicalPanel').hidden||!document.querySelector('#physicalPanel').hidden"),"physical tool available")
    if driver.js("return document.querySelector('#physicalPanel').hidden"):
        check_compact_targets(driver,context,("#openPhysicalPanel",))
        # Hold only the real content-addressed script insertion. The test
        # controls delivery order but runs the actual local loader/bundle.
        driver.js(r"""const head=document.head,nativeAppend=head.appendChild;
          head.appendChild=function(node){
            if(node.tagName==='SCRIPT'&&/physical-panel\.[a-f0-9]+\.js$/.test(node.src)){
              window.__pendingPhysicalLoader=node;return node;
            }return nativeAppend.call(this,node);
          };
          window.__releasePhysicalLoader=()=>{const node=window.__pendingPhysicalLoader;
            head.appendChild=nativeAppend;delete window.__pendingPhysicalLoader;delete window.__releasePhysicalLoader;
            if(node)nativeAppend.call(head,node);
          };
          document.querySelector('#openPhysicalPanel').focus();""")
        try:
            driver.click("#openPhysicalPanel")
            wait_for(lambda:driver.js("return !!window.__pendingPhysicalLoader"),"physical bundle held")
            driver.js("document.querySelector('#source').focus()")
        finally:
            driver.js("window.__releasePhysicalLoader?.()")
        wait_for(lambda:driver.js("return !document.querySelector('#physicalPanel').hidden&&document.querySelector('#physicalPanel').open"),"physical tool loaded")
        verify(driver.js("return document.activeElement.id==='source'"),f"{context} late physical load leaves newer editor focus")
        driver.click("#physicalHeading")
        driver.click("#openPhysicalPanel")
        verify(driver.js("return document.querySelector('#physicalPanel').open&&document.activeElement.id==='physicalHeading'"),f"{context} deliberate loaded-panel click transfers focus")
    elif not driver.js("return document.querySelector('#physicalPanel').open"):
        driver.click("#physicalHeading")
    verify(driver.js("return document.querySelector('#physicalInput').value===''&&document.querySelector('#physicalJson').value===''"),f"{context} physical fixture starts empty")
    if not driver.js("return document.querySelector('.physical-custom').open"):
        driver.click("#physicalCustomHeading")
    try:
        choose(driver,"physicalCaps","off")
        driver.js("const e=document.querySelector('#physicalInput');e.value='wso-=m';e.dispatchEvent(new Event('input',{bubbles:true}));")
        driver.click("#physicalPreview")
        verify(value(driver,"physicalOutput")=="қҷҳғӯӣ" and driver.js("return document.querySelector('#physicalCopy').getAttribute('aria-disabled')==='false'"),f"{context} isolated synthetic preview enables Copy without using clipboard")
        check_compact_targets(driver,context,("#physicalHeading","#physicalFrom","#physicalTo","#physicalCaps",
            "#physicalInspect","#physicalFingerprint","#physicalFingerprintValue","#physicalPreview",
            "#physicalClear","#physicalCopy","#physicalCustomHeading","#physicalProfileFile","#physicalImport"))
        choose(driver,"physicalCaps","unknown")
        driver.js("const e=document.querySelector('#physicalInput');e.value='w-w.-=m';e.dispatchEvent(new Event('input',{bubbles:true}));")
        driver.click("#physicalPreview")
        verify(value(driver,"physicalOutput")=="қ-қ.-=ӣ" and driver.js("""const d=document.querySelector('#physicalAmbiguityDetails');
            return !d.hidden&&!d.open&&document.querySelector('#physicalStatus').textContent.includes('4')&&
            document.querySelector('#physicalAmbiguityHeading').textContent.includes('3')&&
            document.querySelectorAll('#physicalAmbiguityList li').length===3;"""),f"{context} unresolved preview distinguishes occurrences and glyph types")
        check_compact_targets(driver,context,("#physicalAmbiguityHeading",))
        driver.js("document.querySelector('#physicalAmbiguityHeading').focus()")
        review_key(driver,"\ue007")
        verify(driver.js("""const d=document.querySelector('#physicalAmbiguityDetails');
            const rows=Array.from(document.querySelectorAll('#physicalAmbiguityList li'),r=>Array.from(r.querySelectorAll('bdi'),b=>b.textContent));
            return d.open&&document.activeElement.id==='physicalAmbiguityHeading'&&JSON.stringify(rows)===JSON.stringify([['-','Ғ','ғ'],['.','Ю','ю'],['=','Ӯ','ӯ']])&&document.documentElement.scrollWidth<=innerWidth;"""),f"{context} keyboard opens exact unresolved glyph detail without horizontal overflow")
        choose(driver,"physicalCaps","off")
        verify(driver.js("const d=document.querySelector('#physicalAmbiguityDetails');return d.hidden&&!d.open&&!document.querySelector('#physicalAmbiguityList').children.length"),f"{context} changed Caps retires detail before new preview")
        verify(driver.js("return document.documentElement.scrollWidth<=innerWidth"),f"{context} open physical panel has no horizontal overflow")
        driver.js("document.querySelector('#physicalHeading').focus()")
        for target in ("physicalFrom","physicalTo","physicalCaps"):
            review_key(driver,"\ue004")
            verify(driver.js("""const e=document.getElementById(arguments[0]),s=getComputedStyle(e);
            return document.activeElement===e&&e.matches(':focus-visible')&&s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=2;""",target),f"{context} native Tab focus {target}")
    finally:
        driver.click("#physicalClear")
        if driver.js("return document.querySelector('.physical-custom').open"):driver.click("#physicalCustomHeading")
        if driver.js("return document.querySelector('#physicalPanel').open"):driver.click("#physicalHeading")
    wait_for(lambda:driver.js("return !document.querySelector('#losslessPanel').hidden"),"lossless tool available")
    if not driver.js("return document.querySelector('#losslessPanel').open"):driver.click("#losslessFileTitle")
    wait_for(lambda:driver.js("return !document.querySelector('#losslessFile').disabled&&!document.querySelector('#losslessMode').disabled"),"lossless initial controls enabled")
    try:
        check_compact_targets(driver,context,("#losslessFileTitle","#losslessMode","#losslessFile"))
        driver.js("document.querySelector('#losslessFileTitle').focus()")
        for target in ("losslessMode","losslessFile"):
            review_key(driver,"\ue004")
            verify(driver.js("""const e=document.getElementById(arguments[0]),s=getComputedStyle(e);
            return document.activeElement===e&&e.matches(':focus-visible')&&s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=2;""",target),f"{context} native Tab focus {target}")
        verify(driver.js("""return ['#physicalProfileFile','#losslessFile'].every(selector=>{
          const e=document.querySelector(selector),s=getComputedStyle(e,'::file-selector-button');
          return e.type==='file'&&parseFloat(s.minHeight)>=44&&s.borderTopStyle==='solid'&&parseFloat(s.borderTopWidth)>=1
        })&&document.querySelector('#losslessFile').files.length===0&&document.documentElement.scrollWidth<=innerWidth;"""),f"{context} native picker styling and no selected lossless file")
    finally:
        if driver.js("return document.querySelector('#losslessPanel').open"):driver.click("#losslessFileTitle")
    verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY))==before,f"{context} panel target checks preserve editor and saved history")


def check_viewports(driver):
    driver.click("#ruEn")
    input_text(driver,"руддщ")
    driver.click("#convertBtn")
    verify(value(driver,"result")=="hello","synthetic result enables compact Copy for target check")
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
            driver.type_keys("#helpBtn","\ue007")
            verify(driver.js("return !document.querySelector('#workflowHelp').hidden&&document.activeElement.id==='helpBtn'&&document.documentElement.scrollWidth<=innerWidth"),f"{lang} {width}px persistent Help fits and retains keyboard focus")
            driver.type_keys("#helpBtn","\ue007")
            check_compact_targets(driver,f"{lang} {width}px")
            check_history_targets(driver,f"{lang} {width}px")
            check_review_targets(driver,f"{lang} {width}px")
            check_tool_targets(driver,f"{lang} {width}px")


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
        check_compact_targets(driver,f"{lang} 200% page zoom")
        check_history_targets(driver,f"{lang} 200% page zoom")
        check_review_targets(driver,f"{lang} 200% page zoom")
        check_tool_targets(driver,f"{lang} 200% page zoom")
    verify(storage(driver,HISTORY) is None,"zoomed conversion retains default Off privacy")


def check_missing_selection_capability(driver,origin):
    # Synthetic Chromium capability-disabled document, not evidence that
    # the installed browser or physical device actually lacks the feature.
    hook=driver.call("POST","/goog/cdp/execute",{"cmd":"Page.addScriptToEvaluateOnNewDocument",
        "params":{"source":"Object.defineProperty(Intl,'Segmenter',{value:undefined,configurable:true});"}})
    try:
        driver.goto(origin+"/index.html")
        wait_for(lambda:driver.js("return !document.querySelector('#selectionUnavailable').hidden && typeof Intl.Segmenter==='undefined'"),"selection fallback ready")
        before=(value(driver,"source"),value(driver,"result"),storage(driver,HISTORY),storage(driver,PREFERENCE))
        labels={"en":"Selection preview is unavailable here","ru":"Предпросмотр выделения здесь недоступен",
                "tg":"Пешнамоиши матни интихобшуда дар ин ҷо дастрас нест"}
        for lang,label in labels.items():
            choose(driver,"uiLang",lang)
            for width in (320,360):
                driver.call("POST","/goog/cdp/execute",{"cmd":"Emulation.setDeviceMetricsOverride",
                    "params":{"width":width,"height":800,"deviceScaleFactor":1,"mobile":False}})
                verify(driver.js("""const n=document.querySelector('#selectionUnavailable'),r=n.getBoundingClientRect();
                    return r.height>0&&r.width>0&&n.textContent.includes(arguments[0])
                    && document.querySelector('#reviewControls').hidden
                    && document.querySelector('#previewSelectionBtn').getClientRects().length===0
                    && document.documentElement.scrollWidth<=innerWidth;""",label),f"{lang} {width}px missing capability fallback readable without dead controls")
                driver.js("document.querySelector('#helpBtn').focus()")
                review_key(driver,"\ue007")
                verify(driver.js("""return !document.querySelector('#workflowHelp').hidden
                    && document.querySelector('#workflowHelpSelection').textContent.includes(arguments[0])
                    && document.activeElement.id==='helpBtn'""",label),f"{lang} {width}px conditional localized Help without focus transfer")
                review_key(driver,"\ue007")
                verify(driver.js("return document.querySelector('#workflowHelp').hidden&&!document.querySelector('#selectionUnavailable').hidden"),f"{lang} {width}px fallback persists outside Help")
        verify((value(driver,"source"),value(driver,"result"),storage(driver,HISTORY),storage(driver,PREFERENCE))==before,
               "capability fallback and Help do not change editor or history")
        driver.click("#ruEn");input_text(driver,"руддщ");driver.click("#convertBtn")
        verify(value(driver,"source")=="руддщ" and value(driver,"result")=="hello" and storage(driver,HISTORY) is None,
               "full conversion remains available with synthetic missing selection capability")
    finally:
        driver.call("POST","/goog/cdp/execute",{"cmd":"Page.removeScriptToEvaluateOnNewDocument","params":{"identifier":hook["identifier"]}})


def check_detector_compatibility(driver,origin,site):
    # Test both the existing basic direct-file workflow and the served editor
    # with the exact new content-addressed detector. Service worker is omitted.
    for url,protocol in ((origin+"/index.html","http:"),((site/"index.html").as_uri(),"file:")):
        driver.goto(url)
        verify(driver.js("return location.protocol")==protocol,"expected detector context "+protocol)
        wait_for(lambda:driver.js("return !!window.LayoutFixerDetection&&!document.querySelector('#reviewControls').hidden"),"detector and editor scripts "+protocol)
        detector="layout_fixer_detection.497971c867ee0c37.js"
        verify(driver.js("return [...document.scripts].filter(s=>s.getAttribute('src')===arguments[0]&&s.defer).length===1",detector),"exact current deferred detector URL "+protocol)
        if protocol=="http:":
            digest=driver.call("POST","/execute/async",{"script":"""const name=arguments[0],done=arguments[arguments.length-1];fetch(name,{cache:'no-store'}).then(async response=>{if(response.status!==200||response.url!==new URL(name,location.href).href)throw Error('unexpected detector response');const d=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());done(Array.from(new Uint8Array(d),x=>x.toString(16).padStart(2,'0')).join(''));}).catch(e=>done('error'));""","args":[detector]})
            verify(digest=="497971c867ee0c37127996d5309c63af92f926d6d7024e8722bdc61289b7327a","actual served detector body digest in disposable browser fixture")
        driver.click("#auto");input_text(driver,"руддщ");driver.click("#convertBtn")
        verify(value(driver,"result")=="hello","basic AUTO remains available "+protocol)
        for text in ("приветİ","приветK","ҷонİ","ҷонK"):
            driver.click("#auto");input_text(driver,text);driver.click("#convertBtn")
            verify(value(driver,"result")=="" and driver.js("return window.LayoutFixerDetection.detect(arguments[0]).kind==='mixed'",text),"AUTO conservatively refuses exact Latin alias mixture "+protocol)
        driver.click("#ruEn");input_text(driver,"приветİ");driver.click("#convertBtn")
        verify(value(driver,"result")=="ghbdtnİ","explicit conversion preserves unsupported suffix "+protocol)


def run(root):
    with tempfile.TemporaryDirectory(prefix="layout-editor-") as temporary:
        work=Path(temporary);site=work/"site";site.mkdir();(work/"downloads").mkdir()
        # Serve unchanged editor resources only. Deliberately omit the service worker
        # so this diagnostic cannot consume a cached or cross-PR app release.
        stage_current_shell(root,site,include_worker=False)
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=site))
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        driver=None
        try:
            driver=Driver(work)
            origin=f"http://127.0.0.1:{server.server_port}"
            driver.goto(origin+"/index.html")
            wait_for(lambda:driver.js("return !document.querySelector('#reviewControls').hidden"),"editor scripts")
            baseline=zoom_metrics(driver)
            check_literal_input_hints(driver)
            check_recovered_feedback(driver)
            check_ordinary_full_conversion_limit(driver)
            check_control_semantics(driver)
            check_keyboard(driver)
            check_review_direction_context(driver)
            check_review(driver)
            check_file_and_privacy(driver,origin)
            check_history_focus(driver)
            check_ingest_lifecycle(driver)
            check_ordinary_ime_input_events(driver)
            check_copy_visibility(driver)
            check_ordinary_download_visibility(driver)
            check_lossless_download_scope(driver)
            check_accent_contrast(driver)
            check_viewports(driver)
            driver.close();driver=None
            zoom_work=work/"zoom-profile";zoom_work.mkdir();(zoom_work/"downloads").mkdir()
            driver=Driver(zoom_work,page_zoom=2.0)
            driver.goto(origin+"/index.html")
            wait_for(lambda:driver.js("return !document.querySelector('#reviewControls').hidden"),"zoomed editor scripts")
            check_page_zoom(driver,baseline)
            driver.close();driver=None
            capability_work=work/"capability-profile";capability_work.mkdir();(capability_work/"downloads").mkdir()
            driver=Driver(capability_work)
            check_missing_selection_capability(driver,origin)
            driver.close();driver=None
            compatibility_work=work/"detector-compatibility-profile";compatibility_work.mkdir();(compatibility_work/"downloads").mkdir()
            driver=Driver(compatibility_work)
            check_detector_compatibility(driver,origin,site)
        finally:
            if driver:driver.close()
            server.shutdown();server.server_close();thread.join(timeout=5)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    run(parser.parse_args().root.resolve())
