'use strict';
const AdditionalSystems=(()=>{
const definitions=[['purewater','純水','純水製造設備用電','#648fa1','≈'],['wastewater','廢水','廢水處理設備用電','#789487','≈'],['lighting','照明設備','潔淨室及相關區域照明用電','#c3a95f','☼'],['office','Office','辦公室空調冷源分攤用電','#9a8ab0','▣'],['specialgas','特殊氣體','特殊氣體供應設備用電','#b58586','◈'],['specialchemical','特殊化學','特殊化學品供應設備用電','#aa8b6d','◈']];
const defaults={purewater:75,wastewater:75,lighting:20,specialgas:70,specialchemical:70};
const previousDensities={purewater:100,wastewater:100,specialgas:300,specialchemical:300};
const legacyGroups={water:['purewater','wastewater'],specialty:['specialgas','specialchemical']};
const defaultParams=id=>id==='lighting'?{}:id==='office'?{areaPerRT:16.5}:{wattsPerArea:defaults[id],densityDefaultsVersion:1};
const has=id=>definitions.some(x=>x[0]===id),finite=Number.isFinite,esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const systems=definitions.map(([id,name,full,color,icon])=>({id,name,full,color,icon,fields:id==='lighting'?[]:id==='office'?[['areaPerRT','每 1 RT 對應面積','m²/RT',16.5,.0001,1e8]]:[['wattsPerArea','每平方公尺功率','W/m²',defaults[id],0,1e8]],calc:p=>({power:p.power}),formula:id==='office'?'耗電量＝潔淨室面積 ÷ 每 RT 對應面積 × 0.7 × 運轉時數':'耗電量＝潔淨室面積 × 每平方公尺功率 ÷ 1000 × 運轉時數',note:full,check:id==='office'?'請填入潔淨室長、寬與每 RT 對應面積。':'請填入潔淨室長、寬與每平方公尺功率。'}));
function ensure(state){
 if(!state.params||typeof state.params!=='object'||Array.isArray(state.params)||!state.savings||typeof state.savings!=='object')return state;
 for(const [old,children]of Object.entries(legacyGroups)){
  if(!Object.hasOwn(state.params,old))continue;
  const previous=state.params[old];
  for(const id of children){
   if(!Object.hasOwn(state.params,id))state.params[id]=previous&&Object.hasOwn(previous,'wattsPerArea')?{wattsPerArea:previous.wattsPerArea}:defaultParams(id);
   for(const key of ['savings','confirmed'])if(state[key]&&Object.hasOwn(state[key],old)&&!Object.hasOwn(state[key],id))state[key][id]=state[key][old];
   if(Object.hasOwn(state,old+'Period')&&!Object.hasOwn(state,id+'Period'))state[id+'Period']=JSON.parse(JSON.stringify(state[old+'Period']));
  }
  for(const key of ['params','savings','confirmed'])if(state[key])delete state[key][old];
  delete state[old+'Period'];
 }
 for(const[id]of definitions){
  if(!state.params[id]||typeof state.params[id]!=='object'||Array.isArray(state.params[id]))state.params[id]=defaultParams(id);
  if(id==='lighting')state.params[id]={};
  else if(id==='office'){delete state.params[id].power;delete state.params[id].wattsPerArea;if(!Object.hasOwn(state.params[id],'areaPerRT')){const previous=state.params[id].pingPerRT;state.params[id].areaPerRT=Object.hasOwn(state.params[id],'pingPerRT')?(previous===null?null:previous===5?16.5:previous/.3025):16.5;}delete state.params[id].pingPerRT;}
  else{delete state.params[id].power;if(!Object.hasOwn(state.params[id],'wattsPerArea'))state.params[id].wattsPerArea=defaults[id];if(Object.hasOwn(previousDensities,id)){if(state.params[id].densityDefaultsVersion!==1&&state.params[id].wattsPerArea===previousDensities[id])state.params[id].wattsPerArea=defaults[id];state.params[id].densityDefaultsVersion=1;}}
  if(!Object.hasOwn(state.savings,id))state.savings[id]=0;
 }
 return state;
}
function area(state){const d=state.cleanroomDimensions||{};return [d.length,d.width].every(v=>finite(v)&&v>0&&v<=10000)?d.length*d.width:null;}
const lightingWattsPerArea=20,fixedAreaWatts=defaults;
function areaWatts(state,id){return id==='lighting'?20:state.params?.[id]?.wattsPerArea;}
function model(state,id){const a=area(state),density=areaWatts(state,id),areaPerRT=state.params?.office?.areaPerRT,ready=has(id)&&a!==null&&(id==='office'?finite(areaPerRT)&&areaPerRT>=.0001&&areaPerRT<=1e8:finite(density)&&density>=0&&density<=1e8),rt=id==='office'&&ready?a/areaPerRT:null,power=ready?(id==='office'?rt*.7:a*density/1000):null,h=finite(state.hours)&&state.hours>0?state.hours:null,energy=ready&&h!==null?power*h:null,target=state.savings?.[id]??0;return{ready,rt,power,energy,cost:energy!==null&&finite(state.tariff)&&state.tariff>0?energy*state.tariff:null,carbon:energy!==null&&finite(state.carbon)&&state.carbon>0?energy*state.carbon:null,saving:energy===null?null:energy*target/100,target};}
function render(state,id){
 const d=definitions.find(x=>x[0]===id),r=model(state,id),density=areaWatts(state,id),office=id==='office';
 document.getElementById('kpis').innerHTML=[['期間耗電量',r.energy,'kWh'],['預估用電費用',r.cost,'NT$'],['預估碳排放',r.carbon,'kgCO₂e'],['情境節電潛力',r.saving,'kWh']].map(([l,v,u],i)=>`<article class="kpi"><div class="label">${l}</div><strong>${EnergyNumbers.format(v,u,0)}<small>${u}</small></strong><p>${i===3?'依設定的電耗降低目標試算':r.ready?'依能源總覽運轉時數、電價與碳係數計算':office?'請填入潔淨室長度、寬度與有效的每 RT 對應面積':'請填入潔淨室長度、寬度與有效的每平方公尺功率'}</p></article>`).join('');
 document.getElementById('detail').innerHTML=`<article class="panel cda-section"><div class="stephead"><span>01</span><h2>${d[1]}參數輸入</h2></div><p>${office?'潔淨室面積連動能源總覽長度 × 寬度；每 1 RT 對應面積預設 16.5 m²/RT，可自行修改。以 0.7 kW/RT 計算空調冷源分攤耗電。':`潔淨室面積連動能源總覽的長度 × 寬度，${d[1]}按每平方公尺 ${density??'—'} W 計算。${id==='lighting'?'':'每平方公尺功率預設 '+defaults[id]+' W/m²，可自行修改。'}`}</p><div class="inputs"><label>潔淨室面積（連動能源總覽）<span>m²</span><input type="text" readonly aria-label="${d[1]}潔淨室面積" value="${EnergyNumbers.format(area(state),'m²')}"></label><label>${office?'每 1 RT 對應面積':'每平方公尺功率'}<span>${office?'m²/RT':'W/m²'}</span>${id==='lighting'?`<input type="text" readonly aria-label="${d[1]}每平方公尺功率" value="20">`:`<input type="number" data-additional-system="${id}" aria-label="${d[1]}${office?'每 1 RT 對應面積':'每平方公尺功率'}" min="${office?'.0001':'0'}" max="100000000" step="any" value="${(office?state.params[id].areaPerRT:state.params[id].wattsPerArea)??''}" placeholder="預設 ${office?16.5:defaults[id]}，可修改">`}</label></div><p class="fine">面積請至能源總覽修改，${d[1]}耗電會自動更新。${office?'每 RT 對應面積須大於 0；空白表示尚未設定。':'可填 0 表示本項無用電；空白表示尚未設定。'}</p><div class="formula">${office?`需求噸位（RT）＝潔淨室面積（m²）÷ 每 1 RT 對應面積（m²/RT）<br>平均電功率（kW）＝需求噸位（RT）× 0.7 kW/RT<br>`:`總電功率（kW）＝潔淨室面積（m²）× ${density??'—'} W/m² ÷ 1000<br>`}耗電量（kWh）＝平均電功率（kW）× 運轉時數（h）<br>電費＝耗電量 × 電價<br>碳排放＝耗電量 × 碳係數</div></article><article class="panel cda-section"><div class="stephead"><span>02</span><h2>${d[1]}總耗能</h2></div>${[...(office?[['需求噸位',r.rt,'RT']]:[]),['平均輸入電功率',r.power,'kW'],['期間耗電量',r.energy,'kWh'],['預估用電費用',r.cost,'NT$'],['預估碳排放',r.carbon,'kgCO₂e']].map(([l,v,u])=>`<div class="metricrow"><span>${l}</span><b>${EnergyNumbers.format(v,u)} <small>${u}</small></b></div>`).join('')}</article><article class="panel cda-section"><div class="stephead"><span>03</span><h2>情境節電試算</h2></div><label class="sliderrow"><span>電耗降低目標</span><input type="range" min="0" max="40" step="1" data-saving="${id}" aria-label="${d[1]}電耗降低目標" value="${r.target}"><output>${r.target}%</output></label><p class="fine">依目前耗電乘以設定比例試算，尚未套用設備控制模型。</p></article>`;
}
function bind(getState,changed){document.getElementById('detail').addEventListener('change',e=>{const el=e.target,id=el.dataset.additionalSystem;if(!has(id)||id==='lighting')return;const key=id==='office'?'areaPerRT':'wattsPerArea',v=el.value.trim()===''?null:el.valueAsNumber;if(v!==null&&(!finite(v)||v<(id==='office'?.0001:0)||v>1e8)){el.setCustomValidity(id==='office'?'每 1 RT 對應面積請輸入 0.0001 至 100,000,000 m²/RT，須大於 0。':id!=='lighting'?'每平方公尺功率請輸入 0 至 100,000,000 W/m²，不可為負數。':'平均電功率請輸入 0 至 100,000,000 kW，不可為負數。');el.reportValidity();return;}el.setCustomValidity('');getState().params[id][key]=v;changed();});}
function exportRows(state){return definitions.flatMap(([id,name])=>{const r=model(state,id);return[[''],[name],['潔淨室面積 m²',area(state)??''],...(id==='office'?[['每 1 RT 對應面積 m²/RT',state.params.office.areaPerRT??''],['需求噸位 RT',r.rt??''],['冷源電力係數 kW/RT',.7]]:[[id==='lighting'?'每平方公尺照明功率 W/m²':name+' 每平方公尺功率 W/m²',areaWatts(state,id)??'']]),['平均電功率 kW',r.power??''],['期間耗電量 kWh',r.energy??''],['電費 NT$',r.cost??''],['碳排 kgCO₂e',r.carbon??''],['情境電耗降低目標 %',r.target]];});}
return{definitions,systems,has,ensure,area,lightingWattsPerArea,model,render,bind,exportRows,defaultParams,legacyGroups};
})();
if(typeof module!=='undefined')module.exports=AdditionalSystems;
