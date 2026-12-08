const assert=require('node:assert/strict'),X=require('../dist/exhaust.js');
const p=X.defaults();for(const b of Object.values(p.branches))b.aux=0;p.baselineMode='ecf';const s={cleanroomDimensions:{length:100,width:100,height:3},exhaustPlan:p,hours:8760,tariff:3.5,carbon:.466};
let r=X.model(s);assert.equal(r.flow,90000);assert.equal(r.ecfCalc.fan,81);assert.equal(r.base,81);assert.equal(r.baseEnergy,709560);assert.equal(r.saving,(81-r.power)*8760);assert.equal(r.rate,(81-r.power)/81*100);
for(const b of r.ecfCalc.branches){const current=r.branches.find(x=>x.id===b.id);assert.equal(b.air,current.air);assert.equal(b.share,current.share);assert.equal(b.fan,b.air*.0009);}
const currentPower=r.power;p.branches.acid.aux=3;r=X.model(s);assert.equal(r.base,84);assert.equal(r.ecfCalc.aux,3);assert.equal(r.power,currentPower+3);assert.equal(r.diff,81-currentPower);assert.equal(r.baseEnergy,84*8760);
p.baselineBranches.general.share=100;p.baselineBranches.general.dp=50000;p.baselineBranches.general.aux=99;assert.equal(X.model(s).base,84);
p.branches.general.share=45;p.branches.acid.share=20;r=X.model(s);assert.equal(r.ecfCalc.branches.find(b=>b.id==='general').air,40500);assert.equal(r.base,84);
p.ach=4;r=X.model(s);assert.equal(r.flow,120000);assert(Math.abs(r.base-111)<1e-10);assert(Math.abs(X.model({...s,mauPlan:{pressurizationFlow:200000}}).base-111)<1e-10);
p.ecf=.0001;r=X.model(s);assert.equal(r.base,15);assert(r.diff<0);assert(r.saving<0);assert(r.rate<0);
assert.equal(X.model({...s,hours:0}).baseEnergy,0);assert.equal(X.model({...s,hours:null}).baseEnergy,null);assert.equal(X.model({...s,tariff:0}).cost,0);assert.equal(X.model({...s,tariff:null}).cost,null);
p.ecf=null;assert.equal(X.model(s).base,null);p.ecf=-1;assert.equal(X.sanitize(p).ecf,null);p.ecf=.0009;
p.branches.general.share=44;assert.equal(X.model(s).base,null);p.branches.general.share=45;
p.ecfSource='現場核定排氣風機係數';const stored=X.sanitize(JSON.parse(JSON.stringify(p)));assert.equal(stored.baselineMode,'ecf');assert.equal(stored.ecf,.0009);assert.equal(stored.ecfSource,p.ecfSource);assert.equal(X.model({...s,exhaustPlan:stored}).base,X.model(s).base);
const old={...X.defaults(),baselineMode:'measured',baseline:100,source:'量測報告',matched:true};delete old.ecf;assert.equal(X.sanitize(old).baselineMode,'measured');assert.equal(X.sanitize(old).ecf,.0009);assert.equal(X.sanitize(old).matched,true);
const html=X.baselineControls(p,X.model(s));assert(html.includes('ECF 基準法'));assert(html.includes('0.0037'));assert(html.includes('MAU 於其頁面獨立計算'));const rows=X.exportRows(s);assert(rows.some(r=>r[0]==='Baseline 計算方式'&&r[1]==='ecf'));assert(rows.some(r=>r[0]==='ECF 風機功率 kWe'&&Math.abs(r[1]-108)<1e-10));
console.log('ECF passed: same current branch flows, 90,000 CMH × 0.0009 = 81 kW, full-precision energy/rate, equal auxiliaries, ignored legacy branch settings, live ACH/share linkage, no MAU addition, signed/zero/missing values, persistence, legacy modes and CSV.');
