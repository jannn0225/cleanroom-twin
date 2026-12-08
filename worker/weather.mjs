const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
export function clean(v,min,max){if(v===null||v===undefined||v==='')return null;const n=Number(v);return Number.isFinite(n)&&n>=min&&n<=max?n:null;}
export function normalizeHistory(data){return (data?.data||[]).flatMap(s=>(s.dts||[]).map(r=>({timestamp:r.DataTime? r.DataTime+'+08:00':null,temperature:clean(r.AirTemperature?.Instantaneous,-50,60),rh:clean(r.RelativeHumidity?.Instantaneous,0,100),pressure:clean(r.StationPressure?.Instantaneous,500,1100),dewpoint:clean(r.DewPointTemperature?.Instantaneous,-100,60)}))).filter(r=>r.timestamp&&Number.isFinite(Date.parse(r.timestamp)));}
export function normalizeLive(data,id){const station=data?.records?.Station?.find(s=>s.StationId===id||s.StationID===id);if(!station)throw Error('所選測站沒有目前觀測資料。');const e=station.WeatherElement||{},timestamp=station.ObsTime?.DateTime;if(!timestamp||!Number.isFinite(Date.parse(timestamp)))throw Error('觀測時間無效。');return {timestamp,temperature:clean(e.AirTemperature,-50,60),rh:clean(e.RelativeHumidity,0,100),pressure:clean(e.AirPressure,500,1100)};}
export async function weather(request,ctx,stations){const u=new URL(request.url);if(u.pathname==='/api/weather/japan')return japanHistory(u);const id=u.searchParams.get('station'),station=stations.find(s=>s.id===id);if(!station)return json({error:'請選擇有效氣象站。'},400);
try{if(u.pathname==='/api/weather/history'){
 const year=Number(u.searchParams.get('year')),month=Number(u.searchParams.get('month')),now=new Date();if(!Number.isInteger(year)||year<1896||year>now.getUTCFullYear()||!Number.isInteger(month)||month<1||month>12)return json({error:'年份或月份無效。'},400);

 const mm=String(month).padStart(2,'0'),last=new Date(Date.UTC(year,month,0)).getUTCDate(),body=new URLSearchParams({type:'report_date',stn_type:station.type,stn_ID:id,start:`${year}-${mm}-01T00:00:00`,end:`${year}-${mm}-${last}T23:59:59`});
 const res=await fetch('https://codis.cwa.gov.tw/api/station',{method:'POST',body,signal:AbortSignal.timeout(55000)});if(!res.ok)throw Error(`CODiS 回應 HTTP ${res.status}，未能取得觀測資料。`);let data;try{data=await res.json();}catch{throw Error('CODiS 回傳非 JSON 內容，可能是上游服務錯誤或存取限制。');}if(data.code!==200)throw Error(`CODiS 資料介面回應代碼 ${Number(data.code)||'未知'}，未能取得該月份資料。`);const rows=normalizeHistory(data),out=json({rows,source:'中央氣象署 CODiS · 逐時觀測',retrievedAt:new Date().toISOString()});out.headers.set('cache-control',`public,max-age=${year<now.getUTCFullYear()?86400:3600}`);return out;
 }
 if(u.pathname==='/api/weather/live'){
 const now=new Date(),today=new Date(now.getTime()+8*3600000).toISOString().slice(0,10),start=new Date(now.getTime()+8*3600000-3*86400000).toISOString().slice(0,10);
 const body=new URLSearchParams({type:'report_date',stn_type:station.type,stn_ID:id,start:start+'T00:00:00',end:today+'T23:59:59'});
 const r=await fetch('https://codis.cwa.gov.tw/api/station',{method:'POST',body,signal:AbortSignal.timeout(55000)});if(!r.ok)throw Error(`CODiS 回應 HTTP ${r.status}，請稍後重試。`);let data;try{data=await r.json();}catch{throw Error('CODiS 回傳非 JSON 內容，請稍後重試。');}if(data.code!==200)throw Error('CODiS 未提供近期資料。');const rows=normalizeHistory(data).filter(r=>Date.parse(r.timestamp)<=Date.now());if(!rows.length)throw Error('所選測站最近三日尚無已發布資料。');return json({rows,source:'中央氣象署 CODiS 公開觀測（非即時）',retrievedAt:now.toISOString()});
 }return json({error:'Not found'},404);
}catch(e){return json({error:e.name==='TimeoutError'?'氣象署回應逾時，請重試。':e.message?.includes('JSON')?'氣象署暫時回傳非資料內容，請稍後再試。':e.message||'資料讀取失敗。'},502);}}

export async function japanHistory(u){
 const locations={'jp-fukuoka':[33.59,130.40],'jp-hiroshima':[34.39,132.46]},point=locations[u.searchParams.get('region')],year=Number(u.searchParams.get('year'));
 if(!point||!Number.isInteger(year)||year<1940||year>=new Date().getUTCFullYear())return json({error:'日本地區或歷史年份無效。'},400);
 try{const url=new URL('https://archive-api.open-meteo.com/v1/archive');for(const [k,v]of Object.entries({latitude:point[0],longitude:point[1],start_date:`${year}-01-01`,end_date:`${year}-12-31`,hourly:'temperature_2m,relative_humidity_2m',timezone:'Asia/Tokyo',models:'era5'}))url.searchParams.set(k,v);
 const r=await fetch(url,{signal:AbortSignal.timeout(55000)});if(!r.ok)throw Error(`Open-Meteo 回應 HTTP ${r.status}`);const d=await r.json();if(d.error)throw Error(d.reason||'氣象資料服務錯誤');if(!Array.isArray(d.hourly?.time))throw Error('資料服務未提供逐時資料');
 const rows=d.hourly.time.map((t,i)=>({timestamp:t+'+09:00',temperature:clean(d.hourly.temperature_2m?.[i],-50,60),rh:clean(d.hourly.relative_humidity_2m?.[i],0,100)}));return json({rows,source:'Open-Meteo / ERA5 歷史氣象再分析（非測站實測）',timezone:'Asia/Tokyo'});
 }catch(e){return json({error:e.name==='TimeoutError'?'日本歷史氣象資料回應逾時':e.message||'日本氣象資料讀取失敗'},502);}
}
