const assert=require('node:assert/strict'),R=require('../dist/mau-coil-report.js');
const p={fes:{source:'history'}};
const series=Array.from({length:8760},(_,i)=>({timestamp:new Date(Date.UTC(2024,11,31,16)+(i+1)*3600000).toISOString(),value:10,power:2,deltaH:3}));
const r=R.report({series},p);assert.equal(r.heat,87600);assert.equal(r.electric,17520);assert.equal(r.complete,true);
const partial=R.report({series:series.slice(0,100)},p);assert.equal(partial.heat,1000);assert.equal(partial.electric,null);assert.equal(partial.complete,false);
assert.equal(R.report({series:[...series,series[0]]},p).heat,87600);
assert.equal(R.report({series:series.map(x=>({...x,power:null}))},p).electric,null);
const fixed=R.report({series:[],fixedLoad:10,power:2,deltaH:3,massFlow:4,inlet:{h:20},outlet:{h:23}},p);assert.equal(fixed.heat,87600);assert.equal(fixed.data.length,8760);assert.equal(fixed.electric,17520);
assert.equal(R.report({series}, {fes:{source:'single'}}).heat,null);
console.log('Coil reports: annual sums, partial periods, duplicate hours, missing COP, fixed reheat and nonhistorical data passed.');

const samples=[{power:0},{power:null},{power:undefined},{power:NaN},{power:-1},{power:.00001},{power:20}];
assert.equal(R.filterData(samples,'all').length,7);
assert.deepEqual(R.filterData(samples,'powered'),[samples[5],samples[6]]);
assert.equal(R.filterData([],'powered').length,0);
console.log('Time filters retain all rows or only positive unrounded consumption, excluding zero and missing values.');
