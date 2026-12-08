global.EnergyNumbers=require('../dist/energy-numbers.js');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const Curve=require('../dist/dcc-curve.js');
const c=vm.createContext({EnergyNumbers:require('../dist/energy-numbers.js')});vm.runInContext(fs.readFileSync('dist/dcc-curve.js','utf8')+'\n'+fs.readFileSync('dist/dcc.js','utf8')+'\n'+fs.readFileSync('dist/dcc-result.js','utf8')+';globalThis.api={DCC,DCCResult,DCCCurve};',c);
const {DCC,DCCResult:R}=c.api;const p=DCC.defaults();Object.assign(p,{temperature:23,rh:45,intensity:300});
const room={length:60,width:40,height:4},state={dccPlan:p,cleanroomDimensions:room};
const base=Curve.baseModel(p);assert(base.ready);assert.equal(base.capacity,26.1);
const original=JSON.stringify(DCC.calculate(p,room));
for(const dt of [5,6,8]){
 p.curveDelta=dt;const m=c.api.DCCCurve.model(p,room),v=m.current;assert(m.ready);assert.equal(m.selected,dt);
 assert(Math.abs(v.capacity-4.186*v.flow*dt)<1e-8);
 assert(Math.abs(Curve.conductance(m.ua,m.cAir,v.flow*4.186)*(p.airInDB-p.supply)-v.capacity)<1e-8);
 assert.equal(v.returnWater,p.supply+dt);assert.equal(v.totalFlow,v.flow*m.qty);
 assert(Math.abs(v.pump-9.81*(v.totalFlow/1000)*p.head/.8/.9)<1e-9);
 assert.equal(JSON.stringify(DCC.calculate(p,room)),original);
 assert.equal(DCC.sanitize(p).curveDelta,dt);
}
const m=c.api.DCCCurve.model(p,room),pts=[5,6,8].map(dt=>m.points.find(p=>p.dt===dt));assert(pts[0].flow>pts[1].flow&&pts[1].flow>pts[2].flow);assert(pts[0].pump>pts[2].pump);
assert(!c.api.DCCCurve.model({...p,supply:20,curveDelta:8},room).ready);
assert(c.api.DCCCurve.model({...p,head:null},room).pumpError);assert.equal(c.api.DCCCurve.model({...p,head:null},room).current.pump,null);
for(const patch of [{coilKW:null},{air:0},{coilFlow:null},{airInDB:null}]){const bad=c.api.DCCCurve.model({...p,...patch},room);assert(!bad.ready);assert(!c.api.DCCCurve.render({...state,dccPlan:{...p,...patch}}).includes('NaN'));}
const html=c.api.DCCCurve.render(state);assert(html.includes('進出水溫差（°C）'));assert(html.includes('系統泵浦耗電功率（kWe）'));assert(html.includes('data-dcc-curve-delta'));assert(!html.includes('role="slider"'));
assert(c.api.DCCCurve.exportRows(state).some(row=>row[0]==='選定進出水溫差 °C'&&row[1]===8));
assert.equal(DCC.sanitize({...p,curveDelta:7}).curveDelta,7);
console.log('DCC delta curve: inverse NTU, water energy balance, pump power, 5/6/8 options, bounds, isolation, persistence and rendering passed.');

for(let dt=0;dt<=10;dt++){assert.equal(DCC.sanitize({...p,curveDelta:dt}).curveDelta,dt);const r=c.api.DCCCurve.model({...p,curveDelta:dt},room);assert.equal(r.selected,dt);const html=c.api.DCCCurve.render({...state,dccPlan:{...p,curveDelta:dt}});assert(!html.includes('NaN'));assert(!html.includes('Infinity'));assert.equal((html.match(/<option value=/g)||[]).length,11);if(dt===0){assert(!r.ready);assert(r.error.includes('0 °C'));assert.equal(r.current.flow,null);}}
for(const dt of [5,6,8])assert(html.includes(`>${dt} °C *</option>`));assert.equal(DCC.sanitize({...p,curveDelta:11}).curveDelta,5);console.log('0–10 choices, starred reference points, zero-delta error and persistence passed.');
