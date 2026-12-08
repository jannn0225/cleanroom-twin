const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c=vm.createContext({});vm.runInContext(fs.readFileSync('dist/dcc-period.js','utf8')+';globalThis.P=DCCPeriod;',c);const P=c.P,CDA=require('../dist/cda.js');
const s={cleanroomDimensions:{length:50,width:40},period:'month',cdaPeriod:'day',hours:720,tariff:4,carbon:.5,ffuPlan:{simulation:{dailyHours:16,annualDays:300,price:99,emissionFactor:9}},cdaPlan:{...CDA.defaults(),pressure:7,dewpoint:-40,flow:600}};
s.cdaPlan.baseline={reference:'project',source:'test',power:100,matched:true,conditions:CDA.conditions(s.cdaPlan,s.cleanroomDimensions)};
for(const [period,hours]of [['day',12],['month',360],['year',4320]]){Object.assign(s,{period,hours,...(period==='month'?{monthHours:hours}:{})});const v=P.view(s,'cda');assert.equal(v.period,period);assert.equal(v.hours,hours);assert.equal(v.tariff,4);assert.equal(v.carbon,.5);const r=CDA.results(s.cdaPlan,v),b=CDA.compare(v);assert.equal(r.energy,r.power*hours);assert.equal(r.cost,r.energy*4);assert.equal(r.emissions,r.energy*.5);assert.equal(b.baseEnergy,b.p.power*hours);assert.equal(b.baseCost,b.baseEnergy*4);}
s.ffuPlan.simulation.price=1;assert.equal(P.view(s,'cda').tariff,4);assert.equal(s.cdaPeriod,'day');
Object.assign(s,{hours:0,tariff:0,carbon:0});let r=CDA.results(s.cdaPlan,P.view(s,'cda'));assert.equal(r.energy,null);assert.equal(r.cost,null);assert.equal(r.emissions,null);
Object.assign(s,{hours:null,tariff:null,carbon:null});r=CDA.results(s.cdaPlan,P.view(s,'cda'));assert.equal(r.energy,null);assert.equal(r.cost,null);assert.equal(r.emissions,null);
assert(P.exportRows(s,'cda').some(row=>row[0]==='CDA 期間參數來源'&&row[1]==='能源總覽'));
// PCW follows the overview, including missing hours.
assert.equal(P.view({...s,period:'day'},'pcw').hours,null);
console.log('CDA overview linkage passed: shared period/hours/rates, ignored legacy CDA period and FFU rates, baseline/results, zero/missing data, export and unchanged PCW linkage.');
