'use strict';
const MAUCoilPlot=(()=>{
let counter=0;
function ticks(lo,hi,count=6){const raw=(hi-lo)/count,p=10**Math.floor(Math.log10(raw)),n=raw/p,step=(n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p;const values=[];for(let v=Math.ceil(lo/step)*step;v<=hi+step*1e-8;v+=step)values.push(Math.abs(v)<step*1e-8?0:v);return {step,values};}
function constrain(v,total,top){v.width=Math.max(total/256,Math.min(total,v.width));v.height=Math.max(top/256,Math.min(top,v.height));v.x=Math.max(0,Math.min(total-v.width,v.x));v.y=Math.max(0,Math.min(top-v.height,v.y));return v;}
function mount(svg,r,tools,heat){
 const total=r.hours,top=Math.max(1,...r.data.filter(d=>Number.isFinite(d.value)).map(d=>d.value))*1.1,view={x:0,y:0,width:total,height:top},clip='coil-clip-'+(++counter),color=heat?'#bd6c61':'#3978c6';
 svg.style.width='100%';svg.style.height='auto';svg.style.maxWidth='100%';svg.style.touchAction='none';svg.style.userSelect='none';svg.setAttribute('viewBox','0 0 1000 300');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
 function draw(){constrain(view,total,top);const X=h=>65+(h-view.x)/view.width*885,Y=v=>240-(v-view.y)/view.height*190,xt=ticks(view.x,view.x+view.width),yt=ticks(view.y,view.y+view.height,4),fmt=(v,step)=>v.toLocaleString('zh-TW',{maximumFractionDigits:Math.max(0,Math.min(6,-Math.floor(Math.log10(step))+1))});let prev=null;
 const path=r.data.map(d=>{if(!Number.isFinite(d.value)){prev=null;return '';}const move=prev===null||d.hour-prev>1.01;prev=d.hour;return `${move?'M':'L'}${X(d.hour).toFixed(2)},${Y(d.value).toFixed(2)}`;}).join(' ');
 svg.innerHTML=`<defs><clipPath id="${clip}"><rect x="65" y="50" width="885" height="190"/></clipPath></defs><text x="65" y="24">熱負載 kWth（kW 熱）</text>${yt.values.map(v=>`<line x1="65" x2="950" y1="${Y(v)}" y2="${Y(v)}" stroke="#dde5e8"/><text x="55" y="${Y(v)+4}" text-anchor="end">${EnergyNumbers.format(v,'kWth')}</text>`).join('')}${xt.values.map(v=>`<line x1="${X(v)}" x2="${X(v)}" y1="50" y2="240" stroke="#edf1f2"/><text x="${X(v)}" y="263" text-anchor="middle">${fmt(v,xt.step)}</text>`).join('')}<path d="M65 50V240H950" fill="none" stroke="#738c91"/><g clip-path="url(#${clip})"><path d="${path}" fill="none" stroke="${color}" stroke-width="1"/></g><text x="505" y="290" text-anchor="middle">時間（小時）</text>${r.count?'':'<text x="505" y="145" text-anchor="middle">尚無有效逐時負載</text>'}`;
 tools.querySelector('span').textContent=Math.round(total/view.width*100)+'%';}
 const point=e=>{const matrix=svg.getScreenCTM();return new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());};
 svg.addEventListener('wheel',e=>{const a=point(e);if(a.x<65||a.x>950||a.y<50||a.y>240||!e.deltaY)return;e.preventDefault();const fx=(a.x-65)/885,fy=(240-a.y)/190,x=view.x+fx*view.width,y=view.y+fy*view.height,factor=e.deltaY<0?1/1.2:1.2;view.width*=factor;view.height*=factor;constrain(view,total,top);view.x=x-fx*view.width;view.y=y-fy*view.height;draw();},{passive:false});
 let drag=null;svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();drag={...point(e),px:point(e).x,py:point(e).y,x:view.x,y:view.y};svg.setPointerCapture(e.pointerId);svg.style.cursor='grabbing';});
 svg.addEventListener('pointermove',e=>{if(!drag)return;const a=point(e);view.x=drag.x-(a.x-drag.px)/885*view.width;view.y=drag.y+(a.y-drag.py)/190*view.height;draw();});
 const stop=()=>{drag=null;svg.style.cursor='grab';};svg.addEventListener('pointerup',stop);svg.addEventListener('pointercancel',stop);svg.addEventListener('lostpointercapture',stop);svg.style.cursor='grab';
 tools.querySelector('button').onclick=()=>{Object.assign(view,{x:0,y:0,width:total,height:top});draw();};draw();
}
return {ticks,constrain,mount};
})();
if(typeof module!=='undefined')module.exports=MAUCoilPlot;
