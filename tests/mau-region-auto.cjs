const assert=require('node:assert/strict');
const R=require('../dist/mau-region-weather.js');
const year=new Date().getFullYear()-1;
const state={mauPlan:{calculationRegion:'tw-hsinchu',fes:{weather:[{temperature:99}],weatherLabel:'舊資料'},baseline:{matched:true}}};
const gs=()=>state;let updates=0;const changed=()=>updates++;
(async()=>{
 let calls=[];global.fetch=async url=>{calls.push(url);const m=new URL(url,'http://test').searchParams.get('month');return{ok:true,json:async()=>({rows:[{timestamp:`${year}-${String(m).padStart(2,'0')}-01T00:00:00+08:00`,temperature:20,rh:50}]})}};
 await R.load('tw-hsinchu','467571','新竹',gs,changed);assert.equal(calls.length,12);assert.equal(state.mauPlan.fes.weather.length,12);assert.equal(state.mauPlan.fes.source,'history');assert.match(state.mauPlan.fes.weatherLabel,/新竹/);assert.equal(R.status().loading,false);assert.match(R.status().message,/不足完整年度/);
 let release;state.mauPlan.calculationRegion='jp-fukuoka';global.fetch=async()=>new Promise(resolve=>release=()=>resolve({ok:true,json:async()=>({rows:[{timestamp:`${year}-01-01T00:00:00+09:00`,temperature:1,rh:50}],source:'ERA5'})}));
 const old=R.load('jp-fukuoka',null,'福岡',gs,changed);assert.equal(state.mauPlan.fes.weather.length,0);
 state.mauPlan.calculationRegion='jp-hiroshima';global.fetch=async()=>({ok:true,json:async()=>({rows:[{timestamp:`${year}-01-01T00:00:00+09:00`,temperature:2,rh:60}],source:'ERA5'})});await R.load('jp-hiroshima',null,'廣島',gs,changed);release();await old;assert.match(state.mauPlan.fes.weatherLabel,/廣島/);assert.equal(state.mauPlan.fes.weather[0].temperature,2);
 state.mauPlan.calculationRegion='jp-fukuoka';global.fetch=async()=>({ok:false,json:async()=>({error:'服務拒絕'})});await R.load('jp-fukuoka',null,'福岡',gs,changed);assert.equal(state.mauPlan.fes.weather.length,0);assert.equal(R.status().error,true);assert.match(R.status().message,/服務拒絕/);
 // A year change on the same region must discard the earlier response and use a separate cache entry.
 let releaseYear;state.mauPlan.calculationRegion='jp-fukuoka';state.mauPlan.calculationYear=year-1;
 global.fetch=async()=>new Promise(resolve=>releaseYear=()=>resolve({ok:true,json:async()=>({rows:[{timestamp:`${year-1}-01-01T00:00:00+09:00`,temperature:3,rh:50}],source:'ERA5'})}));
 const older=R.load('jp-fukuoka',null,'福岡',gs,changed);
 state.mauPlan.calculationYear=year-2;let yearRequests=[];
 global.fetch=async url=>{yearRequests.push(url);return{ok:true,json:async()=>({rows:[{timestamp:`${year-2}-01-01T00:00:00+09:00`,temperature:4,rh:50}],source:'ERA5'})}};
 await R.load('jp-fukuoka',null,'福岡',gs,changed);releaseYear();await older;
 assert(yearRequests[0].includes(`year=${year-2}`));assert.equal(R.status().year,year-2);assert.equal(state.mauPlan.fes.weather[0].temperature,4);assert.match(state.mauPlan.fes.weatherLabel,new RegExp(String(year-2)));
 global.fetch=async()=>{throw Error('cached year should not request again')};await R.load('jp-fukuoka',null,'福岡',gs,changed);assert.equal(R.status().error,false);
 const M=require('../dist/mau.js'),plan=M.defaults();plan.calculationYear=year-3;assert.equal(M.sanitize(JSON.parse(JSON.stringify(plan))).calculationYear,year-3);delete plan.calculationYear;plan.fes.weatherLabel=`台中 · ${year-2} · CODiS`;assert.equal(M.sanitize(plan).calculationYear,year-2);
 const {japanHistory}=await import('../worker/weather.mjs');let requested;global.fetch=async url=>{requested=new URL(url);return{ok:true,json:async()=>({hourly:{time:[`${year}-01-01T00:00`],temperature_2m:[0],relative_humidity_2m:[null]}})}};
 const r=await japanHistory(new URL(`http://test?region=jp-fukuoka&year=${year}`)),data=await r.json();assert.equal(requested.searchParams.get('timezone'),'Asia/Tokyo');assert.equal(requested.searchParams.get('models'),'era5');assert.equal(data.rows[0].timestamp,`${year}-01-01T00:00+09:00`);assert.equal(data.rows[0].rh,null);assert.equal(data.rows[0].temperature,0);assert.equal((await japanHistory(new URL('http://test?region=unknown&year=2025'))).status,400);
 console.log('Passed auto-load/apply, Taiwan months, incomplete-data status, stale response protection, failure clearing, Japanese timezone and fixed endpoint validation.');
})().catch(e=>{console.error(e);process.exit(1)});
