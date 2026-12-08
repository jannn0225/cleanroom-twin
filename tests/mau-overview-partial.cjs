const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),M=require('../dist/mau.js'),V=require('../dist/mau-validation.js');
const c=vm.createContext({MAU:M,MAUValidation:V});vm.runInContext(fs.readFileSync('dist/calculation-feedback.js','utf8')+';this.feedback=CalculationFeedback;',c);
const p=M.defaults(),s={mauPlan:p,dccPlan:{temperature:22,rh:45},cleanroomDimensions:{length:60,width:40,height:4},exhaustPlan:{version:6,ach:3},hours:8760,tariff:3.5,carbon:.466};
p.fes.source='history';p.fes.weather=[{timestamp:'2025-07-01T00:00:00+08:00',temperature:35,rh:70},{timestamp:'2025-01-01T00:00:00+08:00',temperature:5,rh:30}];M.linkOverview(s);p.chillers.high.cop=5;p.chillers.low.cop=5;for(const x of p.components){const st=p.fes.stages[x.id]??={};if(x.type==='humidifier')Object.assign(st,{auxPower:0,targetRH:98});if(x.type==='fan')Object.assign(st,{pressure:500,totalEfficiency:60});}
assert.equal(c.feedback.collect(s,'all').length,0);
const fan=p.components.find(x=>x.type==='fan');p.fes.stages[fan.id].totalEfficiency=null;
const before=M.results(p,s);assert(before.partial);assert(before.energy>0);let a=c.feedback.collect(s,'all');assert(a.some(x=>x.destination==='mau-coils'&&x.reason.includes('目前僅計入')&&x.reason.includes('風扇')));assert(a.some(x=>x.field?.includes('效率')));assert.equal(M.results(p,s).energy,before.energy);
p.fes.stages[fan.id].totalEfficiency=60;assert.equal(c.feedback.collect(s,'all').length,0);
p.fes.weather=[];assert(!c.feedback.collect(s,'all').some(x=>x.reason.includes('目前僅計入')));
assert.equal(c.feedback.collect(s,'comparison').length,0);
console.log('Overview partial MAU notice, exact missing fan field, retained partial totals, clearing after completion and no false notice without weather passed.');
