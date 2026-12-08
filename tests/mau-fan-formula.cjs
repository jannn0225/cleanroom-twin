const a=require('node:assert/strict'),Fan=require('../dist/mau-fan.js'),F=require('../dist/mau-fes.js'),M=require('../dist/mau.js');
const s={flow:3600,pressure:1500,totalEfficiency:75};a.equal(Fan.designPower(s,{},90000),50);a.equal(Fan.designPower(s,{},90000)*8760,438000);a.equal(Fan.designPower({...s,flow:null},{},90000),50);a.equal(Fan.designPower({...s,totalEfficiency:0},{},90000),null);a.equal(Fan.designPower({...s,flow:0},{},90000),50);
const p=M.defaults();F.syncControls(p);const fan=p.components.find(x=>x.type==='fan');a.equal(p.fes.stages[fan.id].fanMode,'fes');Object.assign(p.fes.stages[fan.id],s);a.equal(F.sanitize(p.fes).stages[fan.id].flow,3600);p.outdoorTemperature=22;p.outdoorRH=50;p.air=90000;a.equal(F.calculate(p).rows.find(x=>x.id===fan.id).power,50);
console.log('Fan formula, CMH conversion, annual energy, missing/zero inputs, default mode and independent component result passed.');

p.air=3600;a.equal(F.calculate(p).rows.find(x=>x.id===fan.id).power,2);a.equal(Fan.designPower(s,{},null),null);
