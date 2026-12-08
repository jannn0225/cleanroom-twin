const a=require('node:assert/strict'),P=require('../dist/mau-components.js'),MAU=require('../dist/mau.js');
const p=MAU.defaults(),items=p.components;a.equal(items.length,6);const original=items.map(x=>x.id);items[0].control='enthalpy';items[0].setpoint=35;a(P.move(items,original[0],3));a.equal(items[3].id,original[0]);a.equal(items[3].setpoint,35);a(!P.move(items,'missing',0));a(!P.move(items,items[0].id,-1));a(!P.move(items,items[0].id,99));a(P.move(items,original[0],0));
a(P.add(items,'hepa'));a.equal(items.at(-1).type,'hepa');a.equal(new Set(items.map(x=>x.id)).size,items.length);a(P.resize(items,1));a.equal(items[0].setpoint,35);a(!P.resize(items,0));a(!P.resize(items,17));a(P.resize(items,16));a(!P.add(items));
const duplicate=P.sanitize([{id:'same',type:'fan'},{id:'same',type:'hepa'},{id:'bad<script>',type:'unknown'}]);a.equal(new Set(duplicate.map(x=>x.id)).size,3);a.equal(duplicate[2].type,'preheat');a(!P.render(duplicate).includes('<script>'));a.equal(P.sanitize([]).length,6);
const restored=MAU.sanitize(JSON.parse(JSON.stringify(p)));a.deepEqual(restored.components,p.components);a(P.exportRows(restored.components).some(r=>r[1]===35));
const before=MAU.conditions(p,{length:20,width:20,height:3},3);P.move(p.components,p.components[0].id,1);a.notEqual(MAU.conditions(p,{length:20,width:20,height:3},3),before);
const old=MAU.sanitize({fes:{enabled:false},temperature:18,dewpoint:10,staticPressure:1000,dh:20,eff:50,cop:4,reheat:3});a.equal(old.components.length,6);const room={length:20,width:20,height:3};a.equal(old.fes.enabled,true);a.equal(old.fes.regionControl,true);P.move(old.components,old.components[0].id,3);old.components[0].power=999;const result=MAU.calculate(old,room);a.equal(result.awaitingCalculation,undefined);a.equal(result.power,null);a.equal(result.rows[0].id,old.components[0].id);
const html=P.render(old.components);a(html.indexOf('data-flow-stage="stage-2"')<html.indexOf('data-flow-stage="stage-1"'));a.equal((html.match(/data-stage-card=/g)||[]).length,6);a(P.issue({...P.create('fan','x'),fanEfficiency:0}).length);a(P.issue({...P.create('preheat','y'),pressureDrop:-1}).length);
console.log('Passed MAU components: reorder and parameter identity, additions/count limits, input sanitation, storage round trip, matching card/diagram order, baseline invalidation and migration to fixed FES region control.');
// Right-button pointer events reorder whole cards and suppress their context menu only.
{
 const handlers={},cards=P.defaults().map(x=>({dataset:{stageCard:x.id},classList:{add(){},remove(){}},setPointerCapture(){}})),state={mauPlan:{components:P.defaults(),baseline:{matched:true}}};
 const list={scrollLeft:0,getBoundingClientRect:()=>({left:0,right:900,top:0,bottom:700})},announcement={textContent:''};let changed=0,prevented=0,under=cards[2],tick=null;
 const root={addEventListener:(name,fn)=>handlers[name]=fn,contains:x=>cards.includes(x),querySelector:s=>s==='.mau-stage-list'?list:s==='.mau-component-announcement'?announcement:null,querySelectorAll:()=>cards};
 const originalDoc=global.document,originalSet=global.setInterval,originalClear=global.clearInterval;
 global.document={elementFromPoint:()=>({closest:()=>under})};global.setInterval=fn=>{tick=fn;return 1;};global.clearInterval=()=>{tick=null;};
 const target={closest:selector=>selector==='[data-stage-card]'?cards[0]:null};const event=(button=2)=>({target,pointerType:'mouse',button,pointerId:1,clientX:100,clientY:100,preventDefault(){prevented++;}});
 try{
  P.bind(root,()=>state,()=>changed++);handlers.pointerdown(event(0));a.equal(tick,null);handlers.pointerdown(event(1));a.equal(tick,null);
  handlers.pointerdown(event());a(tick);handlers.pointermove({...event(),clientX:500});handlers.pointerup(event());a.equal(state.mauPlan.components[2].id,'stage-1');a.equal(changed,1);a.equal(state.mauPlan.baseline.matched,false);a.equal(tick,null);
  handlers.contextmenu(event());a.equal(prevented,2);handlers.contextmenu({...event(),target:{closest:()=>null}});a.equal(prevented,2);
  handlers.pointerdown(event());handlers.pointercancel();a.equal(tick,null);a.equal(changed,1);
 }finally{global.document=originalDoc;global.setInterval=originalSet;global.clearInterval=originalClear;}
 const fan=P.diagram([P.create('fan','only-fan')]);a.equal((fan.match(/<circle /g)||[]).length,2);a(!fan.includes('<rect'));a(!fan.includes('127H'));console.log('Passed right-button whole-card drag, ordinary click preservation, menu scope, cancellation/cleanup and circular fan without rectangular housing.');
}
for(const type of ['preheat','precool','cooling','reheat']){const svg=P.diagram([P.create(type,'coil')]);a.equal((svg.match(/mau-coil-corner/g)||[]).length,1);a(svg.includes('mau-symbol-letter mau-coil-corner">C</text>'));}console.log('All four coil symbols retain the lower-right C label.');
