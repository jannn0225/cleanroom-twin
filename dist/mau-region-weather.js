'use strict';
const MAURegionWeather=(()=>{
let generation=0,controller=null,status={region:'',loading:false,message:'',error:false};
const cache=new Map(),valid=v=>typeof v==='number'&&Number.isFinite(v);
function normalize(data){const map=new Map();for(const r of data||[]){if(!Number.isFinite(Date.parse(r.timestamp)))continue;map.set(new Date(r.timestamp).toISOString(),{timestamp:new Date(r.timestamp).toISOString(),temperature:valid(r.temperature)&&r.temperature>=-50&&r.temperature<=60?r.temperature:null,rh:valid(r.rh)&&r.rh>=0&&r.rh<=100?r.rh:null});}return [...map.values()].sort((a,b)=>a.timestamp.localeCompare(b.timestamp));}
async function load(region,station,label,getState,changed){
 const id=++generation;controller?.abort();controller=new AbortController();const signal=controller.signal,year=Number.isInteger(getState().mauPlan.calculationYear)?getState().mauPlan.calculationYear:new Date().getFullYear()-1,key=region+':'+year;
 status={region,year,loading:!!region,error:false,message:region?`正在自動載入 ${label}・${year} 年外氣資料…`:''};
 const p=getState().mauPlan;p.fes.source='history';p.fes.weather=[];p.fes.weatherLabel='';p.baseline.matched=false;changed();if(!region)return;
 const active=()=>id===generation&&getState().mauPlan.calculationRegion===region&&(getState().mauPlan.calculationYear??year)===year;
 async function request(url){const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(60000)])});const d=await r.json();if(!r.ok||d.error)throw Error(d.error||`HTTP ${r.status}`);return d;}
 try{
 let result=cache.get(key);
 if(!result){
  if(station){const batches=[],missing=[],reasons=[];let cursor=1,done=0;
   await Promise.all(Array.from({length:3},async()=>{while(cursor<=12){const month=cursor++;if(!active())return;try{const d=await request(`/api/weather/history?station=${station}&year=${year}&month=${month}`);if(!active())return;batches.push(...(d.rows||[]));if(!(d.rows||[]).length)missing.push(month);}catch(e){if(!active())return;missing.push(month);reasons.push(e.message);}done++;if(active()){status.message=`正在自動載入 ${label}・${year} 年：${done}/12 個月`;changed();}}}));
   result={rows:normalize(batches),source:'中央氣象署 CODiS 逐時觀測',missing:missing.sort((a,b)=>a-b),reason:reasons[0]||''};
  }else{const d=await request(`/api/weather/japan?region=${encodeURIComponent(region)}&year=${year}`);result={rows:normalize(d.rows),source:d.source,missing:[]};}
  if(!active())return;if(!result.rows.some(r=>valid(r.temperature)&&valid(r.rh)))throw Error(result.reason||'所選地區尚無有效溫濕度資料。');
  if(!result.missing.length)cache.set(key,result);
 }
 if(!active())return;
 const p=getState().mauPlan;p.fes.source='history';p.fes.weather=result.rows;p.fes.weatherLabel=`${label} · ${year} · ${result.source}`;p.baseline.matched=false;
 const validCount=result.rows.filter(r=>valid(r.temperature)&&valid(r.rh)).length,expected=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/3600000;
 status={region,year,loading:false,error:!!result.missing.length,message:`已自動套用 ${label}・${year} 年資料：${result.rows.length.toLocaleString()} 筆，${validCount.toLocaleString()} 筆有效溫濕度。來源：${result.source}。${result.missing.length?'缺少月份：'+result.missing.join('、')+'；'+(result.reason||'該月份未提供資料')+'。':''}${validCount<expected?'資料不足完整年度，缺值不補點，僅供已取得時段估算。':''}`};changed();
 }catch(e){if(!active())return;status={region,year,loading:false,error:true,message:`${label} 外氣資料自動載入失敗：${e.name==='TimeoutError'?'資料服務回應逾時':e.message}。請重新選擇地區或年度以重試；目前未套用其他地區資料。`};changed();}
}
return{load,status:()=>status,normalize};
})();
if(typeof module!=='undefined')module.exports=MAURegionWeather;
