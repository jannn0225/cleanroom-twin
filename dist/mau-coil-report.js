'use strict';
const MAUCoilReport=(()=>{
const f=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('zh-TW',{maximumFractionDigits:d}):'—';
function report(row,p){
 const first=row?.series.find(s=>s.timestamp)?.timestamp,year=first?new Date(Date.parse(first)+28800000).getUTCFullYear():null;
 const hours=year?(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/3600000:8760,start=year?Date.UTC(year,0,1)-28800000:null;
 const fixed=Number.isFinite(row?.fixedLoad);let data=[];
 if(fixed)data=Array.from({length:hours},(_,i)=>({timestamp:start===null?null:new Date(start+i*3600000).toISOString(),hour:i+1,value:row.fixedLoad,power:row.power,deltaH:row.deltaH,massFlow:row.massFlow,inletH:row.inlet?.h,outletH:row.outlet?.h}));
 else if(p.fes.source==='history'){
  const seen=new Map();for(const x of row?.series||[]){const t=Date.parse(x.timestamp),hour=Math.ceil((t-start)/3600000);if(Number.isFinite(t)&&hour>=0&&hour<=hours)seen.set(hour,{...x,hour});}data=[...seen.values()].sort((a,b)=>a.hour-b.hour);
 }
 const valid=data.filter(x=>Number.isFinite(x.value)),electric=data.filter(x=>Number.isFinite(x.power)),complete=valid.length===hours;
 return {data,hours,year,fixed,count:valid.length,complete,heat:valid.length?valid.reduce((s,x)=>s+x.value,0):null,electric:complete&&electric.length===hours?electric.reduce((s,x)=>s+x.power,0):null};
}
function filterData(data,mode){return mode==='powered'?data.filter(x=>Number.isFinite(x.power)&&x.power>0):data;}
function install(root,result,p,coils){
 const reports=new Map(coils.map(x=>[x.id,report(result.rows.find(r=>r.id===x.id),p)]));
 for(const card of root.querySelectorAll('[data-coil-panel]')){
  const r=reports.get(card.dataset.coilPanel),svg=card.querySelector('.coil-load-chart');if(!svg||!r)continue;
  const sum=document.createElement('p');sum.className='coil-year-total';sum.innerHTML=`<b>${r.complete?'全年熱量合計':'已載入時段熱量小計'}：${f(r.heat)} kWhth</b> <span>（${r.count.toLocaleString()} / ${r.hours.toLocaleString()} 小時${r.fixed?' · 固定設計負載':''}）</span>`;svg.before(sum);
  const tools=document.createElement('div');tools.className='coil-zoom-tools';tools.innerHTML='<button type="button" class="textbtn">還原視圖</button><span>100%</span><small>滑鼠滾輪放大／縮小，刻度自動細分；按住滑鼠左鍵拖曳平移</small>';svg.before(tools);
  MAUCoilPlot.mount(svg,r,tools,['preheat','reheat'].includes(result.rows.find(x=>x.id===card.dataset.coilPanel)?.type));
  const details=document.createElement('details');details.className='coil-calculation-details';details.innerHTML='<summary>計算明細 · 時間點與焓差</summary><label class="coil-detail-filter">顯示時間點<select aria-label="'+MAUComponents.types[result.rows.find(x=>x.id===card.dataset.coilPanel)?.type]?.name+'計算明細時間點" data-coil-detail-filter><option value="all">逐時時間點（全部）</option><option value="powered">有耗電量的時間點</option></select></label><p class="fine">每筆代表 1 小時；熱量＝熱負載 × 1 h。缺值不當作 0。有耗電量僅列出未四捨五入前耗電大於 0 的時間點。焓差單位 kJ/kg 乾空氣。</p><p class="fine" data-detail-count></p><div class="coil-detail-table"></div>';card.append(details);
  const draw=()=>{const data=filterData(r.data,details.querySelector('select').value);details.querySelector('[data-detail-count]').textContent='顯示 '+data.length.toLocaleString()+' / '+r.data.length.toLocaleString()+' 筆';details.querySelector('.coil-detail-table').innerHTML=data.length?`<table><thead><tr><th>時間（台灣）</th><th>起點焓</th><th>終點焓</th><th>採用焓差</th><th>質量流率 kg/s</th><th>熱負載 kWth</th><th>耗電 kWh</th></tr></thead><tbody>${data.map(x=>`<tr><td>${x.timestamp?new Date(x.timestamp).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}):'第 '+x.hour+' 小時'}</td><td>${f(x.inletH,4)}</td><td>${f(x.outletH,4)}</td><td>${f(x.deltaH,4)}</td><td>${f(x.massFlow,4)}</td><td>${EnergyNumbers.format(x.value,'kWth')}</td><td>${EnergyNumbers.format(x.power,'kWh')}</td></tr>`).join('')}</tbody></table>`:r.data.length?'所選篩選條件沒有耗電時間點。':'尚無逐時資料，請先於能源總覽選擇所在地區與外氣資料年份。';};
  details.addEventListener('toggle',()=>{if(details.open&&!details.dataset.loaded){details.dataset.loaded='true';draw();}});details.querySelector('select').addEventListener('change',draw);
 }
}
return {report,filterData,install};
})();
if(typeof module!=='undefined')module.exports=MAUCoilReport;
