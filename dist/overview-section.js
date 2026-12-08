'use strict';
const OverviewSection=(()=>{
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(state,metrics){
 const byId=new Map(metrics.map(s=>[s.id,s]));
 const power=id=>{const s=byId.get(id);return s&&(s.ready||s.partial)?EnergyNumbers.format(s.power,'kW')+' kW':'待設定';};
 const label=(id,x,y,anchor='middle',powerOffset=35)=>{const s=byId.get(id);if(!s)return '';return `<g class="section-system" role="button" tabindex="0" data-select="${id}" aria-label="查看 ${esc(s.name)} 分析"><title>${esc(s.name)}：${esc(power(id))}${s.partial?'（已計算元件小計）':''}；點選查看明細</title><rect class="section-hit" x="${Math.max(4,x-(anchor==='start'?8:anchor==='end'?190:95))}" y="${y-25}" width="${anchor==='middle'?190:198}" height="64" rx="7"/><text class="section-name" x="${x}" y="${y}" text-anchor="${anchor}">${esc(s.name)}</text><text class="section-power" x="${x}" y="${y+powerOffset}" text-anchor="${anchor}">${esc(power(id))}${s.partial?' *':''}</text></g>`;};
 const flow=(d,type='supply')=>`<path class="section-flow ${type}" d="${d}" marker-end="url(#section-${type}-arrow)"/>`;
 const fan=(x,y)=>`<g transform="translate(${x} ${y})" fill="none" stroke="#488978" stroke-width="2"><circle r="13"/><path d="M0-10Q11-10 4 0Q13 5 6 10Q0 13 0 3Q-9 12-11 3Q-13-3-3-2Q-10-12 0-10Z" fill="#d9ebe3"/><circle r="2" fill="#488978"/></g>`;
 const room=state.cleanroomDimensions||{},size=['length','width','height'].every(k=>Number.isFinite(room[k])&&room[k]>0)?`${room.length} × ${room.width} × ${room.height} m`:'尺寸連動能源總覽';
 const temperature=state.dccPlan?.temperature,rh=state.dccPlan?.rh,condition=`${Number.isFinite(temperature)?temperature+'°C':'溫度待設定'}  /  ${Number.isFinite(rh)?rh+'% RH':'濕度待設定'}`;
 const support=[['wastewater','廢水'],['lighting','照明設備'],['office','Office'],['specialgas','特殊氣體'],['specialchemical','特殊化學']];
 const utilities=[['cda','CDA',160],['pcw','PCW',385],['purewater','UPW',610],['pv','PV',835]];
 const coil=(x,y)=>`<g fill="#e0edf4" stroke="#709db3" stroke-width="2"><rect x="${x}" y="${y}" width="60" height="33" rx="3"/><path d="M${x+7} ${y+5}l6 23 7-23 7 23 7-23 7 23 7-23" fill="none"/></g>`;
 return `<figure class="cleanroom-section" aria-label="2D 潔淨室系統剖面示意圖"><div class="section-caption"><span>潔淨室剖面</span><span>${esc(size)} · ${esc(condition)}</span></div><svg viewBox="0 0 1000 880" role="group" aria-label="循環回風經 DCC 處理後，在上方混合空間與 MAU 處理後的外氣混合，再通過 FFU 送入潔淨室；架高地板下回風返回兩側豎井"><defs><linearGradient id="section-room" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f3faf8"/><stop offset="1" stop-color="#fff"/></linearGradient><pattern id="section-floor" width="18" height="8" patternUnits="userSpaceOnUse"><rect width="18" height="8" fill="#dce8e3"/><path d="M3 4H12" stroke="#9ab5a7" stroke-width="2"/></pattern>${[['supply','#368b74'],['return','#7a9f95'],['exhaust','#c28c42'],['service','#7397b1']].map(([key,color])=>`<marker id="section-${key}-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="${color}"/></marker>`).join('')}</defs>
<!-- MAU unit: treated outdoor air joins return air downstream of DCC in the upper mixing plenum. -->
<text x="36" y="35" class="section-note">室外新鮮空氣</text>
<rect x="35" y="58" width="250" height="100" rx="6" fill="#edf5f1" stroke="#9cbbad" stroke-width="2"/><path d="M54 81V133M63 81V133M72 81V133M81 81V133" stroke="#7fa596" stroke-width="2"/>${fan(105,108)}${label('mau',202,99)}
<!-- The two return shafts open into the top supply plenum. -->
<rect x="170" y="210" width="660" height="110" fill="#e8f1ed" stroke="#aac3b7" stroke-width="2"/>
<rect x="170" y="320" width="660" height="330" fill="url(#section-room)" stroke="#a4bdb0" stroke-width="2"/>
<rect x="170" y="320" width="100" height="330" fill="#edf3f0" stroke="#a4bdb0" stroke-width="2"/><rect x="730" y="320" width="100" height="330" fill="#edf3f0" stroke="#a4bdb0" stroke-width="2"/>
<path d="M170 320V210H830V320M170 650H830" fill="none" stroke="#a4bdb0" stroke-width="2"/>
<path d="M285 134H345V260" fill="none" stroke="#a7c9bb" stroke-width="11" stroke-linejoin="round"/>${flow('M292 134H345V260')}
<text x="365" y="190" class="section-flow-note">外氣匯入</text>
<!-- DCC coils sit in the return air path on both sides. -->
${coil(190,305)}${coil(750,305)}${label('dcc',95,300)}<path d="M149 321H183" stroke="#8da59b" stroke-width="1.5"/>
<text x="868" y="330" text-anchor="start" class="section-equipment-note">DCC</text><path d="M817 321H851" stroke="#8da59b" stroke-width="1.5"/>
<!-- Separate the return arrow lane from the in-shaft labels. -->
${flow('M288 553V620H220V350','return')}${flow('M712 553V620H780V350','return')}${flow('M220 290V260H430','return')}${flow('M780 290V260H570','return')}
<text x="195" y="500" text-anchor="middle" class="section-shaft"><tspan x="195" dy="0">回</tspan><tspan x="195" dy="25">風</tspan><tspan x="195" dy="25">豎</tspan><tspan x="195" dy="25">井</tspan></text><text x="817" y="500" text-anchor="middle" class="section-shaft"><tspan x="817" dy="0">回</tspan><tspan x="817" dy="25">風</tspan><tspan x="817" dy="25">豎</tspan><tspan x="817" dy="25">井</tspan></text>
<!-- FFUs on the actual ceiling line; arrows start below the filters. -->
${label('ffu',500,240,'middle',35)}
${[300,410,520,630].map(x=>`<g><rect x="${x}" y="305" width="90" height="33" rx="3" fill="#fff" stroke="#609980" stroke-width="2"/>${fan(x+45,321)}<path d="M${x+8} 336H${x+82}" stroke="#609980" stroke-width="3"/></g>`).join('')}
${[345,455,565,675].map(x=>flow(`M${x} 352V404`)).join('')}
<text x="500" y="445" text-anchor="middle" class="section-room-title">潔淨製程區</text>
<!-- Process equipment and independent local exhaust. -->
<g fill="#f5efe0" stroke="#b99a65" stroke-width="2"><rect x="307" y="495" width="95" height="78"/><path d="M328 471H381V495H328Z"/><rect x="598" y="495" width="95" height="78"/><rect x="615" y="511" width="42" height="27" rx="2" fill="#fffdf6"/></g><g fill="#7d958b"><rect x="316" y="573" width="12" height="9"/><rect x="380" y="573" width="12" height="9"/><rect x="607" y="573" width="12" height="9"/><rect x="673" y="573" width="12" height="9"/></g>
${label('process',500,501)}
<path d="M675 480V462H710V420H762Q780 390 798 420H950V162" fill="none" stroke="#fff" stroke-width="18" stroke-linejoin="round"/><path d="M675 480V462H710V420H762Q780 390 798 420H950V162" fill="none" stroke="#ddc29c" stroke-width="10" stroke-linejoin="round"/>${flow('M850 420H950V172','exhaust')}<path d="M659 480H691L684 467H666Z" fill="#ecdec6" stroke="#c28c42" stroke-width="2"/>
<rect x="873" y="68" width="113" height="94" rx="5" fill="#fbf5ea" stroke="#c8aa79" stroke-width="2"/>${fan(930,115)}${label('exhaust',905,26)}<text x="978" y="260" class="section-note" text-anchor="middle" transform="rotate(-90 978 260)">製程排氣</text>
<!-- Raised floor: return arrows stay at the edges, text stays in the middle. -->
<rect x="270" y="580" width="460" height="13" fill="url(#section-floor)" stroke="#9bb4a6"/><rect x="270" y="593" width="460" height="57" fill="#e8f0ec" stroke="#a4bdb0"/>
<path d="M288 598V620H220M712 598V620H780" fill="none" stroke="#7a9f95" stroke-width="3"/>
<!-- Dashed lines denote functional utility connections, not mixed fluid piping. -->
<path d="M354 582V700H835M645 582V700H160${utilities.map(([, ,x])=>`M${x} 700V735`).join('')}" fill="none" stroke="#88a2b3" stroke-width="2" stroke-dasharray="6 5"/>
<text x="500" y="685" text-anchor="middle" class="section-note">製程公用系統</text>
${utilities.map(([id,name,x])=>{const item=byId.get(id);if(!item)return '';return `<g class="section-system section-utility" role="button" tabindex="0" data-select="${id}" aria-label="查看 ${esc(item.name)} 分析"><title>${esc(name)}：${esc(power(id))}；點選查看明細</title><rect class="section-utility-box" x="${x-96}" y="735" width="192" height="105" rx="6" fill="#f1f6f8" stroke="#89a6b8" stroke-width="2"/><text class="section-name" x="${x}" y="776" text-anchor="middle">${name}</text><text class="section-power" x="${x}" y="814" text-anchor="middle">${esc(power(id))}${item.partial?' *':''}</text></g>`;}).join('')}
</svg><div class="section-mobile-values"><h3>主要系統功率</h3><div class="section-support-links">${['mau','ffu','dcc','exhaust','process','cda','pcw','purewater','pv'].map(id=>{const item=byId.get(id);return item?`<button type="button" data-select="${id}" aria-label="查看 ${esc(item.name)} 分析"><span>${id==='purewater'?'UPW 純水':esc(item.name)}</span><strong>${esc(power(id))}${item.partial?' *':''}</strong></button>`:'';}).join('')}</div></div><div class="section-legend"><span><i class="supply"></i>MAU 外氣／FFU 送風</span><span><i class="return"></i>循環回風（經 DCC）</span><span><i class="exhaust"></i>製程排氣</span><span><i class="service"></i>公用系統連動</span></div><div class="section-support"><h3>其他用能系統</h3><div class="section-support-links">${support.map(([id,name])=>{const item=byId.get(id);return item?`<button type="button" data-select="${id}" aria-label="查看 ${esc(name)} 分析"><span>${esc(name)}</span><strong>${esc(power(id))}${item.partial?' *':''}</strong></button>`:'';}).join('')}</div></div><figcaption>功能剖面示意，非實際設備位置或 CFD 模擬結果。循環回風先經 DCC 處理，再於上方混合空間與 MAU 處理後的外氣混合，最後經 FFU 送入潔淨區。UPW 對應純水系統；圖中 FFU 數量僅作示意，功率連動目前輸入條件。${metrics.some(item=>item.partial)?' * 表示已計算元件小計。':''}</figcaption></figure>`;
}
return{render};
})();
if(typeof module!=='undefined')module.exports=OverviewSection;
