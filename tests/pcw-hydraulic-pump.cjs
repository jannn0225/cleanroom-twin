const fs=require('node:fs'),vm=require('node:vm'),a=require('node:assert/strict'),c=vm.createContext({});for(const f of ['energy-numbers','dcc','pcw','project-data'])vm.runInContext(fs.readFileSync('dist/'+f+'.js','utf8'),c);const {P,D,Data}=vm.runInContext('({P:PCW,D:DCC,Data:ProjectData})',c);
const p=P.defaults(),r=P.calculate(p,100);a.equal(p.pumpFlow,12.6);a.equal(p.pumpHead,70);a.equal(p.pumpRPM,undefined);a.equal(p.eff,75);a(Math.abs(r.pumpPower-11.53656)<1e-10);a.equal(r.chillerPower,70);a.equal(r.power,r.chillerPower+r.pumpPower);
const s={pcwPlan:p,dccPlan:D.defaults(),cleanroomDimensions:{length:50,width:50,height:4},hours:8760,tariff:3.5,carbon:.466,params:{pcw:{}},savings:{pcw:0}};const total=P.model(s);a.equal(total.energy,total.power*8760);a.equal(total.cost,total.energy*3.5);a.equal(total.carbon,total.energy*.466);
a.equal(P.calculate({...p,pumpFlow:25.2},100).pumpPower,r.pumpPower*2);a.equal(P.calculate({...p,pumpHead:140},100).pumpPower,r.pumpPower*2);a.equal(P.calculate({...p,pumpRPM:1800},100).pumpPower,r.pumpPower);a.equal(P.calculate({...p,pumpFlow:0},100).pumpPower,0);
for(const k of ['pumpFlow','pumpHead','eff'])for(const v of [null,-1]){const x=P.calculate({...p,[k]:v},100);a(!x.ready);a.equal(x.power,null);a(x.errors.some(e=>e.includes('泵浦設定')));}
a(!P.calculate({...p,eff:0},100).ready);const old=P.sanitize({version:2,eff:80});a.equal(old.pumpFlow,12.6);a.equal(old.eff,80);
const patch=Data.parseSystem(Data.systemCSV(s,'pcw'),'pcw');a.equal(patch.pcwPlan.pumpRPM,undefined);a(P.exportRows(s).some(x=>x[0]==='PCW 泵浦實際水量 L/s'&&x[1]===12.6));
a.notEqual(P.conditions(p,100),P.conditions({...p,pumpHead:71},100));
console.log('Hydraulic PCW pump power, energy/cost/carbon, actual operating-point RPM, missing/invalid values, migration, CSV and baseline invalidation passed.');

a.equal(P.sanitize({version:3,eff:72}).eff,75);a.equal(P.sanitize({...P.defaults(),eff:72}).eff,72);
