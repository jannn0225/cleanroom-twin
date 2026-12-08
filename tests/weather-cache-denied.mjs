import assert from 'node:assert/strict';
import {weather} from '../worker/weather.mjs';
const originalFetch=globalThis.fetch;let contacted=false;
Object.defineProperty(globalThis,'caches',{configurable:true,get(){throw Error('This Worker is not permitted to access the default cache.');}});
globalThis.fetch=async()=>{contacted=true;return Response.json({code:200,data:[{dts:[{DataTime:'2025-01-01T01:00:00',AirTemperature:{Instantaneous:25},RelativeHumidity:{Instantaneous:60}}]}]});};
const r=await weather(new Request('https://site.test/api/weather/history?station=467490&year=2025&month=1'),{},[{id:'467490',type:'cwb'}]);assert.equal(r.status,200);assert(contacted);assert.equal((await r.json()).rows.length,1);delete globalThis.caches;globalThis.fetch=originalFetch;console.log('History succeeds even when access to caches throws; upstream request reached.');
