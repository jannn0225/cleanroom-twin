'use strict';
const MAUValidation=(()=>{
const M=typeof MAU!=='undefined'?MAU:require('./mau.js'),F=typeof MAUFES!=='undefined'?MAUFES:require('./mau-fes.js'),Fan=typeof MAUFan!=='undefined'?MAUFan:require('./mau-fan.js');
const valid=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
function collect(state,page){
 const p=M.effectivePlan(state.mauPlan,state.cleanroomDimensions,state.exhaustPlan),issues=[],seen=new Set(),names={preheat:'預熱盤管',precool:'預冷盤管',cooling:'冷卻盤管',reheat:'再熱盤管',fan:'風扇',humidifier:'加濕器'};
 const add=(where,field,reason,action,destination,selector)=>{const key=where+'|'+field+'|'+reason;if(seen.has(key))return;seen.add(key);issues.push({where,field,reason,action,destination,selector});};
 const check=(value,min,max,where,field,dest,selector,extra='')=>{if(valid(value,min,max))return true;add(where,field,value==null||value===''?'尚未填寫。':`目前值 ${value} 不符合有效範圍。`,`請填入 ${min}–${max} 的「${field}」。${extra}`,dest,selector);return false;};
 const overview='能源總覽 → 潔淨室條件';
 for(const [key,label]of [['length','長度（m）'],['width','寬度（m）'],['height','高度（m）']])check(state.cleanroomDimensions?.[key],.001,10000,overview,label,'all',`[data-cleanroom="${key}"]`,'此欄影響排氣風量與 MAU 外氣風量。');
 const roomT=check(state.dccPlan?.temperature,0,50,overview,'溫度（°C）','all','[data-cleanroom="temperature"]'),roomRH=check(state.dccPlan?.rh,1,100,overview,'相對濕度（% RH）','all','[data-cleanroom="rh"]');
 check(state.exhaustPlan?.ach,.001,1000,'排氣系統 → 01 參數輸入','排氣 ACH（次/h）','exhaust','[data-exhaust="ach"]','MAU 外氣風量＝總排氣風量＋體積 × 正壓 ACH。');
 check(p.pressurizationACH,0,1000,'MAU → MAU 計算 → 01 參數輸入','正壓換氣次數 ACH（次/h）','mau-calculation','[data-mau="pressurizationACH"]','不加計正壓風量時可填 0。');
 const weather=(p.fes.source==='history'?p.fes.weather:[{temperature:p.outdoorTemperature,rh:p.outdoorRH}])||[],validWeather=weather.some(x=>valid(x.temperature,-50,60)&&valid(x.rh,0,100));
 if(!p.calculationRegion&&!validWeather)add('能源總覽 → 潔淨室條件','地區','尚未選擇潔淨室所在地區。','請至能源總覽選擇所在地區與外氣資料年份，系統會自動載入外氣資料。','all','[data-cleanroom="region"]');
 else if(!validWeather){const status=typeof MAURegionWeather!=='undefined'?MAURegionWeather.status():null;add('能源總覽 → 潔淨室條件','所在地區／外氣資料年份的逐時溫濕度',status?.region===p.calculationRegion?status.message:'所選地區與年度尚無有效外氣乾球溫度及相對濕度資料。',status?.loading?'請等待資料載入完成。':'請重新選擇地區或資料年度；若載入失敗，依該區顯示的來源服務錯誤處理。','all','[data-cleanroom="weatherYear"]');}
 const items=p.components||[],result=F.calculate(p),conditionsReady=validWeather&&roomT&&roomRH&&valid(p.air,.001,3e12);
 const needsPower=x=>!conditionsReady||result.rows.find(r=>r.id===x.id)?.power===null||result.rows.find(r=>r.id===x.id)?.thermal>0;
 if(!items.length)add('MAU 計算 → 選擇元件與排序','元件','尚未配置處理元件。','請新增要計算的元件。','mau-calculation','[data-stage-new-type]');
 const stageSelector=(id,key)=>`[data-fes-stage="${id}"][data-fes-key="${key}"]`,itemSelector=(id,key)=>`[data-mau-stage="${id}"][data-stage-field="${key}"]`;
 for(const [i,x]of items.entries()){
  const s=p.fes.stages[x.id]||{},name=String(i+1).padStart(2,'0')+' '+(names[x.type]||x.type),where='MAU → 元件耗能 → '+name,dest='mau-coils';
  const c=(key,label,min,max,value=s[key])=>check(value,min,max,where,label,dest,stageSelector(x.id,key));
  if(['preheat','precool','cooling','reheat'].includes(x.type)){
   if(roomT&&roomRH||!['preheat','cooling'].includes(x.type))check(x.setpoint,x.control==='enthalpy'?-1000:-50,x.control==='enthalpy'?1000:100,'MAU 計算 → '+name,'出口設定值','mau-calculation',itemSelector(x.id,'setpoint'),['preheat','cooling'].includes(x.type)?'此值由能源總覽室內溫濕度自動推導。':'');
   if(['preheat','reheat'].includes(x.type)){
    if(!['electric','external'].includes(s.heatSource))add(where,'熱源方式','尚未選擇有效熱源。','請選擇電熱／電力熱泵或外部蒸汽／熱水。',dest,stageSelector(x.id,'heatSource'));
    else if(s.heatSource==='electric'&&needsPower(x))c('heatCOP','熱源 COP／電熱效率（比值）',.01,30);
   }else{
    c('outletRH','冷卻出口相對濕度（% RH）',.1,100);
    const side=x.type==='precool'?'high':'low',label=side==='high'?'高溫冰機':'低溫冰機';if(needsPower(x))check(p.chillers?.[side]?.cop,.01,30,'MAU → 元件耗能 → '+label,'COP（kWth/kWe）','mau-coils',`[data-mau-chiller="${side}"][data-chiller-field="cop"]`);
   }
   if(s.auxPower!=null)c('auxPower','盤管分攤輔助電力（選填，kWe）',0,100000);
  }else if(x.type==='fan'){
   if(s.fanMode==='curve'){
    if(!(p.fanCatalog||[]).some(m=>m.id===s.model))add(where,'型號曲線','尚未匯入或選擇有效型號曲線。','請選擇已匯入的型號曲線，或改用風扇壓力、總流量與總效率計算。',dest,stageSelector(x.id,'model'));
    c('rpm','操作轉速 RPM',.001,100000);c('pressure','風扇壓力（Pa）',0,100000);if(!Number.isInteger(s.count)||s.count<1||s.count>10000)add(where,'並聯台數','須為 1–10000 的整數。','請補填有效並聯台數。',dest,stageSelector(x.id,'count'));
    if((p.fanCatalog||[]).some(m=>m.id===s.model)&&valid(s.rpm,.001,100000)&&valid(s.pressure,0,100000)){const r=Fan.result(p,x.id);if(r.error)add(where,'操作轉速／風扇壓力',r.error,'請將轉速及壓力調整至所選原廠曲線範圍。',dest,stageSelector(x.id,'pressure'));}
   }else{c('pressure','風扇壓力（Pa，全壓）',0,100000,s.pressure??x.pressureDrop);c('totalEfficiency','風機與馬達總效率（%）',.01,100,s.totalEfficiency??x.fanEfficiency);}
  }else if(x.type==='humidifier'){
   if(conditionsReady&&result.rows.find(r=>r.id===x.id)?.power!==null&&result.rows.find(r=>r.id===x.id)?.water===0)continue;
   if(x.humidityMethod==='water'){
    c('targetRH','水洗出口相對濕度（% RH）',.1,100);
    if(s.waterPowerMode==='pump'){c('pumpFlow','水洗泵循環水流量（L/min）',0,1e8);c('pumpHead','水洗泵揚程（m）',0,100000);c('pumpEfficiency','泵浦與馬達總效率（%）',.1,100);if(s.pumpAuxPower!=null)c('pumpAuxPower','其他輔助電力（選填，kWe）',0,100000);}
    else c('auxPower','泵浦／輔助輸入電力（kWe）',0,100000);
   }else if(x.humidityMethod==='steam'){
    if(!['electric','external'].includes(s.steamSource))add(where,'蒸汽來源','尚未選擇有效蒸汽來源。','請選擇電蒸汽發生器或外部蒸汽。',dest,stageSelector(x.id,'steamSource'));
    c('auxPower','泵浦／輔助輸入電力（kWe）',0,100000);
    const rowThermalDemand=validWeather&&roomT&&roomRH&&weather.some(o=>{try{const a=F.air(o.temperature,o.rh),b=F.air(p.fes.roomT,p.fes.roomRH);return a&&b&&a.w<b.w;}catch{return false;}});
    if(rowThermalDemand){c('feedWaterT','蒸汽發生器給水溫度（°C）',0,100);if(s.steamSource==='electric')c('steamEfficiency','電蒸汽發生效率（%）',.1,100);}
   }else add(where,'加濕方式','所選方式尚無可計算模型。','請選擇水洗或蒸汽。',dest,itemSelector(x.id,'humidityMethod'));
  }
 }
 if(items.some(x=>x.type==='cooling')&&!items.some(x=>x.type==='precool'))add('MAU 計算 → 選擇元件與排序','預冷盤管（E 點）','冷卻盤管負載分配需要預冷 E 點，目前未配置。','請新增預冷盤管，並設定出口控制值與出口相對濕度。','mau-calculation','[data-stage-new-type]');
 // Keep runtime errors with exact component identity; suppress generic missing-power messages already covered by field checks.
 for(const error of result.errors||[]){
  if(error.includes('請完成預冷 E 點')||error.includes('E 點焓值')){if(!issues.some(i=>i.where.includes('預冷')||i.field.includes('預冷'))){const x=items.find(x=>x.type==='precool');add('MAU → 元件耗能 → 預冷盤管（E 點）','出口設定值／冷卻出口相對濕度',error,'請調整預冷盤管出口設定值或出口相對濕度，使 E 點焓值不低於室內條件推導的 B 點焓值。','mau-calculation',x?itemSelector(x.id,'setpoint'):'[data-stage-new-type]');}continue;}
  const x=items.find(x=>error.startsWith(x.id+'：'));if(x&&!error.includes('請完成冷／熱源電力換算')){const where='MAU → '+'元件耗能'+' → '+String(items.indexOf(x)+1).padStart(2,'0')+' '+(names[x.type]||x.type);if(!issues.some(i=>i.where===where))add(where,'出口控制／出口設定值',error.slice(x.id.length+1),'請核對此元件的出口控制、設定值及上游元件出口條件。','mau-calculation',itemSelector(x.id,'setpoint'));}
 }
 if(!issues.length){for(const error of result.errors||[])add('MAU → 元件耗能','逐段工況檢核',error,'請檢查元件順序及各元件出口設定是否在有效濕空氣範圍內。','mau-coils','[data-coil-panel]');}
 return issues;
}
return {collect};})();
if(typeof module!=='undefined')module.exports=MAUValidation;
