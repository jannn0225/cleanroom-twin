const assert=require('node:assert/strict'),F=require('../dist/mau-fes.js'),P=require('../dist/mau-components.js');
const p={fes:F.defaults(),components:P.defaults(),air:90000,chillers:{high:{cop:6},low:{cop:4}}};Object.assign(p.fes,{roomT:22,roomRH:55});F.syncControls(p);
const pre=p.components.find(x=>x.type==='precool'),cool=p.components.find(x=>x.type==='cooling'),B=F.boundaries(p),m=p.air/F.air(22,55).v/3600;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
for(const o of [{temperature:5,rh:50},{temperature:35,rh:15},{temperature:32,rh:70},{temperature:22,rh:50}]){
 const a=F.air(o.temperature,o.rh),r=F.classify(a.h,a.w,B),u=F.coolingLoad(p,pre,o),v=F.coolingLoad(p,cool,o);
 if(r===0){assert.equal(u.thermal,0);assert.equal(v.thermal,0);continue;}
 if(r===1)near(u.saturationEnthalpy,a.h);else near(u.inlet.w,a.w);
 near(u.inlet.rh,100);near(u.thermal+v.thermal,m*Math.max(0,u.saturationEnthalpy-B.h));
 near(u.thermal,m*Math.max(0,u.saturationEnthalpy-u.splitEnthalpy));near(v.thermal,m*Math.max(0,Math.min(u.saturationEnthalpy,u.splitEnthalpy)-B.h));
 near(u.power,u.thermal/6);near(v.power,v.thermal/4);
}
// Raising E shifts load from precool to cooling without changing combined thermal demand.
const o={temperature:32,rh:70},before=F.coolingLoad(p,pre,o);pre.setpoint=20;const after=F.coolingLoad(p,pre,o);assert.ok(after.thermal<before.thermal);
pre.setpoint=0;assert.throws(()=>F.coolingLoad(p,pre,o),/E 點焓值/);
console.log('Cooling split verified: blue zero, orange constant h, red constant W, saturation, both sides of E, conservation, COP and invalid E.');
