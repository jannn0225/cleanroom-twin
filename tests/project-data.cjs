const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ProjectData=require('../dist/project-data.js');
const ctx=vm.createContext({console});
for(const name of ['process-energy','mayair-data','ffu-curves','ffu','ffu-trend','ffu-resistance','ffu-lookup','ffu-operating','ffu-simulation','dcc-period','dcc-curve','dcc','dcc-result','cda','exhaust','mau-energy','mau-weather','mau-climate','mau-components','mau-chillers','mau-fan','mau-fes','mau','pcw','pv'])vm.runInContext(fs.readFileSync(`dist/${name}.js`,'utf8'),ctx);
const app=fs.readFileSync('dist/app.js','utf8');
vm.runInContext(app.slice(0,app.indexOf("let state=defaults()"))+app.slice(app.indexOf('function normalizeImportedProject'),app.indexOf('ProjectData.bind(()=>state,normalizeImportedProject')),ctx);
const data=vm.runInContext('defaults()',ctx);data.cleanroomACH=30;data.cleanroomDimensions={length:20,width:10,height:3};data.params.process.energy=123.45;data.confirmed.process=true;data.tariff=3.8;data.ffuPlan.simulation.price=3.8;vm.runInContext('DCCPeriod.normalize',ctx)(data);
const encode=rows=>'\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
const csv=encode([['名稱','包含逗號,引號"與\n換行'],ProjectData.exportRow(data)]);
const restored=ProjectData.parse(csv);ctx.input=restored;
const normalized=vm.runInContext('normalizeImportedProject(input)',ctx);
assert.equal(normalized.cleanroomACH,30);assert.equal(normalized.cleanroomDimensions.height,3);assert.equal(normalized.params.process.energy,undefined);assert.equal(normalized.confirmed.process,false);assert.equal(normalized.ffuPlan.simulation.price,3.8);
assert.throws(()=>ProjectData.parse('名稱,數值\n功率,30'),/新版/);
assert.throws(()=>ProjectData.parse('"未結束'),/引號/);
assert.throws(()=>ProjectData.parse(encode([ProjectData.exportRow(data),ProjectData.exportRow(data)])),/新版/);
assert.throws(()=>ProjectData.parse('{"format":"cleanroom-project","version":1,"state":{"__proto__":{}}}'),/不支援/);
assert.throws(()=>ProjectData.parse('{"format":"cleanroom-project","version":2,"state":{}}'),/版本/);
ctx.input={...restored,cleanroomACH:-1};assert.throws(()=>vm.runInContext('normalizeImportedProject(input)',ctx),/ACH/);
ctx.input=JSON.parse(JSON.stringify(restored));ctx.input.params.pv.duty=101;assert.throws(()=>vm.runInContext('normalizeImportedProject(input)',ctx),/PV/);
console.log('Project CSV round trip, restored settings, invalid ranges, malformed CSV and unsupported data: passed');
// Named records must also reopen incomplete electricity/carbon settings.
ctx.input=JSON.parse(JSON.stringify(restored));ctx.input.tariff=null;ctx.input.carbon=null;ctx.input.exhaustPlan.ach=3;ctx.input.mauPlan.pressurizationFlow=5000;
const nullable=vm.runInContext('normalizeImportedProject(input)',ctx);assert.equal(nullable.tariff,null);assert.equal(nullable.carbon,null);assert.equal(nullable.exhaustPlan.ach,3);assert.equal(nullable.mauPlan.pressurizationFlow,5000);
ctx.before=ctx.input;ctx.after=nullable;
assert.equal(vm.runInContext('Exhaust.calculate(before).flow',ctx),vm.runInContext('Exhaust.calculate(after).flow',ctx));
assert.equal(vm.runInContext('MAU.effectivePlan(before.mauPlan,before.cleanroomDimensions,before.exhaustPlan).air',ctx),vm.runInContext('MAU.effectivePlan(after.mauPlan,after.cleanroomDimensions,after.exhaustPlan).air',ctx));
console.log('Saved-record reopening retains unset rates, independent exhaust ACH, pressurization makeup and identical derived airflow.');
// Scoped imports preserve all data outside the selected system, including new fields.
const current=JSON.parse(JSON.stringify(restored));current.params.process.energy=99;current.customFutureField={keep:true};current.cleanroomDimensions={length:50,width:40,height:4};current.ffuPlan.grade='100';current.dccPlan.temperature=22;current.dccPlan.rh=45;
const incoming=JSON.parse(JSON.stringify(restored));incoming.cleanroomDimensions={length:999,width:999,height:99};incoming.ffuPlan.grade='1';incoming.ffuPlan.simulation.price=7;incoming.dccPlan.temperature=18;incoming.dccPlan.rh=30;incoming.params.process.kw=80;incoming.mauPlan.pressurizationFlow=789;
const normalize=x=>{ctx.input=x;return vm.runInContext('normalizeImportedProject(input)',ctx);};
for(const [id] of ProjectData.sections){
 const patch=ProjectData.parseSystem(ProjectData.systemCSV(incoming,id),id);
 const result=ProjectData.prepareSystems(current,[{id,patch}],normalize);
 assert.deepEqual(result.cleanroomDimensions,current.cleanroomDimensions);
 assert.deepEqual(result.customFutureField,current.customFutureField);
 for(const [other]of ProjectData.sections)if(other!==id){assert.deepEqual(ProjectData.pickSystem(result,other),ProjectData.pickSystem(current,other),`${id} must preserve ${other}`);}
 if(id==='ffu'){assert.equal(result.ffuPlan.grade,current.ffuPlan.grade);assert.equal(result.ffuPlan.simulation.price,current.tariff);}
 if(id==='dcc'){assert.equal(result.dccPlan.temperature,22);assert.equal(result.dccPlan.rh,45);}
}
const patches=['mau','process'].map(id=>({id,patch:ProjectData.parseSystem(ProjectData.systemCSV(incoming,id),id)}));
const combined=ProjectData.prepareSystems(current,patches,normalize);assert.equal(combined.mauPlan.pressurizationFlow,789);assert.equal(combined.params.process.kw,80);assert.deepEqual(combined.ffuPlan,current.ffuPlan);
assert.throws(()=>ProjectData.parseSystem(ProjectData.systemCSV(incoming,'ffu'),'dcc'),/檔案屬於 FFU/);
assert.throws(()=>ProjectData.prepareSystems(current,[{id:'process',patch:{params:{process:{...current.params.process,load:101}}}}],normalize),/製程/);
assert.deepEqual(current.customFutureField,{keep:true});
assert.deepEqual(ProjectData.parseSystem(csv,'dcc'),ProjectData.pickSystem(restored,'dcc'));
console.log('Eight isolated system imports, combined imports, shared conditions, mismatched files and full-report extraction: passed.');
// Full import must accept the report snapshot, restore overview fields and reject system-only files.
const fullRestore=normalize(ProjectData.parse(encode([ProjectData.exportRow(incoming)])));
assert.deepEqual(JSON.parse(JSON.stringify(fullRestore.cleanroomDimensions)),incoming.cleanroomDimensions);
assert.equal(fullRestore.ffuPlan.grade,incoming.ffuPlan.grade);
assert.equal(fullRestore.dccPlan.temperature,incoming.dccPlan.temperature);
assert.equal(fullRestore.mauPlan.pressurizationFlow,incoming.mauPlan.pressurizationFlow);
assert.throws(()=>ProjectData.parse(ProjectData.systemCSV(incoming,'ffu')),/完整專案參數/);
console.log('Full exported report restores overview and system settings; system-only CSV cannot replace the whole project.');

ctx.input=JSON.parse(JSON.stringify(restored));ctx.input.dccPlan.curveTemperature=18.5;const curveRoundTrip=vm.runInContext('normalizeImportedProject(input)',ctx);assert.equal(curveRoundTrip.dccPlan.curveTemperature,18.5);console.log('DCC curve trial temperature survives complete project import.');
// Water-side mode and operating data survive full and DCC-only CSV round trips.
const waterState=JSON.parse(JSON.stringify(data));Object.assign(waterState.dccPlan,{loadMethod:'water',waterSupply:14,waterReturn:19,waterFlow:12.5});
const fullWater=normalize(ProjectData.parse(encode([ProjectData.exportRow(waterState)])));
assert.equal(fullWater.dccPlan.loadMethod,'water');assert.equal(fullWater.dccPlan.waterFlow,12.5);
const waterPatch=ProjectData.parseSystem(ProjectData.systemCSV(waterState,'dcc'),'dcc');
const scopedWater=ProjectData.prepareSystems(current,[{id:'dcc',patch:waterPatch}],normalize);
assert.equal(scopedWater.dccPlan.loadMethod,'water');assert.equal(scopedWater.dccPlan.waterSupply,14);assert.equal(scopedWater.dccPlan.waterReturn,19);assert.equal(scopedWater.dccPlan.waterFlow,12.5);
console.log('DCC water-side method and operating data survive full-project and system imports.');

const flowState=JSON.parse(JSON.stringify(data));Object.assign(flowState.dccPlan,{curveFlow:.875,curveTemperature:18});const flowFull=normalize(ProjectData.parse(encode([ProjectData.exportRow(flowState)])));assert.equal(flowFull.dccPlan.curveFlow,.875);
const flowPatch=ProjectData.parseSystem(ProjectData.systemCSV(flowState,'dcc'),'dcc');const flowScoped=ProjectData.prepareSystems(current,[{id:'dcc',patch:flowPatch}],normalize);assert.equal(flowScoped.dccPlan.curveFlow,.875);assert.equal(flowScoped.dccPlan.curveTemperature,18);
console.log('DCC curve trial water flow survives full-project and system imports.');

const monthlyState=JSON.parse(JSON.stringify(data));monthlyState.period='month';monthlyState.monthHours=600;monthlyState.hours=600;const restoredMonth=normalize(ProjectData.parse(encode([ProjectData.exportRow(monthlyState)])));assert.equal(restoredMonth.monthHours,600);assert.equal(restoredMonth.hours,600);
const legacyMonth=JSON.parse(JSON.stringify(monthlyState));delete legacyMonth.monthHours;legacyMonth.hours=720;assert.equal(normalize(legacyMonth).hours,730);
assert.throws(()=>normalize({...monthlyState,monthHours:-1}),/月運轉時數/);
console.log('Shared monthly custom hours survive CSV and invalid values are rejected.');
data.dccPlan.boundaryTemperature=14.5;data.dccPlan.boundaryMargin=1.2;data.dccPlan.boundaryPumpMode='fixed';ctx.input=ProjectData.parse(encode([ProjectData.exportRow(data)]));const boundaryRestored=vm.runInContext('normalizeImportedProject(input)',ctx);assert.equal(boundaryRestored.dccPlan.boundaryTemperature,14.5);assert.equal(boundaryRestored.dccPlan.boundaryMargin,1.2);assert.equal(boundaryRestored.dccPlan.boundaryPumpMode,'fixed');console.log('DCC 06 temperature, margin and compensation model survive full project CSV round trip.');

// A freshly cleared project is a valid, intentionally incomplete snapshot.
const cleared=JSON.parse(JSON.stringify(restored));Object.assign(cleared,{hours:null,hoursPending:true,monthHours:null,tariff:null,carbon:null,cleanroomACH:null});cleared.ffuPlan.grade='';
const clearedRestore=normalize(ProjectData.parse(encode([ProjectData.exportRow(cleared)])));
assert.equal(clearedRestore.hours,null);assert.equal(clearedRestore.hoursPending,true);assert.equal(clearedRestore.tariff,null);assert.equal(clearedRestore.ffuPlan.grade,'');assert.equal(clearedRestore.cleanroomACH,null);
const clearedScoped=ProjectData.prepareSystems(cleared,[{id:'dcc',patch:ProjectData.parseSystem(ProjectData.systemCSV(incoming,'dcc'),'dcc')}],normalize);
assert.equal(clearedScoped.hours,null);assert.equal(clearedScoped.monthHours,null);assert.equal(clearedScoped.hoursPending,true);
assert.throws(()=>normalize({...cleared,hoursPending:false}),/運轉時數/);
assert.throws(()=>normalize({...cleared,monthHours:0}),/月運轉時數/);
console.log('Cleared project full/scoped imports and record normalization retain blank hours, grade and ACH; invalid hours remain rejected.');
