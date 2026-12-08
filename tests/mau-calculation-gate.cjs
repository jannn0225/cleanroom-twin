const assert=require('node:assert/strict'),M=require('../dist/mau.js');
const p=M.defaults(),s={mauPlan:p,cleanroomDimensions:{length:20,width:20,height:3},hours:8760,tariff:4,carbon:.466};
Object.assign(p.fes,{roomT:22,roomRH:55});Object.assign(p,{outdoorTemperature:5,outdoorRH:30});
assert(M.results(p,s).energy>0);assert(!M.results(p,s).awaitingCalculation);
assert(M.confirmCalculation(s));assert(M.results(p,s).energy>0);assert(M.results(p,s).partial);
const old=M.results(p,s).energy;p.outdoorTemperature=10;assert(M.results(p,s).energy>0);assert.notEqual(M.results(p,s).energy,old);
s.tariff=5;assert.equal(M.results(p,s).cost,M.results(p,s).energy*5);
p.outdoorTemperature=null;assert.equal(M.confirmCalculation(s),false);assert.equal(M.results(p,s).energy,null);
console.log('Automatic MAU calculation without page visits: input refresh, partial results, missing weather and tariff updates passed.');
