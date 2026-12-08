const assert=require('node:assert/strict'),M=require('../dist/mau.js');
const p=M.defaults(),s={mauPlan:p,cleanroomDimensions:{length:20,width:20,height:3},hours:8760,tariff:4,carbon:.466};
Object.assign(p.fes,{roomT:22,roomRH:55});Object.assign(p,{outdoorTemperature:5,outdoorRH:30});
let r=M.results(p,s);assert.equal(r.ready,false);assert.equal(r.partial,true);assert.ok(r.energy>0);
assert.equal(r.power,r.rows.filter(x=>Number.isFinite(x.power)).reduce((n,x)=>n+x.power,0));assert.equal(r.cost,r.energy*4);assert.equal(r.emissions,r.energy*.466);assert.ok(M.summaryHTML(s).includes('未計入'));
assert.ok(r.missingComponents.includes('風扇'));assert.equal(M.compare(s).ready,false);
s.tariff=0;s.carbon=0;assert.equal(M.results(p,s).cost,0);assert.equal(M.results(p,s).emissions,0);
p.fes.roomT=null;p.fes.roomRH=null;r=M.results(p,s);assert.equal(r.energy,null);assert.equal(r.partial,false);
console.log('Partial MAU: known-only totals, missing components, cost/carbon, zero factors, empty state and no false baseline saving passed.');
