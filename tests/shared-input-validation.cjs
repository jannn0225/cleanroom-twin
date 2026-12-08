const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('dist/app.js','utf8'),start=src.indexOf('function sharedInputError('),end=src.indexOf("\n$('#period')",start),elements={};
for(const k of ['hours','tariff','carbon']){elements['#'+k]={valueAsNumber:1,handlers:{},addEventListener(n,f){this.handlers[n]=f},setCustomValidity(m){this.validationMessage=m},setAttribute(){},reportValidity(){this.reported=true}};elements['#'+k+'-error']={hidden:true,textContent:''};}
const state={hours:730,monthHours:730,tariff:3.5,carbon:.466,period:'month'},context={$:s=>elements[s],state,selected:'all',persist(){},render(){}};
vm.runInNewContext(src.slice(start,end),context);
for(const k of ['hours','tariff','carbon']){const el=elements['#'+k],previous=state[k];for(const invalid of [-1,0,NaN]){el.valueAsNumber=invalid;el.handlers.input();assert(el.validationMessage.includes('不得為 0 或負數'));assert.equal(elements['#'+k+'-error'].hidden,false);el.handlers.change();assert(el.reported);assert.equal(state[k],previous);}el.valueAsNumber=k==='hours'?800:1.5;el.handlers.input();assert.equal(el.validationMessage,'');el.handlers.change();assert.equal(state[k],el.valueAsNumber);assert.equal(elements['#'+k+'-error'].hidden,true);}
elements['#hours'].valueAsNumber=9000;elements['#hours'].handlers.change();assert.equal(state.hours,800);assert(elements['#hours'].validationMessage.includes('8760'));
console.log('Shared input negative/zero/blank rejection, visible messages, native validity, valid recovery and hour limits passed.');
