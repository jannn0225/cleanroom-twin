import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';
const source=await readFile('dist/server/index.js','utf8'),worker=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default,ctx={waitUntil:()=>{}};
for(const p of ['/','/app.js','/mau-climate.js','/ffu.js','/exhaust.js','/style.css']){const r=await worker.fetch(new Request('https://test.invalid'+p),{},ctx);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),await readFile('dist'+(p==='/'?'/index.html':p)));}
assert.equal((await worker.fetch(new Request('https://test.invalid/api/weather/history?station=invalid'),{},ctx)).status,400);
assert.equal((await worker.fetch(new Request('https://test.invalid/api/weather/history?station=467490&year=3000&month=1'),{},ctx)).status,400);
console.log('Worker asset fidelity and API validation passed.');
