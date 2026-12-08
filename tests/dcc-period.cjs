const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c=vm.createContext({});vm.runInContext(fs.readFileSync('dist/dcc-period.js','utf8')+';globalThis.P=DCCPeriod;',c);const P=c.P;
const s={period:'month',hours:720,tariff:3.5,carbon:.474,dccPeriod:'year',ffuPlan:{simulation:{dailyHours:16,annualDays:300,price:4,emissionFactor:.466}}};
assert.equal(P.model(s).period,'month');assert.equal(P.view(s).hours,730);assert.equal(P.view(s).tariff,3.5);assert.equal(P.view(s).carbon,.474);
Object.assign(s,{period:'day',hours:12,tariff:5,carbon:.5});let r=P.view(s);assert.equal(r.period,'day');assert.equal(r.hours,12);assert.equal(r.tariff,5);assert.equal(r.carbon,.5);assert.equal(s.dccPeriod,'year');
assert.equal(P.view(s,'exhaust').hours,12);assert.equal(P.view(s,'exhaust').tariff,5);
Object.assign(s,{period:'year',hours:6000,tariff:0,carbon:0});r=P.view(s);assert.equal(r.hours,6000);assert.equal(r.tariff,null);assert.equal(r.carbon,null);assert(P.exportRows(s).some(row=>row[0]==='DCC 期間參數來源'&&row[1]==='能源總覽'));
const els=Object.fromEntries(['hours','tariff','carbon'].map(k=>[k,{setAttribute(){}}])),buttons=['day','month','year'].map(period=>({dataset:{period},classList:{toggle(){}}})),note={};c.document={getElementById:k=>els[k],querySelector:()=>note,querySelectorAll:()=>buttons};P.toolbar(s,true,'dcc');assert.equal(els.hours.value,6000);assert(els.tariff.readOnly);assert(buttons.every(b=>b.disabled));assert(note.textContent.includes('能源總覽'));P.toolbar(s,true,'exhaust');assert(buttons.every(b=>b.disabled));
console.log('DCC follows overview period/hours/tariff/carbon; toolbar locked, CSV source correct, other systems retain FFU linkage');

s.pvPeriod='day';Object.assign(s,{period:'year',hours:6500,tariff:4.2,carbon:.45});r=P.view(s,'pv');assert.equal(r.period,'year');assert.equal(r.hours,6500);assert.equal(r.tariff,4.2);assert.equal(r.carbon,.45);P.toolbar(s,true,'pv');assert.equal(els.hours.value,6500);assert(els.hours.readOnly);assert(buttons.every(b=>b.disabled));assert(note.textContent.includes('能源總覽'));assert(P.exportRows(s,'pv').some(row=>row[0]==='PV 期間參數來源'&&row[1]==='能源總覽'));console.log('PV follows overview values and ignores legacy PV/FFU period settings');

for(const system of ['dcc','ffu','mau','exhaust','cda','pcw','pv','process','comparison']){const m={...s,period:'month',hours:720,[system+'Period']:'month'};assert.equal(P.model(m,system).hours,730);P.toolbar(m,true,system);assert.equal(els.hours.readOnly,true);m.monthHours=600;assert.equal(P.model(m,system).hours,600);assert.equal(P.view(m,system).hours,600);}
let legacy={period:'month',hours:720};P.normalize(legacy);assert.equal(legacy.hours,730);assert.equal(legacy.monthHours,730);
let custom={period:'month',hours:550};P.normalize(custom);assert.equal(custom.monthHours,550);custom.period='day';custom.hours=24;P.normalize(custom);assert.equal(custom.hours,24);assert.equal(custom.monthHours,550);custom.period='month';P.normalize(custom);assert.equal(custom.hours,550);
assert.equal(P.model({...s,period:'month',monthHours:0},'dcc').hours,730);
assert.equal(P.model({...s,period:'month',monthHours:600,ffuPeriod:'month',ffuPlan:{simulation:{dailyHours:null,annualDays:null}}},'ffu').hours,600);
console.log('All monthly analyses default to 730, share editable hours, preserve custom values and day/year behavior, and migrate old 720-hour defaults.');

for(const period of ['day','month','year'])for(const system of ['ffu','dcc','cda','mau','pcw','exhaust','pv','process','comparison']){const state={...s,period,hours:period==='day'?10:period==='month'?610:6000,monthHours:610,[system+'Period']:'year'};assert.equal(P.model(state,system).period,period);assert.equal(P.model(state,system).hours,state.hours);P.toolbar(state,true,system);assert(els.hours.readOnly);assert(buttons.every(b=>b.disabled));}
P.toolbar({...s,period:'month',hours:730,monthHours:730},false,'all');assert.equal(els.hours.readOnly,false);assert(buttons.every(b=>!b.disabled));
console.log('All system periods/hours follow overview, ignore legacy overrides and are read-only; overview remains editable.');

for(const system of ['ffu','dcc','mau','exhaust','cda','pcw','pv','process','comparison'])for(const [tariff,carbon]of [[4.25,.42],[0,0],[null,null]]){const st={...s,tariff,carbon};const v=P.view(st,system);assert.equal(v.tariff,tariff>0?tariff:null);assert.equal(v.carbon,carbon>0?carbon:null);P.toolbar(st,true,system);assert(els.hours.readOnly&&els.tariff.readOnly&&els.carbon.readOnly);assert(P.exportRows(st,system).some(row=>row[0]===system.toUpperCase()+' 期間參數來源'&&row[1]==='能源總覽'));}
const linked={...s,tariff:4.25,carbon:.42,ffuPlan:{simulation:{price:99,emissionFactor:9}}};P.normalize(linked);assert.equal(linked.ffuPlan.simulation.price,4.25);assert.equal(linked.ffuPlan.simulation.emissionFactor,.42);linked.tariff=null;linked.carbon=null;P.normalize(linked);assert.equal(linked.ffuPlan.simulation.price,null);assert.equal(linked.ffuPlan.simulation.emissionFactor,null);
P.toolbar({...s,period:'month'},false,'all');assert(!els.hours.readOnly&&!els.tariff.readOnly&&!els.carbon.readOnly);
console.log('All rates follow overview, with zero rejected and unset values preserved; toolbars are read-only, exports name overview, FFU internal rates synchronize.');
