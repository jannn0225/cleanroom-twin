const assert=require('node:assert/strict'),F=require('../dist/mau-fes.js'),M=require('../dist/mau.js');
const x={id:'h',type:'humidifier',humidityMethod:'water'},p={fes:F.defaults(),components:[x],air:3600,outdoorTemperature:20,outdoorRH:20};
Object.assign(p.fes,{regionControl:false,roomT:22,roomRH:55});
const s=p.fes.stages.h={targetRH:98,waterPowerMode:'pump',pumpFlow:600,pumpHead:20,pumpEfficiency:80,pumpOperation:'continuous',pumpAuxPower:.1,auxPower:99};
const inlet=F.air(20,20),r=F.stage(x,s,inlet,p.air,p),pump=.01*20*9.81/.8;
assert.ok(r.water>0);assert.equal(r.inlet.h,r.outlet.h);assert.equal(r.water,p.air/((r.inlet.v+r.outlet.v)/2)*(r.outlet.w-r.inlet.w));assert.equal(r.power,pump+.1);
assert.equal(F.waterPower({...s,pumpEfficiency:0},10),null);assert.equal(F.waterPower({...s,pumpFlow:null},10),null);
assert.equal(F.waterPower({...s,pumpOperation:'demand'},0),.1);assert.equal(F.waterPower(s,0),pump+.1); // Existing manual power is not counted twice.
assert.equal(F.waterPower({...s,waterPowerMode:'manual',auxPower:3},10),3);assert.equal(F.waterPower({...s,waterPowerMode:'manual',auxPower:null},10),null);
assert.equal(F.sanitize(p.fes).stages.h.pumpFlow,600);assert.equal(F.sanitize(p.fes).stages.h.pumpOperation,'continuous');
const steam={...x,humidityMethod:'steam'},ss={steamSource:'electric',steamEfficiency:90,feedWaterT:20,auxPower:.1},sr=F.stage(steam,ss,inlet,p.air,p);
assert.ok(sr.water>0);assert.equal(sr.thermal,sr.water/3600*(2675.44-4.186*20));assert.equal(sr.power,sr.thermal/.9+.1);
const ext=F.stage(steam,{...ss,steamSource:'external'},inlet,p.air,p);assert.equal(ext.power,.1);assert.equal(ext.externalHeat,ext.thermal);
p.fes.source='history';p.fes.weather=[{timestamp:'2025-01-01T00:00:00Z',temperature:20,rh:20},{timestamp:'2025-01-01T01:00:00Z',temperature:20,rh:100}];
const calc=F.calculate(p);assert.equal(calc.power,pump+.1);assert.equal(calc.rows[0].series[1].water,0);
// Whole-system results and humidifier results share the same calculation, including persistence.
const mp=M.defaults();Object.assign(mp,{components:[x],fes:p.fes});const state={cleanroomDimensions:{length:20,width:20,height:3},hours:8760};
assert.equal(M.results(mp,state).energy,calc.power*8760);
console.log('Humidifier: FES water balance, pump units, duty control, steam energy, missing inputs, persistence and system totals passed.');
const q=M.defaults();Object.assign(q,{air:3600,outdoorTemperature:5,outdoorRH:30});Object.assign(q.fes,{roomT:22,roomRH:55});F.syncControls(q);
const humid=q.components.find(c=>c.type==='humidifier');q.fes.stages[humid.id]={...s};
const sampled=F.sample(q,{temperature:5,rh:30}),pre=sampled.rows.find(r=>r.type==='preheat'),hr=sampled.rows.find(r=>r.type==='humidifier');
assert.ok(hr);assert.equal(hr.inlet.h,pre.outlet.h);assert.ok(hr.water>0);assert.ok(sampled.error); // Unconfigured fan keeps total incomplete.
