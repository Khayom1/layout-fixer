(()=>{'use strict';
const b=document.getElementById('openPhysicalPanel'),p=document.getElementById('physicalPanel'),status=document.getElementById('physicalLoadStatus');
if(!b||!p||!status)return;
const copy={en:['Open physical keyboard preview','Loading preview…','Preview could not load. Try again.','Preview unavailable. Reload the page.'],ru:['Открыть предпросмотр раскладки','Загрузка предпросмотра…','Не удалось загрузить. Повторите попытку.','Предпросмотр недоступен. Обновите страницу.'],tg:['Кушодани пешнамоиши клавиатура','Пешнамоиш бор шуда истодааст…','Бор нашуд. Боз кӯшиш кунед.','Пешнамоиш дастрас нест. Саҳифаро нав кунед.']};
let state=0,active=true,visibilityEpoch=0,focusEpoch=0;
function visible(){return active&&document.hidden!==true}
function locale(){return copy[document.documentElement.lang.toLowerCase().split('-')[0]]||copy.en}
function render(){const c=locale();b.textContent=c[0];b.disabled=state===1||state===3;status.textContent=state===1?c[1]:state===2?c[2]:state===3?c[3]:''}
function open(focus=true){if(!visible())return;p.open=true;if(focus)p.querySelector('summary')?.focus()}
function triggerOwnsFocus(){const el=document.activeElement;return el===b||el===document.body||el==null}
b.addEventListener('click',()=>{if(!visible()||state===1||state===3)return;if(!p.hidden){open();return;}
const initialFocus=triggerOwnsFocus(),requestFocusEpoch=focusEpoch,epoch=visibilityEpoch;state=1;render();
const script=document.createElement('script');script.src=new URL('physical-panel.c170e8dedc338574.js',document.baseURI).href;script.integrity='sha256-wXDo3twzhXQERpBr4kOlSUWGejBCgcydVMPSdlT+cr4=';script.crossOrigin='anonymous';
script.onload=()=>{if(p.hidden){state=3;render();return;}state=0;render();
 // Loading can finish after the user resumes editing. Open the requested
 // panel, but only transfer focus if no newer control has claimed it.
 if(epoch===visibilityEpoch)open(initialFocus&&requestFocusEpoch===focusEpoch&&triggerOwnsFocus())};
script.onerror=()=>{script.remove();state=2;render()};
document.head.appendChild(script);
});
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
document.addEventListener('focusin',event=>{if(event.target!==b&&event.target!==document.body)focusEpoch++});
document.addEventListener('visibilitychange',()=>{if(document.hidden===true)visibilityEpoch++});
window.addEventListener('pagehide',()=>{active=false;visibilityEpoch++});window.addEventListener('pageshow',()=>{active=true});
render();b.hidden=false;
})();