'use strict';
const OverviewLive=(()=>{
const flowFields=[['流量','m³/h'],['壓力','Pa'],['功耗','kWe']];
const cards=[
 ['ffu','FFU',[['轉速','RPM'],['壓力','Pa'],['耗能','W']]],
 ['cda','CDA',[['出口壓力','bar(g)'],['出口露點溫度','°C'],['出口流量','CMH'],['功耗','kWe'],['ECF','kWh/m³']]],
 ['pcw','PCW',[['進水溫度','°C'],['出水溫度','°C'],['流量','m³/h'],['出口壓力','bar(g)'],['功耗','kWe']]],
 ['pv','PV 製程真空',[['流量','m³/h'],['壓力','kPa'],['功耗','kWe']]],
 ...['酸性排氣','鹼性排氣','一般排氣','有機排氣'].map(name=>['exhaust',name,flowFields])
];
const clock=()=>new Date().toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
function html(){return `<section class="panel overview-live" id="overview-live" aria-labelledby="overview-live-title"><div class="panelhead"><div><h2 id="overview-live-title">各系統 Real time</h2><p>集中查看各系統逐分資料欄位</p></div><span class="pill">尚未接入現場資料</span></div><p class="fine">時間為台灣頁面時間（UTC+8），每分鐘更新；設備讀值尚未串接，保留「—」，不以試算值代替。</p><div class="overview-live-cards">${cards.map(([id,name,fields])=>`<section class="exhaust-live-card" aria-label="${name} Real time"><div class="panelhead"><h3>${name}</h3><button type="button" class="textbtn" data-select="${id}">查看系統 ↗</button></div><h4>Real time</h4><div class="exhaust-live-grid"><div><span>時間（每分鐘更新）</span><time data-overview-live-clock>${clock()}</time></div>${fields.map(([label,unit])=>`<div><span>${label}</span><b>—</b><small>${unit}</small></div>`).join('')}</div></section>`).join('')}</div></section>`;}
let timer;
function render(){const root=document.getElementById('overview');document.getElementById('overview-live')?.remove();root.insertAdjacentHTML('beforeend',html());if(!timer)timer=setInterval(()=>{document.querySelectorAll('[data-overview-live-clock]').forEach(el=>el.textContent=clock());},60000);}
return {cards,html,render};
})();
if(typeof module!=='undefined')module.exports=OverviewLive;
