const assert=require('node:assert/strict'),MAU=require('../dist/mau.js');
const state={mauPlan:MAU.defaults(),dccPlan:{temperature:22,rh:45}};
Object.assign(state.mauPlan.fes,{roomT:30,roomRH:70});state.mauPlan.baseline.matched=true;
MAU.linkOverview(state);assert.equal(state.mauPlan.fes.roomT,22);assert.equal(state.mauPlan.fes.roomRH,45);assert.equal(state.mauPlan.baseline.matched,false);
const coil=state.mauPlan.components.find(x=>x.type==='cooling'),first=coil.setpoint;assert(Number.isFinite(first));
state.dccPlan.temperature=24;state.dccPlan.rh=50;MAU.linkOverview(state);assert.equal(state.mauPlan.fes.roomT,24);assert.equal(state.mauPlan.fes.roomRH,50);assert.notEqual(coil.setpoint,first);
state.mauPlan.baseline.matched=true;MAU.linkOverview(state);assert.equal(state.mauPlan.baseline.matched,true);
state.dccPlan.temperature=null;state.dccPlan.rh=null;MAU.linkOverview(state);assert.equal(state.mauPlan.fes.roomT,null);assert.equal(state.mauPlan.fes.roomRH,null);assert.equal(coil.setpoint,null);
state.mauPlan.pressurizationFlow=500;assert.equal(MAU.airFromRoom({length:60,width:40,height:4},3,state.mauPlan.pressurizationFlow),29300);
console.log('Passed overview room-condition synchronization, derived coil refresh, unchanged baseline preservation, blank clearing and leakage flow addition.');

const room={length:60,width:40,height:4},plan=MAU.defaults();plan.pressurizationACH=.125;let e=MAU.effectivePlan(plan,room,{version:7,ach:3});assert.equal(e.exhaustFlow,28800);assert.equal(e.pressurizationFlow,1200);assert.equal(e.air,30000);e=MAU.effectivePlan(plan,room,{version:7,ach:4});assert.equal(e.pressurizationFlow,1200);assert.equal(e.air,39600);assert.equal(MAU.effectivePlan(plan,{}, {version:7,ach:3}).pressurizationFlow,null);assert.equal(MAU.effectivePlan(plan,{}, {version:7,ach:3}).air,null);
plan.pressurizationACH=0;assert.equal(MAU.effectivePlan(plan,room,{version:7,ach:3}).air,28800);
for(const value of [null,-1]){plan.pressurizationACH=value;assert.equal(MAU.effectivePlan(plan,room,{version:7,ach:3}).air,null);}
state.mauPlan.pressurizationFlow=750;MAU.linkOverview(state);assert.equal(state.mauPlan.pressurizationFlow,750);const restored=MAU.sanitize(JSON.parse(JSON.stringify(state.mauPlan)));assert.equal(restored.pressurizationFlow,750);
console.log('Passed user-entered leakage, independent ACH updates, zero/missing/negative flow handling and persistence.');
