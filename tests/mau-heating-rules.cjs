const assert=require('node:assert/strict'),F=require('../dist/mau-fes.js'),P=require('../dist/mau-components.js');
const p={fes:F.defaults(),components:P.defaults(),air:90000,chillers:{high:{cop:6},low:{cop:5}}};
p.fes.roomT=22;p.fes.roomRH=55;F.syncControls(p);
const pre=p.components.find(x=>x.type==='preheat'),re=p.components.find(x=>x.type==='reheat'),B=F.boundaries(p),mass=p.air/F.air(22,55).v/3600;
const cold={temperature:5,rh:50},hot={temperature:30,rh:80};
assert.equal(F.classifyPoint(p,5,50),0);
assert.equal(F.heatingLoad(p,pre,cold).thermal,mass*(pre.setpoint-F.air(5,50).h));
assert.equal(F.heatingLoad(p,pre,hot).thermal,0);
assert.equal(F.heatingLoad(p,re,cold).thermal,F.heatingLoad(p,re,hot).thermal);
assert.equal(F.heatingLoad(p,re,cold).thermal,mass*(F.fromTW(re.setpoint,B.w).h-B.h));
p.fes.source='history';p.fes.weather=[{...cold,timestamp:'2025-01-01T00:00:00+08:00'},{...hot,timestamp:'2025-07-01T00:00:00+08:00'}];
// An incomplete unrelated upstream coil must not erase the independently defined heating plots.
p.components.find(x=>x.type==='precool').setpoint=null;
let r=F.calculate(p),row=r.rows.find(x=>x.id===re.id);assert.equal(row.series[0].value,row.series[1].value);assert.equal(row.fixedLoad,F.heatingLoad(p,re,hot).thermal);assert.ok(r.rows.find(x=>x.id===pre.id).series[0].value>0);
p.fes.weather=[];r=F.calculate(p);assert.ok(r.rows.find(x=>x.id===re.id).fixedLoad>0);
console.log('Heating rules verified: blue-only hourly enthalpy difference; fixed B-to-C reheat across seasons and missing outdoor history.');
