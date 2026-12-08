const assert=require('node:assert/strict'),M=require('../dist/mau.js'),F=require('../dist/mau-fes.js'),Report=require('../dist/mau-coil-report.js');
const p=M.defaults(),room={length:100,width:100,height:3},state={mauPlan:p,cleanroomDimensions:room,hours:8760,tariff:4,carbon:.466};
p.fes.roomT=22;p.fes.roomRH=55;p.outdoorTemperature=35;p.outdoorRH=70;
p.fes.source='single'; // Previously the overview used this warm point and showed zero preheat.
p.fes.weather=Array.from({length:8760},(_,i)=>({timestamp:new Date(Date.UTC(2024,11,31,16)+i*3600000).toISOString(),temperature:i<4000?5:30,rh:50}));
const effective=M.effectivePlan(p,room),r=M.results(p,state),pre=r.rows.find(x=>x.type==='preheat');
assert.equal(effective.fes.source,'history');assert.equal(r.sampleCount,8760);assert.ok(pre.power>0);
const plot=Report.report(F.calculate(effective).rows.find(x=>x.id===pre.id),effective);
assert.ok(plot.electric>0);assert.ok(Math.abs(pre.power*state.hours-plot.electric)<1e-6);
// Recalculation after changing electric efficiency must update both views identically.
p.fes.stages[pre.id].heatCOP=.8;const updated=M.results(p,state).rows.find(x=>x.id===pre.id);
assert.ok(Math.abs(updated.power-pre.power/.8)<1e-8);
// Unconfigured fan does not erase independently available preheat energy.
assert.equal(r.ready,false);assert.ok(pre.series.some(x=>x.power>0));
console.log('Overview and coil report share loaded hourly weather and electric efficiency.');
