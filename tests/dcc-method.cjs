const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c=vm.createContext({EnergyNumbers:require('../dist/energy-numbers.js')});vm.runInContext(fs.readFileSync('dist/dcc.js','utf8')+';globalThis.DCC=DCC;',c);const D=c.DCC;
const p=D.defaults();assert.equal(p.loadMethod,'area');assert.equal(p.intensity,600);assert.equal(D.calculate(p,{length:60,width:40}).thermal,1440);assert.equal(D.sanitize({intensity:300}).loadMethod,'area');
Object.assign(p,{loadMethod:'water',waterSupply:14,waterReturn:19,waterFlow:1.25});const r=D.calculate(p,{});
assert.equal(r.thermal,4.186*1.25*5);assert(r.ready);assert.equal(r.flow,1.25);assert.equal(r.loadFlow,1.25);assert(Math.abs(r.pumpPower-.00981*1.25*35/.8/.9)<1e-10);
assert.equal(D.calculate({...p,coilFlow:500,flowBasis:'installed'},{}).flow,1.25);assert.equal(D.calculate({...p,intensity:900},{length:100,width:100}).thermal,r.thermal);
for(const patch of [{waterFlow:null},{waterFlow:0},{waterSupply:null},{waterReturn:14},{waterReturn:13}]){const bad=D.calculate({...p,...patch},{});assert.equal(bad.thermal,null);assert(!bad.ready);}
const area=D.calculate({...p,loadMethod:'area',intensity:300,temperature:23,rh:45},{length:10,width:10});assert.equal(area.thermal,30);assert(area.ready);
assert.equal(D.sanitize({...p,waterFlow:-5}).waterFlow,null);assert.equal(D.sanitize({...p,loadMethod:'invalid'}).loadMethod,'area');
c.DCCResult={render:()=>''};const root={innerHTML:''};c.document={querySelector:()=>root};const state={dccPlan:p,cleanroomDimensions:{},hours:720,tariff:4};D.render(null,state);assert(root.innerHTML.includes('data-dcc="loadMethod"'));assert(root.innerHTML.includes('data-dcc="waterFlow"'));assert(!root.innerHTML.includes('data-dcc="intensity"'));assert(root.innerHTML.includes('連動 01 水側法實際循環總水量'));assert(D.exportRows(state).some(r=>r[0]==='冷負荷計算方式'&&r[1]==='水側法'));
console.log('DCC methods: legacy default, water-side heat/power, isolated inputs, invalid temperatures/flow, area switching and UI passed.');
