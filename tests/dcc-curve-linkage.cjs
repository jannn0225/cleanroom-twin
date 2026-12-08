const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),c=vm.createContext({});
for(const n of ['energy-numbers','dcc-curve','dcc-boundary','dcc'])vm.runInContext(fs.readFileSync('dist/'+n+'.js','utf8'),c);
const api=vm.runInContext('({DCC,DCCCurve,DCCBoundary})',c),{DCC:D,DCCCurve:C,DCCBoundary:B}=api;
const p=D.defaults(),s={dccPlan:p,cleanroomDimensions:{length:60,width:40,height:4}};
Object.assign(p,{loadMethod:'area',intensity:300,temperature:23,rh:45});
const before=B.model(s);s.cleanroomDimensions.length=70;assert(B.model(s).r.thermal>before.r.thermal);assert(C.model(p,s.cleanroomDimensions).qty>before.r.qty);
for(const [key,value] of [['airInDB',24.5],['air',24000],['coilKW',24],['coilFlow',1.3],['supply',13]]){p[key]=value;assert.equal(B.model(s).b.reference[({airInDB:'air',air:'airflow',coilKW:'capacity',coilFlow:'waterflow',supply:'water'})[key]],value);assert.equal(C.model(p,s.cleanroomDimensions).reference[({airInDB:'air',air:'airflow',coilKW:'capacity',coilFlow:'waterflow',supply:'water'})[key]],value);}
const first=C.model(p,s.cleanroomDimensions).current.pump;p.head=42;assert(C.model(p,s.cleanroomDimensions).current.pump>first);
assert(C.render(s).includes('24.50'));assert(C.render(s).includes('42.00'));assert(B.render(s).includes('目標總冷量（01）'));assert(C.render(s).includes('配置盤管數（01＋02）'));
const dew=B.model(s).dew;p.rh=50;assert(B.model(s).dew>dew);
p.loadMethod='water';p.waterFlow=200;p.waterSupply=14;p.waterReturn=19;D.syncWaterTemperatures(p,'water',true);assert.equal(B.model(s).r.thermal,4186);assert.equal(C.model(p,s.cleanroomDimensions).reference.water,14);
console.log('05/06 linkage: geometry, load method, room dewpoint, coil ratings, water temperature and pump head passed.');
