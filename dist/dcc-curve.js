'use strict';
const DCCCurve=(()=>{
const finite=v=>typeof v==='number'&&Number.isFinite(v),pos=v=>finite(v)&&v>0;
const fmt=(v,d=2)=>finite(v)?v.toLocaleString('zh-TW',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const X0=84,X1=736,Y0=36,Y1=292,W=820,H=356;
// Counterflow approximation; UA is calibrated at the rated point and held constant.
function conductance(ua,ca,cw){if(!pos(ua)||!pos(ca)||!pos(cw))return 0;const lo=Math.min(ca,cw),hi=Math.max(ca,cw),cr=lo/hi,ntu=ua/lo;const e=Math.abs(1-cr)<1e-8?ntu/(1+ntu):-Math.expm1(-ntu*(1-cr))/(1-cr*Math.exp(-ntu*(1-cr)));return clamp(e,0,1)*lo;}
function baseModel(p){
 const reference={water:p.supply,air:p.airInDB,capacity:p.coilKW,airflow:p.air,waterflow:p.coilFlow};
 let error='';
 if(!pos(reference.capacity)||!finite(reference.water)||!finite(reference.air)||reference.water<0||reference.water>50||reference.air<=reference.water)error='請在第 02 節填入有效單台冷卻能力，且盤管進風乾球溫度須高於參考進水溫度。';
 else if(!pos(reference.airflow)||!pos(reference.waterflow))error='請在第 02 節填入有效的單台風量與盤管額定水量。';
 const cAir=pos(reference.airflow)?reference.airflow/3600*1.2*1.006:null,cWater=pos(reference.waterflow)?reference.waterflow*4.186:null,referenceGain=!error?reference.capacity/(reference.air-reference.water):null;
 if(!error&&referenceGain>=Math.min(cAir,cWater)*(1-1e-9))error='參考冷卻能力達到或超出風量／水量的理論傳熱上限，無法校準有限 UA；請核對第 02 節能力與流量。';
 let ua=null;if(!error){let lo=0,hi=Math.max(cAir,cWater);for(let i=0;i<60&&conductance(hi,cAir,cWater)<referenceGain;i++)hi*=2;for(let i=0;i<90;i++){const mid=(lo+hi)/2;if(conductance(mid,cAir,cWater)<referenceGain)lo=mid;else hi=mid;}ua=(lo+hi)/2;}
 const min=finite(reference.water)?Math.max(0,Math.floor(reference.water-6)):8,max=finite(reference.air)&&finite(reference.water)?Math.min(50,Math.max(min+1,Math.ceil(Math.max(reference.air+1,reference.water+6)))):25;
 const trial=finite(p.curveTemperature)?clamp(p.curveTemperature,min,max):finite(reference.water)?clamp(reference.water,min,max):14;
 const flowMin=0,flowMax=pos(reference.waterflow)?reference.waterflow*2:2,trialFlow=finite(p.curveFlow)?clamp(p.curveFlow,flowMin,flowMax):pos(reference.waterflow)?reference.waterflow:0;
 const gainAt=flow=>error?null:flow===reference.waterflow?referenceGain:conductance(ua,cAir,flow*4.186),gain=gainAt(trialFlow);
 let roomDewpoint=null;if(finite(p.temperature)&&finite(p.rh)&&p.rh>0&&p.rh<=100){const g=Math.log(p.rh/100)+17.62*p.temperature/(243.12+p.temperature);roomDewpoint=243.12*g/(17.62-g);}
 const capacityAt=(t,flow=trialFlow)=>!error&&finite(t)?Math.max(0,gainAt(flow)*(reference.air-t)):null;
 const capacity=capacityAt(trial),percent=capacity!==null?(capacity/reference.capacity-1)*100:null,returnWater=capacity!==null&&trialFlow>0?trial+capacity/(trialFlow*4.186):null;
 let warning=roomDewpoint!==null&&trial<=roomDewpoint?'供水溫度不高於室內露點，請核對實際盤管進風露點；若結露，乾盤管估算不適用。':roomDewpoint===null?'室內溫濕度尚未設定，露點檢核待補；本曲線全段假設盤管保持乾式運轉。':'本點採乾盤管假設；仍須依實際盤管進風露點與表面溫度核對。';
 if(trialFlow===0)warning='單台供水流量為 0，冷卻能力為 0；無流動時不估算出水溫度。';
 else if(pos(reference.waterflow)&&trialFlow!==reference.waterflow)warning+=' 水量已偏離額定點，固定 UA 估算尚未經廠商變水量性能校準。';
 const points=!error?Array.from({length:101},(_,i)=>{const temperature=min+(max-min)*i/100;return {temperature,capacity:capacityAt(temperature)};}):[];
 const refPoints=!error?points.map(p=>({temperature:p.temperature,capacity:capacityAt(p.temperature,reference.waterflow)})):[];
 const ymax=!error?Math.max(1,Math.ceil(Math.max(reference.capacity,capacityAt(min,flowMax))*1.12/5)*5):1;
 return {reference,error,ready:!error,gain,ua,cAir,cWater,referenceGain,min,max,trial,flowMin,flowMax,trialFlow,returnWater,capacity,percent,roomDewpoint,warning,points,refPoints,ymax};
}
const deltas=Array.from({length:11},(_,i)=>i),referenceDeltas=[5,6,8];
function model(p,room){
 const base=baseModel({...p,curveTemperature:null,curveFlow:null}),selected=deltas.includes(p.curveDelta)?p.curveDelta:5;
 const qty=typeof DCC!=='undefined'?DCC.calculate(p,room).qty:null;
 let pumpError='';
 if(!pos(qty))pumpError='請完成 01 冷負荷輸入，以取得 02 的盤管配置台數，才能估算系統泵浦功率。';
 else if(!pos(p.head)||!pos(p.pumpEff)||p.pumpEff>100||!pos(p.motorEff)||p.motorEff>100)pumpError='請在 02 補上有效揚程、泵浦效率與馬達效率（效率須大於 0 且不超過 100%）。';
 function point(dt){
  if(dt===0)return {dt,error:'進出水溫差為 0 °C 時，本模型無法以有限水量反算正冷卻負荷；請選擇大於 0 的溫差。',capacity:null,flow:null,pump:null};
  if(!base.ready)return {dt,error:base.error,capacity:null,flow:null,pump:null};
  const gap=base.reference.air-base.reference.water,maxFlow=base.flowMax;
  const q=f=>conductance(base.ua,base.cAir,4.186*f)*gap;
  const delta=f=>q(f)/(4.186*f);
  if(dt>=gap||delta(maxFlow)>dt)return {dt,error:`固定進風與進水條件下，${dt} °C 溫差超出額定水量 0–200% 的可解範圍；請核對 02 進風乾球、進水溫度及額定性能。`,capacity:null,flow:null,pump:null};
  let lo=1e-10,hi=maxFlow;for(let i=0;i<90;i++){const m=(lo+hi)/2;if(delta(m)>dt)lo=m;else hi=m;}
  const flow=(lo+hi)/2,capacity=q(flow),totalFlow=pos(qty)?flow*qty:null,pump=!pumpError?9.81*(totalFlow/1000)*p.head/(p.pumpEff/100)/(p.motorEff/100):null;
  return {dt,flow,capacity,totalFlow,pump,returnWater:base.reference.water+dt,error:''};
 }
 const points=deltas.map(point),current=points.find(x=>x.dt===selected),error=base.error||current.error;
 return {...base,points,selected,current,qty,pumpError,error,ready:!error,capacity:current.capacity,trialFlow:current.flow,returnWater:current.returnWater??null};
}
function plot(r){
 if(!r.points.some(p=>pos(p.capacity)))return `<div class="dcc-curve-empty" role="status" style="color:#b42318">${r.error}</div>`;
 const valid=r.points.filter(p=>pos(p.capacity)).sort((a,b)=>a.dt-b.dt),qmax=Math.max(...valid.map(p=>p.capacity))*1.15,pmax=Math.max(1,...valid.map(p=>p.pump||0))*1.15;
 const x=d=>X0+d/10*(X1-X0),y=q=>Y1-q/qmax*(Y1-Y0),py=v=>Y1-v/pmax*(Y1-Y0);
 const path=(key,scale)=>valid.filter(p=>finite(p[key])).map((p,i)=>`${i?'L':'M'}${x(p.dt)},${scale(p[key])}`).join(' ');
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="盤管冷卻能力、進出水溫差與泵浦耗電功率"><title>固定進風乾球、風量、進水溫度；比較 0–10 °C 溫差的盤管能力與系統泵浦估算功率</title><rect x="${X0}" y="${Y0}" width="${X1-X0}" height="${Y1-Y0}" fill="#f8faf9"/>${Array.from({length:6},(_,i)=>{const yy=y(qmax*i/5);return `<line x1="${X0}" x2="${X1}" y1="${yy}" y2="${yy}" stroke="#dfe8e3"/><text x="${X0-12}" y="${yy+4}" text-anchor="end" font-size="12" fill="#227c68">${fmt(qmax*i/5,1)}</text><text x="${X1+10}" y="${yy+4}" font-size="12" fill="#487ca1">${fmt(pmax*i/5,2)}</text>`;}).join('')}${deltas.map(dt=>`<line x1="${x(dt)}" x2="${x(dt)}" y1="${Y0}" y2="${Y1}" stroke="#eaf0ec"/><text x="${x(dt)}" y="${Y1+24}" text-anchor="middle" font-size="15" font-weight="600">${dt}</text>`).join('')}<path d="${path('capacity',y)}" fill="none" stroke="#227c68" stroke-width="3"/><path d="${path('pump',py)}" fill="none" stroke="#487ca1" stroke-width="3" stroke-dasharray="7 4"/>${valid.map(p=>`<circle cx="${x(p.dt)}" cy="${y(p.capacity)}" r="${p.dt===r.selected?8:5}" fill="#227c68" stroke="white" stroke-width="2"/><text x="${x(p.dt)}" y="${y(p.capacity)-15}" text-anchor="middle" font-size="13" fill="#227c68">${p.dt===r.selected||referenceDeltas.includes(p.dt)?p.dt+' °C':''}</text>${finite(p.pump)?`<circle cx="${x(p.dt)}" cy="${py(p.pump)}" r="${p.dt===r.selected?7:4}" fill="#487ca1"/>`:''}`).join('')}<text x="410" y="348" text-anchor="middle" font-size="13">進出水溫差（°C）</text><text x="20" y="164" transform="rotate(-90 20 164)" text-anchor="middle" fill="#227c68" font-size="13">盤管冷卻能力（kWth / 台）</text><text x="805" y="164" transform="rotate(90 805 164)" text-anchor="middle" fill="#487ca1" font-size="13">系統泵浦耗電功率（kWe）</text></svg>`;
}
const metric=(label,value,unit,d=2)=>`<div><span>${label}</span><strong>${EnergyNumbers.format(value,unit,d)} <small>${unit}</small></strong></div>`;
function render(state){const p=state.dccPlan,r=model(p,state.cleanroomDimensions),c=r.current;
 return `<article class="panel dcc-capacity-curve" id="dcc-capacity-curve"><div class="panelhead"><div class="stephead"><span>06</span><h2>盤管冷卻能力曲線</h2></div><span class="pill">溫差 × 泵浦功率・估算</span></div><p class="detailtext">X 軸為進出水溫差；左側主 Y 軸為單台盤管冷卻能力，右側副 Y 軸為系統運轉泵合計耗電功率。固定第 02 節進風乾球、單台風量與進水溫度，提供 0–10 °C 整數溫差試算。</p><div class="dcc-curve-reference" aria-label="計算依據，連動 01 與 02"><span>額定單台能力（02） <b>${EnergyNumbers.format(p.coilKW,'kWth')} kWth</b></span><span>進風乾球（02） <b>${fmt(p.airInDB,2)} °C</b></span><span>單台風量（02） <b>${fmt(p.air,2)} CMH / 台</b></span><span>盤管進水溫度（02） <b>${fmt(p.supply,2)} °C</b></span><span>配置盤管數（01＋02） <b>${fmt(r.qty,0)} 台</b></span><span>泵浦揚程（02） <b>${fmt(p.head)} m</b></span></div><p class="fine">上列數值唯讀連動 02 盤管與泵浦參數；配置台數依 01 需求冷量 ÷ 02 單台能力向上取整。修改來源參數後，摘要與曲線同步重新計算。</p><div class="inputs"><label>進出水溫差<select data-dcc-curve-delta aria-label="進出水溫差">${deltas.map(v=>`<option value="${v}" ${r.selected===v?'selected':''}>${v} °C${referenceDeltas.includes(v)?' *':''}</option>`).join('')}</select></label></div><div data-dcc-curve-plot class="dcc-curve-plot">${plot(r)}</div><div class="dcc-curve-legend"><span><i class="temperature-line"></i>單台盤管冷卻能力（主 Y 軸）</span><span><i class="flow-line"></i>系統泵浦耗電功率（副 Y 軸）</span></div><p class="fine">X 軸顯示 0–10 °C；* 標記原有 5、6、8 °C 參考選項。線段連接可解的試算點，加大圓點為目前選擇；0 °C 或超出模型範圍的選項會顯示紅色原因提示。泵浦功率按反算單台水量 × 02 配置台數估算，並非單台盤管功率，也不是 03 的現有運轉結果。</p><div class="dcc-curve-metrics">${metric('選定進出水溫差',r.selected,'°C',0)}${metric('估算單台冷卻能力',c.capacity,'kWth / 台')}${metric('反算單台供水流量',c.flow,'L/s / 台',3)}${metric('估算盤管出水溫度',c.returnWater??null,'°C')}${metric('試算系統總水量',c.totalFlow??null,'L/s',3)}${metric('系統泵浦耗電功率',c.pump,'kWe')}</div>${[r.error,r.pumpError].filter(Boolean).map(t=>`<p role="alert" style="color:#b42318;font-weight:600">${t}</p>`).join('')}<p class="fine">${r.warning}</p><details class="dcc-curve-method"><summary>估算依據與適用條件</summary><p>沿用乾盤管逆流 ε–NTU 模型，以 02 額定冷卻能力、進風乾球、風量、進水溫度與額定水量校準固定 UA，再反算符合選定溫差的單台水量。水量搜尋範圍為額定水量的 0–200%，不代表廠商允許範圍。</p><div class="formula">Q = ε × Cmin ×（進風乾球 − 進水溫度）<br>ΔT = Q ÷（4.186 × 單台水量）<br>系統總水量 = 單台水量 × 固定配置盤管台數<br>泵浦電功率 = 9.81 × 總水量（m³/s）× 揚程 ÷ 泵效率 ÷ 馬達效率</div><p>泵浦模型固定 02 揚程與效率，未套用變頻立方律或實際泵浦曲線；同時運轉泵平均分流，備用泵不計耗電。曲線不含冷源功率；未重新選馬達或確認水力平衡。固定 UA 為簡化估算，須由廠商性能資料核對。供水低於實際進風露點時不適用乾盤管模型。</p><p>06 為獨立情境，不回寫 01–04、水溫或能源總覽。需修改固定條件時請至 02 調整。</p></details></article>`;
}
function bind(getState,persist){document.querySelector('#detail').addEventListener('change',e=>{if(!e.target.matches('[data-dcc-curve-delta]'))return;const v=Number(e.target.value);if(!deltas.includes(v))return;const state=getState();state.dccPlan.curveDelta=v;persist();document.getElementById('dcc-capacity-curve').outerHTML=render(state);});}
function exportRows(state){const r=model(state.dccPlan,state.cleanroomDimensions);return [[''],['DCC 06 溫差與泵浦功率試算'],['選定進出水溫差 °C',r.selected],['固定進風乾球 °C',r.reference.air??''],['固定單台風量 CMH',r.reference.airflow??''],['固定進水溫度 °C',r.reference.water??''],['固定配置台數',r.qty??''],['固定揚程 m',state.dccPlan.head??''],['泵浦效率 %',state.dccPlan.pumpEff??''],['馬達效率 %',state.dccPlan.motorEff??''],['試算溫差 °C','單台冷卻能力 kWth','單台水量 L/s','系統總水量 L/s','系統泵浦功率 kWe','狀態'],...r.points.map(p=>[p.dt,p.capacity??'',p.flow??'',p.totalFlow??'',p.pump??'',p.error||r.pumpError||'固定 UA、揚程與效率估算'])];}
return {model,baseModel,conductance,plot,render,bind,exportRows};
})();
if(typeof module!=='undefined')module.exports=DCCCurve;
