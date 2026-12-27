"use strict";
(()=>{
// Browser FileReader wrapper. No read begins until explicit Start.
function createAbortableReader(file,{makeReader=()=>new FileReader(),timeoutMs=30000}={}){
 let reader=makeReader(),timer=null,done=false,settle;
 const promise=new Promise(resolve=>settle=resolve);
 function finish(status,bytes=null,abort=false){
  if(done)return;done=true;if(timer!==null){clearTimeout(timer);timer=null;}
  const r=reader;reader=null;
  r.onload=r.onerror=r.onabort=null;
  if(abort&&r.readyState===1){try{r.abort();}catch{}}
  settle({status,bytes});
 }
 reader.onload=()=>{if(done)return;const bytes=reader.result;finish(bytes instanceof ArrayBuffer&&bytes.byteLength===file.size?"ready":"read_failed",bytes);};
 reader.onerror=()=>finish("read_failed");reader.onabort=()=>finish("cancelled");
 timer=setTimeout(()=>finish("read_timeout",null,true),timeoutMs);
 try{reader.readAsArrayBuffer(file);}catch{finish("read_failed",null,true);}
 return Object.freeze({promise,cancel:()=>finish("cancelled",null,true)});
}


const RAW=2*1024*1024, ENCODED=RAW*3+7;
const inputLimit=mode=>mode==="encode"?RAW:mode==="decode"?ENCODED:null;
const outputLimit=mode=>mode==="encode"?ENCODED:mode==="decode"?RAW:null;
const errors=new Set(["too_large","invalid_utf8","invalid_format"]);
// UI controller; no editor, localStorage, clipboard, or network interaction.
// A fresh Worker per operation gives real cancellation even during synchronous
// codec loops. createWorker is injected by the browser shell.
function createFileFlow({createWorker,render,timeoutMs=30000,createReader=createAbortableReader}){
 let epoch=0,worker=null,readOperation=null,timer=null,mode="encode",file=null,result=null,state="idle";
 function publish(status,info={}){
  state=status;
  render(Object.freeze({status,mode,inputBytes:file?.size??null,
   outputBytes:result?.byteLength??null,canStart:!!file&&!["reading","working"].includes(status),
   canCancel:!!file||result!==null||["reading","working"].includes(status),canDownload:status==="ready",...info}));
 }
 function stopWorker(){if(timer!==null){clearTimeout(timer);timer=null;}if(worker){const w=worker;worker=null;w.onmessage=w.onerror=w.onmessageerror=null;w.terminate();}}
 function invalidate(){epoch++;if(readOperation){const r=readOperation;readOperation=null;r.cancel();}stopWorker();result=null;}
 function chooseMode(next){
  if(inputLimit(next)===null||next===mode)return false;
  invalidate();mode=next;file=null;publish("idle");return true;
 }
 function selectFile(next){invalidate();file=next??null;publish(file?"selected":"idle");}
 function cancel(){invalidate();file=null;publish("cancelled");}
 async function start(){
  if(!file||["reading","working"].includes(state))return false;
  invalidate();const ticket=epoch,chosen=file,chosenMode=mode,limit=inputLimit(chosenMode);
  if(!Number.isSafeInteger(chosen.size)||chosen.size<0||chosen.size>limit){publish("too_large");return false;}
  publish("reading");
  let response;
  try{readOperation=createReader(chosen);response=await readOperation.promise;}
  catch{if(ticket===epoch){readOperation=null;publish("read_failed");}return false;}
  if(ticket!==epoch)return false;
  readOperation=null;
  if(response?.status!=="ready"){publish(response?.status==="read_timeout"?"read_timeout":"read_failed");return false;}
  const bytes=response.bytes;
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==chosen.size){publish("read_failed");return false;}
  let w;
  try{w=createWorker();worker=w;}catch{publish("worker_failed");return false;}
  function fail(status){if(ticket!==epoch||worker!==w)return;stopWorker();result=null;publish(status);}
  w.onmessage=({data})=>{
   if(ticket!==epoch||worker!==w)return;
   if(data?.status==="ready"&&data.bytes instanceof ArrayBuffer&&data.bytes.byteLength<=outputLimit(chosenMode)){
    result=data.bytes;stopWorker();file=null;publish("ready",{inputBytes:chosen.size});return;
   }
   fail(errors.has(data?.status)?data.status:"worker_failed");
  };
  w.onerror=w.onmessageerror=()=>fail("worker_failed");
  publish("working");timer=setTimeout(()=>fail("worker_timeout"),timeoutMs);
  try{w.postMessage({mode:chosenMode,bytes},[bytes]);}catch{fail("worker_failed");return false;}
  return true;
 }
 function download(){
  if(state!=="ready"||!(result instanceof ArrayBuffer))return null;
  // Fixed names: no source filename, no local history, no latent automatic export.
  return {blob:new Blob([result],{type:"application/octet-stream"}),name:mode==="encode"?"layout-fixer.lf-tj1":"layout-fixer.txt"};
 }
 publish("idle");
 return Object.freeze({chooseMode,selectFile,start,cancel,download});
}


// Browser-shaped adapter. It sends no input bytes before a matching worker hello.
function createVerifiedWorker({makeWorker,version}){
 const real=makeWorker();let ready=false,closed=false,pending=null,sent=false;
 const api={onmessage:null,onerror:null,onmessageerror:null,postMessage(data,transfer){
  if(closed||pending||sent)throw new Error("Worker unavailable");
  pending={data,transfer};flush();
 },terminate(){if(closed)return;closed=true;pending=null;real.onmessage=real.onerror=real.onmessageerror=null;return real.terminate();}};
 function fail(){if(closed)return;pending=null;const cb=api.onerror;api.terminate();cb?.(new Error("Worker protocol mismatch"));}
 function flush(){
  if(!ready||!pending||closed)return;
  const {data,transfer}=pending;pending=null;sent=true;
  try{real.postMessage({...data,version,id:1},transfer);}catch{fail();}
 }
 real.onmessage=({data})=>{
  if(closed)return;
  if(!ready){if(data?.type!=="hello"||data.version!==version){fail();return;}ready=true;flush();return;}
  if(!sent||data?.type!=="result"||data.version!==version||data.id!==1){fail();return;}
  api.onmessage?.({data});
 };
 real.onerror=real.onmessageerror=fail;
 return api;
}


const labels={
 en:{title:"Lossless Tajik files",help:"Separate UTF-8 file utility. Exact file bytes are preserved; no editor changes or saved history.",operation:"Operation",encode:"Encode UTF-8 → LF-TJ1",decode:"Decode LF-TJ1 → UTF-8",file:"Choose file",rawLimit:"Input limit: 2 MiB.",encodedLimit:"Encoded input limit: 6,291,463 bytes; decoded output: 2 MiB.",start:"Convert file",clear:"Cancel / clear",download:"Download result",idle:"Choose a file.",selected:"File selected. Press Convert file.",inputSize:" Input bytes: ",reading:"Reading file…",working:"Converting file…",ready:"Ready to download. Output bytes: ",too_large:"The file or decoded result exceeds the limit.",invalid_utf8:"Invalid UTF-8. No replacement was made.",invalid_format:"Invalid LF-TJ1 file.",read_failed:"The file could not be read.",read_timeout:"Reading the file timed out. Choose the file again.",download_failed:"Download could not be confirmed. Check your downloads before trying again.",download_unavailable:"Download cleanup could not be confirmed. Check your downloads and reload this page before trying again.",download_busy:"Wait briefly for the previous downloads.",unavailable:"This file utility needs an installed or served app with Worker support.",worker_failed:"File conversion is unavailable.",worker_timeout:"File conversion timed out. Try again.",cancelled:"File cleared."},
 ru:{title:"Файлы на таджикском без потерь",help:"Отдельный инструмент UTF-8. Байты файла сохраняются; редактор и история не изменяются.",operation:"Операция",encode:"Кодировать UTF-8 → LF-TJ1",decode:"Декодировать LF-TJ1 → UTF-8",file:"Выбрать файл",rawLimit:"Вход: до 2 МиБ.",encodedLimit:"Вход LF-TJ1: до 6 291 463 байт; результат: до 2 МиБ.",start:"Преобразовать файл",clear:"Отмена / очистка",download:"Скачать результат",idle:"Выберите файл.",selected:"Файл выбран. Нажмите «Преобразовать файл».",inputSize:" Входных байт: ",reading:"Чтение файла…",working:"Преобразование файла…",ready:"Готово к скачиванию. Байт: ",too_large:"Файл или результат превышает лимит.",invalid_utf8:"Некорректный UTF-8. Ничего не заменено.",invalid_format:"Некорректный файл LF-TJ1.",read_failed:"Не удалось прочитать файл.",read_timeout:"Время чтения истекло. Выберите файл снова.",download_failed:"Не удалось подтвердить скачивание. Проверьте загрузки перед повторной попыткой.",download_unavailable:"Не удалось подтвердить очистку скачивания. Проверьте загрузки и перезагрузите эту страницу перед повторной попыткой.",download_busy:"Подождите немного, пока начнутся предыдущие скачивания.",unavailable:"Для файлового инструмента нужна установленная или открытая через сервер версия с Worker.",worker_failed:"Преобразование недоступно.",worker_timeout:"Время преобразования истекло. Повторите.",cancelled:"Файл очищен."},
 tg:{title:"Файлҳои тоҷикӣ бе талаф",help:"Асбоби ҷудогонаи UTF-8. Байтҳои файл ҳифз мешаванд; муҳаррир ва таърих тағйир намеёбанд.",operation:"Амалиёт",encode:"Рамзгузорӣ UTF-8 → LF-TJ1",decode:"Рамзкушоӣ LF-TJ1 → UTF-8",file:"Файлро интихоб кунед",rawLimit:"Ҳадди вуруд: 2 МиБ.",encodedLimit:"Вуруди LF-TJ1: то 6 291 463 байт; натиҷа: то 2 МиБ.",start:"Файлро табдил диҳед",clear:"Бекор / пок кардан",download:"Боргирии натиҷа",idle:"Файлро интихоб кунед.",selected:"Файл интихоб шуд. «Файлро табдил диҳед»-ро пахш кунед.",inputSize:" Байтҳои вуруд: ",reading:"Файл хонда мешавад…",working:"Файл табдил меёбад…",ready:"Барои боргирӣ омода аст. Байт: ",too_large:"Файл ё натиҷа аз ҳадди иҷозат зиёд аст.",invalid_utf8:"UTF-8 нодуруст аст. Ҳеҷ чиз иваз нашуд.",invalid_format:"Файли LF-TJ1 нодуруст аст.",read_failed:"Файл хонда нашуд.",read_timeout:"Вақти хондани файл гузашт. Файлро дубора интихоб кунед.",download_failed:"Боргирӣ тасдиқ нашуд. Пеш аз кӯшиши нав боргириҳоро санҷед.",download_unavailable:"Покшавии боргирӣ тасдиқ нашуд. Пеш аз кӯшиши нав боргириҳоро санҷед ва ин саҳифаро аз нав бор кунед.",download_busy:"Каме интизор шавед, то боргириҳои пешина оғоз шаванд.",unavailable:"Барои ин асбоб версияи насбшуда ё серверӣ бо дастгирии Worker лозим аст.",worker_failed:"Табдили файл дастнорас аст.",worker_timeout:"Вақти табдил гузашт. Дубора кӯшиш кунед.",cancelled:"Файл пок шуд."}
};
function attachPanel({get,createWorker,createReader,save,activeElement=()=>null,
 root,document,available=true}){
 let lang="en",view,downloadStatus=null,chooser=null,pageActive=true,visibilityEpoch=0;
 const node=id=>get("lossless"+id);
 const pageVisible=()=>pageActive&&document.hidden!==true;
 const usable=()=>available&&pageVisible()&&root.open;
 function paint(){
  const l=labels[lang];
  for(const [id,key] of [["FileTitle","title"],["FileHelp","help"],["ModeLabel","operation"],["Encode","encode"],["Decode","decode"],["FileLabel","file"],["Start","start"],["Clear","clear"],["Download","download"]])node(id).textContent=l[key];
  node("Mode").value=view.mode;node("Limit").textContent=l[view.mode==="encode"?"rawLimit":"encodedLimit"];
  node("Start").disabled=!usable()||!!chooser||!view.canStart;
  node("Clear").disabled=!usable()||(!chooser&&!view.canCancel);
  node("Download").disabled=!usable()||!!chooser||!view.canDownload;
  node("File").disabled=!available||!pageActive;node("Mode").disabled=!available||!pageActive;
  const status=l[available?downloadStatus||view.status:"unavailable"]+
   (!downloadStatus&&available&&view.status==="ready"?String(view.outputBytes):
    !downloadStatus&&available&&view.status==="selected"&&Number.isSafeInteger(view.inputBytes)&&view.inputBytes>=0?l.inputSize+String(view.inputBytes):"");
  // The picker node is retired after admission, so expose the admitted size
  // without retaining a source filename or announcing unchanged status again.
  if(node("Status").textContent!==status)node("Status").textContent=status;
  if(!chooser&&(view.status==="ready"||view.status==="cancelled"))node("File").value="";
 }
 const flow=createFileFlow({createWorker,createReader,render:v=>{downloadStatus=null;view=v;paint();}});
 function retire(input){
  if(chooser===input)chooser=null;
  if(input!==node("File"))return;
  const restore=activeElement()===input;
  input.value="";
  const fresh=input.cloneNode(false);fresh.value="";fresh.disabled=!available||!pageActive;
  bindFile(fresh);input.replaceWith(fresh);
  if(restore&&usable()&&!fresh.disabled&&(activeElement()===document.body||activeElement()===input||!activeElement()))fresh.focus();
 }
 function cancel(){
  retire(node("File"));flow.cancel();
 }
 function bindFile(input){
  input.addEventListener("click",event=>{
   if(input!==node("File")||!usable()){event.preventDefault();return;}
   if(chooser===input){event.preventDefault();cancel();return;}
   // Explicitly relinquish any previous selection/download before opening a
   // new picker. The change event itself has no portable picker identifier.
   chooser=input;flow.selectFile(null);
  });
  input.addEventListener("cancel",()=>{
   if(input!==node("File")||chooser!==input)return;
   cancel();
  });
  input.addEventListener("change",()=>{
   if(input!==node("File")){input.value="";return;}
   if(chooser!==input||!usable()){retire(input);paint();return;}
   const file=input.files?.[0]??null;
   retire(input);flow.selectFile(file);
  });
 }
 bindFile(node("File"));
 node("Mode").addEventListener("change",e=>{
  if(!usable())return;
  const next=e.target.value;
  if(inputLimit(next)!==null&&next!==view.mode){retire(node("File"));flow.chooseMode(next);}
 });
 node("Start").addEventListener("click",()=>{if(!usable()||chooser||!view.canStart)return;if(activeElement()===node("Start")&&view.canCancel)node("Clear").focus();void flow.start();});
 node("Clear").addEventListener("click",()=>{if(!usable()||(!chooser&&!view.canCancel))return;if(activeElement()===node("Clear"))node("File").focus();cancel();});
 node("Download").addEventListener("click",()=>{
  if(!usable()||chooser)return;
  const initialView=view,initialVisibility=visibilityEpoch;
  const current=()=>usable()&&!chooser&&view===initialView&&visibilityEpoch===initialVisibility&&view.canDownload;
  const result=flow.download();
  if(!result||!current())return;
  const status=save(result,current);
  if(!current())return;
  downloadStatus=status?(Object.hasOwn(labels[lang],status)?status:"download_failed"):null;paint();
 });
 function visibilityChanged(){
  // The OS picker may temporarily hide the document. A single armed picker
  // may return while visible; ongoing reads/work never survive hiding.
  if(!pageVisible())visibilityEpoch++;
  if(!pageVisible()&&["reading","working"].includes(view.status))cancel();
  else paint();
 }
 return {setLanguage(l){if(Object.hasOwn(labels,l)){lang=l;paint();}},cancel,
  visibilityChanged,refresh:paint,
  pagehide(){pageActive=false;cancel();},
  pageshow(){pageActive=true;paint();}};
}


// Explicit downloads only. Retain a bounded number of blob URLs for browser
// download startup; never leak unbounded file copies or revoke synchronously.
function createDownloadManager({document,URL,setTimer=setTimeout,clearTimer=clearTimeout,delayMs=1000,maxPending=4}){
 const pending=new Map();
 let opening=false,unavailable=false,epoch=0;
 function release(entry){
  if(!entry||pending.get(entry.url)!==entry)return;
  pending.delete(entry.url);
  if(entry.timer!==null){try{clearTimer(entry.timer);}catch{}}
  try{URL.revokeObjectURL(entry.url);}catch{unavailable=true;}
 }
 function save({blob,name},current){
  if(!current())return null;
  if(unavailable)return "download_unavailable";
  if(opening||pending.size>=maxPending)return "download_busy";
  opening=true;
  const ticket=epoch;
  const admitted=()=>ticket===epoch&&current();
  let entry=null,link=null;
  try{
   const url=URL.createObjectURL(blob);
   if(pending.has(url))throw Error("Duplicate download URL");
   entry={url,timer:null};pending.set(url,entry);
   if(!admitted()){release(entry);return null;}
   link=document.createElement("a");link.href=url;link.download=name;link.hidden=true;
   document.body.appendChild(link);
   if(!admitted()||pending.get(url)!==entry){release(entry);return null;}
   link.click();
   // A synchronous pagehide may have retired this exact startup URL.
   // Never reinsert it, and never revoke the same entry twice.
   if(pending.get(url)!==entry)return null;
   const timer=setTimer(()=>release(entry),delayMs);
   if(pending.get(url)===entry)entry.timer=timer;
   else {try{clearTimer(timer);}catch{}}
   return null;
  }catch{release(entry);return unavailable?"download_unavailable":"download_failed";}
  finally{try{link?.remove();}catch{}opening=false;}
 }
 function close(){epoch++;for(const entry of [...pending.values()])release(entry);}
 return Object.freeze({save,close});
}


function mountLosslessPanel(env, manifest){
 const doc=env.document,root=doc.getElementById("losslessPanel");
 if(!root)return null;
 const available=typeof env.Worker==="function"&&typeof env.FileReader==="function"&&
     ["https:","http:"].includes(env.location.protocol);
 // Relative to the page's own directory; never read a user URL.
 const workerURL=new env.URL(manifest.name,env.location.href);
 const downloader=createDownloadManager({document:doc,URL:env.URL,setTimer:env.setTimeout,clearTimer:env.clearTimeout});
 const panel=attachPanel({get:id=>doc.getElementById(id),available,
  createWorker:()=>createVerifiedWorker({makeWorker:()=>new env.Worker(workerURL.href,{name:"layout-fixer-lossless"}),version:manifest.version}),
  createReader:file=>createAbortableReader(file,{makeReader:()=>new env.FileReader()}),
  activeElement:()=>doc.activeElement,save:downloader.save,root,document:doc});
 panel.setLanguage(doc.documentElement.lang);
 const observer=new env.MutationObserver(()=>panel.setLanguage(doc.documentElement.lang));
 observer.observe(doc.documentElement,{attributes:true,attributeFilter:["lang"]});
 root.addEventListener("toggle",()=>{if(!root.open)panel.cancel();else panel.refresh();});
 // A close/reopen can coalesce to one toggle event. An observed removal of
 // the open attribute still revokes the previous picker/session.
 const disclosure=new env.MutationObserver(records=>{
  if(!root.open||records.some(record=>record.attributeName==="open"&&record.oldValue!==null))panel.cancel();
  else panel.refresh();
 });
 disclosure.observe(root,{attributes:true,attributeFilter:["open"],attributeOldValue:true});
 doc.addEventListener("visibilitychange",()=>panel.visibilityChanged());
 env.addEventListener("pagehide",()=>{panel.pagehide();downloader.close();});
 env.addEventListener("pageshow",()=>panel.pageshow());
 root.hidden=false;
 return panel;
}

mountLosslessPanel(window,{"name":"lossless-worker.d47dea7070e50e09.js","hash":"d47dea7070e50e09e74488c8d6d1f67d859c787fae22ee106d6aae39e8e8d29b","version":"71d650cf28789d20e1276575205d2efa7f3878c7f0aa1ff8ce378825e1221126"});
})();
