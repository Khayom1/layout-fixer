(()=>{'use strict';
const b=document.getElementById('openPhysicalPanel'),p=document.getElementById('physicalPanel'),status=document.getElementById('physicalLoadStatus');
if(!b||!p||!status)return;
const copy={en:['Open physical keyboard preview','Loading preview…','Preview could not load. Try again.','Preview unavailable. Reload the page.'],ru:['Открыть предпросмотр раскладки','Загрузка предпросмотра…','Не удалось загрузить. Повторите попытку.','Предпросмотр недоступен. Обновите страницу.'],tg:['Кушодани пешнамоиши клавиатура','Пешнамоиш бор шуда истодааст…','Бор нашуд. Боз кӯшиш кунед.','Пешнамоиш дастрас нест. Саҳифаро нав кунед.']};
let state=0,active=true;
function locale(){return copy[document.documentElement.lang.toLowerCase().split('-')[0]]||copy.en}
function render(){const c=locale();b.textContent=c[0];b.disabled=state===1||state===3;status.textContent=state===1?c[1]:state===2?c[2]:state===3?c[3]:''}
function open(){if(!active)return;p.open=true;p.querySelector('summary')?.focus()}
b.addEventListener('click',()=>{if(state===1||state===3)return;if(!p.hidden){open();return;}state=1;render();
const script=document.createElement('script');script.src=new URL('physical-panel.19ca02941a14f251.js',document.baseURI).href;script.integrity='sha256-GcoClBoU8lFez6F+HpU1XGjEUnY9FLPa6g4BwR0CZ6Q=';script.crossOrigin='anonymous';
script.onload=()=>{if(p.hidden){state=3;render();return;}state=0;render();open()};
script.onerror=()=>{script.remove();state=2;render()};
document.head.appendChild(script);
});
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
window.addEventListener('pagehide',()=>{active=false});window.addEventListener('pageshow',()=>{active=true});
render();b.hidden=false;
})();