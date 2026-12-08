const assert=require('node:assert/strict'),X=require('../dist/exhaust.js');
const p=X.defaults(),aux={acid:30,alkali:30,general:0,organic:60};
for(const group of ['branches','baselineBranches'])for(const [id,b]of Object.entries(p[group])){assert.equal(b.dp,1500);assert.equal(b.aux,aux[id]);}
const old=JSON.parse(JSON.stringify(p));old.version=5;for(const group of ['branches','baselineBranches'])for(const b of Object.values(old[group])){b.dp=1000;b.aux=0;}
old.branches.general.dp=800;old.branches.acid.aux=12;const migrated=X.sanitize(old);assert.equal(migrated.branches.general.dp,800);assert.equal(migrated.branches.acid.aux,12);assert.equal(migrated.branches.alkali.dp,1500);assert.equal(migrated.branches.organic.aux,60);
migrated.branches.organic.aux=0;migrated.branches.alkali.dp=1000;assert.equal(X.sanitize(migrated).branches.organic.aux,0);assert.equal(X.sanitize(migrated).branches.alkali.dp,1000);
const s={exhaustPlan:p,cleanroomDimensions:{length:60,width:40,height:4},hours:730,tariff:4,carbon:.474};const r=X.model(s);assert.equal(r.flow,28800);assert.equal(r.aux,120);const fan=Object.values(p.branches).reduce((n,b)=>n+28800*b.share/100/3600*1500/(b.eff/100)/1000,0);assert(Math.abs(r.power-(fan+120))<1e-10);assert.equal(r.energy,r.power*730);assert.equal(r.cost,r.energy*4);assert.equal(r.carbon,r.energy*.474);
p.baselineMode='ecf';assert.equal(X.model(s).ecfCalc.aux,120);for(const b of Object.values(p.baselineBranches))b.eff=60;p.baselineMode='branches';assert(X.model(s).base>120);
console.log('1500 Pa and 30/30/0/60 kWe defaults, one-time old-default migration, custom-value retention, editable values, power/rates and Baseline auxiliaries passed.');
