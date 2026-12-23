"use strict";
(() => {
 const $=id=>document.getElementById(id), source=$("source"), result=$("result");
 const ru={"ё":"\u0060","й":"q","ц":"w","у":"e","к":"r","е":"t","н":"y","г":"u","ш":"i","щ":"o","з":"p","х":"[","ъ":"]","ф":"a","ы":"s","в":"d","а":"f","п":"g","р":"h","о":"j","л":"k","д":"l","ж":";","э":"'","я":"z","ч":"x","с":"c","м":"v","и":"b","т":"n","ь":"m","б":",","ю":"."};
 const ruMap={...ru}; Object.entries(ru).forEach(([c,k])=>ruMap[c.toUpperCase()]=k.toUpperCase());
 Object.assign(ruMap,{"Ё":"~","Х":"{","Ъ":"}","Ж":":","Э":"\"","Б":"<","Ю":">"});
 const tjMap={...ruMap,"ғ":"~g","ӣ":"~i","қ":"~q","ӯ":"~u","ҳ":"~h","ҷ":"~j","Ғ":"~G","Ӣ":"~I","Қ":"~Q","Ӯ":"~U","Ҳ":"~H","Ҷ":"~J"};
 const reverse=m=>Object.fromEntries(Object.entries(m).map(([a,b])=>[b,a]));
 const enRu=reverse(ruMap), enTj=reverse(tjMap);
 const words={
 en:{englishLayout:"English",russianLayout:"Russian",tajikLayout:"Tajik",autoLayout:"Auto",detectedLayout:"Detected",historyChanged:"History changed in another tab. Copy any text you need, then reload this tab.",interfaceLanguage:"Interface language",toggleTheme:"Toggle theme",helpLabel:"Help",clearInputLabel:"Clear input",directionLabel:"Conversion direction",copyFailed:"Could not copy automatically. Copy the result manually.",subtitle:"Keyboard layout correction · Offline",hero:"Fix your text. Instantly.",tagline:"Recover text typed with the wrong keyboard layout.",auto:"AUTO",detectReady:"Automatic detection ready",input:"INPUT",result:"RESULT",shortcut:"Ctrl / ⌘ + Enter to convert",convert:"↗ Convert text",swap:"⇄ Swap",paste:"Paste",copy:"Copy",import:"Import .txt",download:"Download",clear:"Clear",privacy:"Private by design · Processing stays on this device",history:"Recent conversions",historyEmpty:"Your recent conversions will appear here.",guide:"Quick guide",tip1:"Choose a direction or use AUTO for Cyrillic text.",tip2:"AUTO uses the Tajik layout when Tajik-specific letters are present. For shared Cyrillic letters it uses the Russian layout. For Latin text, choose the target layout.",tip3:"Swap reverses the last conversion.",tip4:"History is stored locally in this browser.",tip5:"Works offline after the page is loaded.",footer:"Created by Khayom · Offline keyboard layout correction",ready:"Ready",converted:"Converted",notConverted:"Not converted",codePoints:"Unicode code points",mode:"Mode",ruen:"Russian → English",enru:"English → Russian",tjen:"Tajik → English",entj:"English → Tajik",autoMode:"Automatic detection",enter:"Enter some text first",nothing:"Nothing to swap",copied:"Result copied",pasteFail:"Use your device's Paste command",pasted:"Text pasted",imported:"File imported",importFailed:"Could not read the file. Choose it again.",invalidUtf8:"This file is not valid UTF-8. Save it as UTF-8 and try again.",noResult:"No result to download",help:"Shortcut: Ctrl / ⌘ + Enter = Convert",removed:"History item removed",deleteHistory:"Delete history item",historyRemoveFailed:"Could not delete the saved item. It is still in your history.",historySessionOnly:"Some history is only available in this tab until it closes.",historyUnavailable:"Saved history is unavailable. New entries stay in this tab only.",historySessionRemoved:"Item removed from this tab.",load:"Conversion loaded",autoUsesRu:"Using Russian keyboard layout (RU → EN)",autoUsesTj:"Using Tajik keyboard layout (TJ → EN)",detectedEn:"Latin text: choose EN → RU or EN → TJ",mixedInput:"Mixed Latin and Cyrillic letters: choose a direction.",unsupportedInput:"AUTO found no supported letters. Enter text with Russian, Tajik, or English letters.",ruSelected:"Enter Russian text to convert.",tjSelected:"Enter Tajik text to convert.",enSelected:"Enter English text to convert.",tooLarge:"Text file is too large (maximum 2 MB)"},
 ru:{englishLayout:"Английский",russianLayout:"Русский",tajikLayout:"Таджикский",autoLayout:"Авто",detectedLayout:"Автоопределение",historyChanged:"История изменилась в другой вкладке. Скопируйте нужный текст и обновите эту вкладку.",interfaceLanguage:"Язык интерфейса",toggleTheme:"Переключить тему",helpLabel:"Справка",clearInputLabel:"Очистить ввод",directionLabel:"Направление преобразования",copyFailed:"Не удалось скопировать автоматически. Скопируйте результат вручную.",subtitle:"Исправление раскладки клавиатуры · Офлайн",hero:"Исправьте текст мгновенно.",tagline:"Восстановление текста, набранного в неверной раскладке.",auto:"АВТО",detectReady:"Автоопределение готово",input:"ВВОД",result:"РЕЗУЛЬТАТ",shortcut:"Ctrl / ⌘ + Enter — преобразовать",convert:"↗ Исправить текст",swap:"⇄ Обменять",paste:"Вставить",copy:"Копировать",import:"Импорт .txt",download:"Скачать",clear:"Очистить",privacy:"Конфиденциально · Обработка только на этом устройстве",history:"Последние преобразования",historyEmpty:"Здесь появятся последние преобразования.",guide:"Краткая инструкция",tip1:"Выберите направление или используйте АВТО для кириллицы.",tip2:"АВТО выбирает таджикскую раскладку при наличии особых таджикских букв, а для общих букв кириллицы — русскую. Для латиницы выберите раскладку назначения.",tip3:"Обмен меняет направление последнего преобразования.",tip4:"История хранится локально в браузере.",tip5:"Работает офлайн после загрузки страницы.",footer:"Автор: Khayom · Исправление раскладки офлайн",ready:"Готово",converted:"Преобразовано",notConverted:"Не преобразовано",codePoints:"Кодовые точки Юникода",mode:"Режим",ruen:"Русский → Английский",enru:"Английский → Русский",tjen:"Таджикский → Английский",entj:"Английский → Таджикский",autoMode:"Автоопределение",enter:"Сначала введите текст",nothing:"Нет текста для обмена",copied:"Результат скопирован",pasteFail:"Используйте команду «Вставить» устройства",pasted:"Текст вставлен",imported:"Файл импортирован",importFailed:"Не удалось прочитать файл. Выберите его снова.",invalidUtf8:"Файл не в кодировке UTF-8. Сохраните его в UTF-8 и повторите попытку.",noResult:"Нет результата для скачивания",help:"Ctrl / ⌘ + Enter = исправить",removed:"Запись удалена",deleteHistory:"Удалить запись из истории",historyRemoveFailed:"Не удалось удалить сохранённую запись. Она осталась в истории.",historySessionOnly:"Некоторые записи доступны только до закрытия этой вкладки.",historyUnavailable:"Сохранённая история недоступна. Новые записи останутся только в этой вкладке.",historySessionRemoved:"Запись удалена из этой вкладки.",load:"Преобразование загружено",autoUsesRu:"Выбрана русская раскладка (RU → EN)",autoUsesTj:"Выбрана таджикская раскладка (TJ → EN)",detectedEn:"Латиница: выберите EN → RU или EN → TJ",mixedInput:"В тексте есть латиница и кириллица. Выберите направление.",unsupportedInput:"Автоопределение не нашло поддерживаемых букв. Введите текст с русскими, таджикскими или английскими буквами.",ruSelected:"Введите русский текст для преобразования.",tjSelected:"Введите таджикский текст для преобразования.",enSelected:"Введите английский текст для преобразования.",tooLarge:"Файл слишком большой (максимум 2 МБ)"},
 tg:{englishLayout:"Англисӣ",russianLayout:"Русӣ",tajikLayout:"Тоҷикӣ",autoLayout:"Худкор",detectedLayout:"Муайян мешавад",historyChanged:"Таърих дар ҷадвали дигар тағйир ёфт. Матни лозимро нусха бардоред, баъд ин ҷадвалро нав кунед.",interfaceLanguage:"Забони интерфейс",toggleTheme:"Иваз кардани мавзӯъ",helpLabel:"Кумак",clearInputLabel:"Пок кардани матни воридшуда",directionLabel:"Самти табдил",copyFailed:"Худкор нусхабардорӣ нашуд. Натиҷаро дастӣ нусхабардорӣ кунед.",subtitle:"Ислоҳи раскладкаи клавиатура · Бе интернет",hero:"Матнатонро фавран ислоҳ кунед.",tagline:"Барқарор кардани матне, ки бо раскладкаи нодуруст чоп шудааст.",auto:"ХУДКОР",detectReady:"Муайянкунии худкор омода аст",input:"МАТНИ ВОРИДОТӢ",result:"НАТИҶА",shortcut:"Ctrl / ⌘ + Enter барои табдил",convert:"↗ Ислоҳи матн",swap:"⇄ Иваз кардан",paste:"Гузоштан",copy:"Нусхабардорӣ",import:"Воридоти .txt",download:"Боргирӣ",clear:"Пок кардан",privacy:"Махфӣ · Коркард танҳо дар ҳамин дастгоҳ",history:"Табдилҳои охирин",historyEmpty:"Табдилҳои охирин дар ин ҷо пайдо мешаванд.",guide:"Дастури кӯтоҳ",tip1:"Самти табдилро интихоб кунед ё барои матни кириллӣ ХУДКОР-ро истифода баред.",tip2:"ХУДКОР бо ҳарфҳои хоси тоҷикӣ раскладкаи тоҷикиро интихоб мекунад, бо ҳарфҳои муштараки кириллӣ бошад, русиро. Барои матни лотинӣ раскладкаи мақсадро интихоб кунед.",tip3:"Ивазкунӣ самти табдили охиринро баръакс мекунад.",tip4:"Таърих дар браузери ҳамин дастгоҳ нигоҳ дошта мешавад.",tip5:"Пас аз бор шудани саҳифа бе интернет кор мекунад.",footer:"Муаллиф: Khayom · Ислоҳи раскладка бе интернет",ready:"Омода",converted:"Табдил ёфт",notConverted:"Табдил нашудааст",codePoints:"Нуқтаҳои рамзии Юникод",mode:"Реҷа",ruen:"Русӣ → Англисӣ",enru:"Англисӣ → Русӣ",tjen:"Тоҷикӣ → Англисӣ",entj:"Англисӣ → Тоҷикӣ",autoMode:"Муайянкунии худкор",enter:"Аввал матн ворид кунед",nothing:"Барои иваз кардан натиҷа нест",copied:"Натиҷа нусхабардорӣ шуд",pasteFail:"Фармони «Гузоштан»-и дастгоҳро истифода баред",pasted:"Матн гузошта шуд",imported:"Файл ворид карда шуд",importFailed:"Файл хонда нашуд. Онро аз нав интихоб кунед.",invalidUtf8:"Рамзгузории файл UTF-8 нест. Онро бо UTF-8 захира карда, аз нав кӯшиш кунед.",noResult:"Барои боргирӣ натиҷа нест",help:"Ctrl / ⌘ + Enter = ислоҳи матн",removed:"Сабт ҳазф шуд",deleteHistory:"Ҳазфи сабти таърих",historyRemoveFailed:"Сабти захирашуда ҳазф нашуд. Он ҳанӯз дар таърих аст.",historySessionOnly:"Баъзе сабтҳо танҳо то бастани ҳамин ҷадвал дастрасанд.",historyUnavailable:"Таърихи захирашуда дастрас нест. Сабтҳои нав танҳо дар ҳамин ҷадвал мемонанд.",historySessionRemoved:"Сабт аз ҳамин ҷадвал ҳазф шуд.",load:"Табдил бор карда шуд",autoUsesRu:"Раскладкаи русӣ интихоб шуд (RU → EN)",autoUsesTj:"Раскладкаи тоҷикӣ интихоб шуд (TJ → EN)",detectedEn:"Матни лотинӣ: EN → RU ё EN → TJ-ро интихоб кунед",mixedInput:"Дар матн ҳарфҳои лотинӣ ва кириллӣ омехтаанд. Самтро интихоб кунед.",unsupportedInput:"Худкор ҳарфи дастгиришаванда наёфт. Матнеро бо ҳарфҳои русӣ, тоҷикӣ ё англисӣ ворид кунед.",ruSelected:"Барои табдил матни русиро ворид кунед.",tjSelected:"Барои табдил матни тоҷикиро ворид кунед.",enSelected:"Барои табдил матни англисиро ворид кунед.",tooLarge:"Файл калон аст (ҳадди аксар 2 МБ)"}};
 let lang="en",mode="auto",last="ruEn",history=[];
 const t=k=>words[lang][k]||words.en[k]||k;
 const historyKey="layout-fixer-history-v41";
 let historyReadable=false,persistedHistory=new Set(),persistedRaw=null,historyChanged=false;
 let editorRevision=0,resultDirection=null,resultStatusKey="ready",autoHintKey=null;
 const name={ruEn:"ruen",enRu:"enru",tgEn:"tjen",enTj:"entj",auto:"autoMode"};
 const toast=m=>{const e=$("toast");e.textContent=m;e.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>e.classList.remove("show"),2200);};
 // String iteration counts code points without changing content or allocating an array.
 function formatCodePointCount(text){let total=0;for(const _ of text)total++;return t("codePoints")+": "+total;}
 const count=()=>{$("sourceCount").textContent=formatCodePointCount(source.value);$("resultCount").textContent=formatCodePointCount(result.value);$("copyBtn").disabled=$("downloadBtn").disabled=!result.value;};
 function invalidateResult(){result.value="";resultDirection=null;resultStatusKey="notConverted";autoHintKey=null;modeUI();count();}
 function applySource(value){source.value=value;invalidateResult();}
 function showModeHint(){const key=mode==="auto"&&autoHintKey?autoHintKey:({ruEn:"ruSelected",tgEn:"tjSelected",enRu:"enSelected",enTj:"enSelected",auto:"detectReady"})[mode];$("detectLabel").textContent=t(key);}
 function modeUI(){
  showModeHint();
  ["ruEn","enRu","tgEn","enTg","auto"].forEach(id=>{const button=$(id),active=mode===(id==="enTg"?"enTj":id);button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));});
  const displayedMode=mode==="auto"&&autoHintKey&&resultDirection?resultDirection:mode;
  $("modeInfo").textContent=t("mode")+": "+t(name[displayedMode]);
  $("inputLang").textContent=t(({ruEn:"russianLayout",enRu:"englishLayout",tgEn:"tajikLayout",enTj:"englishLayout",auto:"autoLayout"})[mode]);
  // The result label belongs to the existing output, not the next conversion.
  const outputDirection=resultDirection||mode;
  $("outputLang").textContent=t(({ruEn:"englishLayout",enRu:"russianLayout",tgEn:"englishLayout",enTj:"tajikLayout",auto:"detectedLayout"})[outputDirection]);
  $("resultStatus").textContent=t(resultStatusKey);
 }
 function selectMode(next){if(mode!==next)autoHintKey=null;mode=next;modeUI();}
 function renderHistory(){const h=$("history");h.replaceChildren();if(!history.length&&historyReadable&&!historyChanged){const d=document.createElement("div");d.className="empty";d.textContent=t("historyEmpty");h.append(d);return;}history.forEach(x=>{const row=document.createElement("div");row.className="history-item";const label=document.createElement("div");label.className="history-text";label.textContent=x.input.replace(/\s+/g," ").slice(0,90);const open=document.createElement("button");open.textContent=lang==="tg"?"Кушодан":lang==="ru"?"Открыть":"Open";open.onclick=()=>{++editorRevision;source.value=x.input;result.value=x.output;mode=x.direction;last=x.direction;resultDirection=x.direction;resultStatusKey="converted";autoHintKey=null;modeUI();count();toast(t("load"));};const del=document.createElement("button");del.textContent="×";del.setAttribute("aria-label",t("deleteHistory"));del.onclick=()=>removeHistoryItem(x);row.append(label,open,del);h.append(row);});
  if(historyChanged){
   const notice=document.createElement("div");
   notice.className="empty";
   notice.textContent=t("historyChanged");
   h.append(notice);
  }
  if(!historyReadable||history.some(entry=>!persistedHistory.has(entry))){
   const notice=document.createElement("div");
   notice.className="empty";
   notice.textContent=t(historyReadable?"historySessionOnly":"historyUnavailable");
   h.append(notice);
  }
 }
 function saveHistory(entries=history){
  if(!historyReadable||historyChanged)return false;
  try{
   if(localStorage.getItem(historyKey)!==persistedRaw){
    historyChanged=true;
    return false;
   }
   const nextRaw=JSON.stringify(entries);
   localStorage.setItem(historyKey,nextRaw);
   persistedRaw=nextRaw;
  }catch{return false;}
  persistedHistory=new Set(entries);
  return true;
 }
 function removeHistoryItem(entry){
  const next=history.filter(item=>item!==entry),wasPersisted=persistedHistory.has(entry);
  if(wasPersisted&&!saveHistory(next)){
   if(historyChanged)renderHistory();
   toast(t(historyChanged?"historyChanged":"historyRemoveFailed"));
   return;
  }
  history=next;
  renderHistory();
  toast(t(wasPersisted?"removed":"historySessionRemoved"));
 }
 function detect(s){const detected=window.LayoutFixerDetection.detect(s);const messageKey=detected.kind==="tajik"?"autoUsesTj":detected.kind==="russian"?"autoUsesRu":detected.kind==="latin"?"detectedEn":detected.kind==="mixed"?"mixedInput":"unsupportedInput";return {d:detected.direction,key:messageKey};}
 function convertText(s,d){const m={ruEn:ruMap,enRu:enRu,tgEn:tjMap,enTj:enTj}[d],detector=window.LayoutFixerDetection;if((d==="ruEn"||d==="tgEn")&&typeof detector?.convertCyrillic==="function")return detector.convertCyrillic(s,m);if(d==="enTj"){let out="";for(let i=0;i<s.length;){const pair=s.slice(i,i+2);if(Object.prototype.hasOwnProperty.call(m,pair)){out+=m[pair];i+=2;}else{const ch=s[i];out+=m[ch]??ch;i++;}}return out;}return Array.from(s,c=>m[c]??c).join("");}
 function convert(){
  ++editorRevision;
  const s=source.value;
  if(!s.trim()){invalidateResult();toast(t("enter"));source.focus();return;}
  let d=mode;
  autoHintKey=null;
  if(d==="auto"){
   const x=detect(s);d=x.d;autoHintKey=x.key;
   if(!d){result.value="";resultDirection=null;resultStatusKey="notConverted";modeUI();count();toast(t(x.key));return;}
  }
  result.value=convertText(s,d);last=d;resultDirection=d;resultStatusKey="converted";
  modeUI();count();
  history.unshift({input:s,output:result.value,direction:d});history=history.slice(0,20);saveHistory();renderHistory();
 }
 const accessibleLabels=[
  ["uiLang","interfaceLanguage"],
  ["themeBtn","toggleTheme",true],
  ["helpBtn","helpLabel",true],
  ["clearInputBtn","clearInputLabel",true],
  ["directionGroup","directionLabel"]
 ];
 function setLang(){document.documentElement.lang=lang;
  for(const [id,key,tooltip] of accessibleLabels){
   const control=$(id);
   if(!control)continue;
   const label=t(key);
   control.setAttribute("aria-label",label);
   if(tooltip)control.title=label;
  }
  document.querySelectorAll("[data-i18n]").forEach(e=>e.textContent=t(e.dataset.i18n));source.placeholder=lang==="tg"?"Матнро дар ин ҷо нависед…":lang==="ru"?"Введите или вставьте текст…":"Type or paste text here…";result.placeholder=lang==="tg"?"Натиҷа дар ин ҷо пайдо мешавад…":lang==="ru"?"Результат появится здесь…":"Your result will appear here…";modeUI();count();renderHistory();}
 function clear(){++editorRevision;source.value="";result.value="";resultDirection=null;resultStatusKey="ready";autoHintKey=null;modeUI();count();source.focus();}
 $("ruEn").onclick=()=>selectMode("ruEn");$("enRu").onclick=()=>selectMode("enRu");$("tgEn").onclick=()=>selectMode("tgEn");$("enTg").onclick=()=>selectMode("enTj");$("auto").onclick=()=>selectMode("auto");
 $("uiLang").onchange=e=>{lang=e.target.value;setLang();};$("convertBtn").onclick=convert;
 $("swapBtn").onclick=()=>{++editorRevision;if(!result.value){toast(t("nothing"));return;}const rev={ruEn:"enRu",enRu:"ruEn",tgEn:"enTj",enTj:"tgEn"}[last];source.value=result.value;result.value="";mode=rev;last=rev;invalidateResult();};
 $("clearInputBtn").onclick=clear;$("clearBtn").onclick=clear;
 $("copyBtn").onclick=async()=>{
  if(!result.value)return;
  const revision=editorRevision;
  try{await navigator.clipboard.writeText(result.value);}
  catch{
   if(revision!==editorRevision)return;
   try{
    result.select();
    if(document.execCommand("copy")===true){toast(t("copied"));return;}
   }catch{}
   toast(t("copyFailed"));
   return;
  }
  if(revision===editorRevision)toast(t("copied"));
 };
 $("pasteBtn").onclick=async()=>{
  const revision=++editorRevision;
  try{const value=await navigator.clipboard.readText();if(revision!==editorRevision)return;applySource(value);toast(t("pasted"));}
  catch{if(revision===editorRevision)toast(t("pasteFail"));}
 };
 $("importBtn").onclick=()=>$("fileInput").click();
 $("fileInput").onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  const revision=++editorRevision;
  e.target.value="";
  if(f.size>2097152){toast(t("tooLarge"));return;}
  let bytes;
  try{bytes=await f.arrayBuffer();}
  catch{if(revision===editorRevision)toast(t("importFailed"));return;}
  if(revision!==editorRevision)return;
  let value;
  try{value=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
  catch{toast(t("invalidUtf8"));return;}
  applySource(value);toast(t("imported"));
 };
 $("downloadBtn").onclick=()=>{if(!result.value){toast(t("noResult"));return;}const u=URL.createObjectURL(new Blob([result.value],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download="layout-fixed.txt";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 $("themeBtn").onclick=()=>{const l=document.documentElement.classList.toggle("light");try{localStorage.setItem("layout-fixer-theme",l?"light":"dark");}catch{}};
 $("helpBtn").onclick=()=>toast(t("help"));source.oninput=()=>{++editorRevision;invalidateResult();};source.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();convert();}};
 try{if(localStorage.getItem("layout-fixer-theme")==="light")document.documentElement.classList.add("light");}catch{}
 try{
  const raw=localStorage.getItem(historyKey),stored=JSON.parse(raw||"[]");
  if(Array.isArray(stored)){
   history=stored.filter(x=>x&&typeof x.input==="string"&&typeof x.output==="string"&&name[x.direction]).slice(0,20);
   persistedHistory=new Set(history);
   persistedRaw=raw;
   historyReadable=true;
  }
 }catch{}
 $("uiLang").value=lang;setLang();count();
})();
