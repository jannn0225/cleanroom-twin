const a=require('node:assert/strict'),M=require('../dist/mau.js'),V=require('../dist/mau-validation.js');
const room={length:50,width:50,height:4},p=M.defaults(),ep={version:7,ach:3};p.pressurizationACH=.3;
let r=M.effectivePlan(p,room,ep);a.equal(r.volume,10000);a.equal(r.pressurizationFlow,3000);a.equal(r.exhaustFlow,30000);a.equal(r.air,33000);
r=M.effectivePlan(p,{...room,height:5},ep);a.equal(r.pressurizationFlow,3750);a.equal(r.air,41250);r=M.effectivePlan(p,room,{...ep,ach:4});a.equal(r.pressurizationFlow,3000);a.equal(r.air,43000);
p.pressurizationACH=0;a.equal(M.effectivePlan(p,room,ep).air,30000);
for(const v of [null,-1,1001]){p.pressurizationACH=v;a.equal(M.effectivePlan(p,room,ep).air,null);}
p.pressurizationACH=.4;const restored=M.sanitize(JSON.parse(JSON.stringify(p)));a.equal(restored.pressurizationACH,.4);a.equal(M.effectivePlan(restored,room,ep).pressurizationFlow,4000);
const old={...M.defaults(),pressurizationFlow:2000};delete old.pressurizationACH;const migrated=M.sanitize(JSON.parse(JSON.stringify(old)));a.equal(M.effectivePlan(migrated,room,ep).pressurizationFlow,2000);a.equal(migrated.pressurizationACH,.2);a.equal(M.effectivePlan(migrated,{...room,height:5},ep).pressurizationFlow,2500);
const s={mauPlan:p,dccPlan:{temperature:22,rh:45},cleanroomDimensions:room,exhaustPlan:ep};p.pressurizationACH=null;a(V.collect(s).some(x=>x.selector==='[data-mau="pressurizationACH"]'));
console.log('Positive-pressure ACH: volume scaling, independent exhaust ACH, zero/missing/negative, persistence, old manual-flow migration and field diagnosis passed.');
