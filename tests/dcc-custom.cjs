const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({});vm.runInContext(fs.readFileSync('dist/dcc.js','utf8')+';globalThis.DCC=DCC;',c);const D=c.DCC,p=D.defaults();
Object.assign(p,{intensity:300,temperature:23,rh:45,waterFlow:12.5,waterSupply:14,waterReturn:19,curveTemperature:18,location:'A'});const before={...p};D.selectTemplate(p,'custom');
for(const [key,value] of Object.entries(D.presets['26.1']))if(typeof value==='number')assert.equal(p[key],null,key);
for(const key of ['equipment','location','service','casing','tube','control','installation'])assert.equal(p[key],'',key);
for(const key of ['intensity','temperature','rh','waterFlow','waterSupply','waterReturn','head','pumpEff','motorEff','duty'])assert.equal(p[key],before[key],key);
assert.equal(p.curveTemperature,null);assert.equal(D.sanitize(p).coilKW,null);
p.coilKW=26.1;const r=D.calculate(p,{length:10,width:10});assert.equal(r.qty,2);assert(!r.ready);assert.equal(r.totalPower,null);
// Water-side energy is already supplied by 01 and retained pump conditions.
p.loadMethod='water';assert(D.calculate(p,{}).ready);assert.equal(D.calculate(p,{}).flow,12.5);
D.selectTemplate(p,'6.8');assert.equal(p.coilKW,6.8);assert.equal(p.coilFlow,.33);D.selectTemplate(p,'custom');assert.equal(p.coilKW,null);
// Editing a custom field must not clear the other fields; clearing only happens on explicit selection.
let handler;const root={addEventListener:(name,fn)=>handler=fn};c.document={querySelector:()=>root};let changes=0;D.bind(()=>({dccPlan:p}),()=>changes++,()=>{});
handler({target:{dataset:{dcc:'coilKW'},value:'20',valueAsNumber:20}});handler({target:{dataset:{dcc:'air'},value:'10000',valueAsNumber:10000}});assert.equal(p.coilKW,20);assert.equal(p.air,10000);assert.equal(changes,2);
console.log('Custom selection clears coil specs only, keeps system/pump settings, restores presets, preserves edits and requires adequate energy data.');
