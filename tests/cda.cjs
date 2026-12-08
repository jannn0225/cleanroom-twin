require('./cda-area.cjs');
const a=require('node:assert/strict'),C=require('../dist/cda.js');
const s={cdaPlan:C.defaults(),cleanroomDimensions:{length:50,width:50},hours:100,tariff:3.5,carbon:.466};a.equal(C.compare(s).p.reference,'none');a(!C.compare(s).baselineReady);a(C.results(s.cdaPlan,s).ready);
s.cdaPlan.baseline={reference:'project',source:'核定設計',power:100,matched:true,conditions:C.conditions(s.cdaPlan,s.cleanroomDimensions)};let r=C.compare(s);a(r.ready);a(Math.abs(r.energy-(100-100*.7457)*100)<1e-8);a.equal(C.compare({...s,hours:null}).energy,null);a(!C.compare({...s,cleanroomDimensions:{length:50,width:40}}).ready);
console.log('Area-based CDA optional project Baseline, common hours and changed-area invalidation passed.');
