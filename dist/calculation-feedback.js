'use strict';
const CalculationFeedback=(()=>{
const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function collect(state,page){const issues=[],add=(where,reason,action)=>issues.push({where,reason,action}),missing=(value,label,where)=>{if(!positive(value))add(where,label+'尚未填寫或不是大於 0 的數值。','請填入大於 0 的'+label+'。');};
 for(const [key,label]of [['hours','運轉時數'],['tariff','電價'],['carbon','碳係數']])missing(state[key],label,'能源總覽 → 上方共用參數');
 if(page==='all'&&state.mauPlan){
  const r=MAU.calculate(state.mauPlan,state.cleanroomDimensions,state.exhaustPlan);
  if(r.partial&&r.knownCount>0&&r.missingComponents?.length){
   issues.push({where:'MAU → 元件耗能',reason:'MAU 目前僅計入 '+r.knownCount+'／'+r.componentCount+' 個元件的耗電量；尚未完成：'+r.missingComponents.join('、')+'。',action:'請至 MAU「元件耗能」補填相關資料，完成後會自動重新計算並同步能源總覽。',destination:'mau-coils',selector:'.coil-full-list'});
   issues.push(...MAUValidation.collect(state,page));
  }
 }
 if(['all','comparison','records'].includes(page))return issues;
 if(page==='dcc'){
  const p=state.dccPlan,r=DCC.calculate(p,state.cleanroomDimensions);
  if(!r.waterMethod&&r.area===null)add('能源總覽 → 潔淨室條件','DCC 面積無法計算。','請填寫大於 0 的長度與寬度。');
  if(r.thermal===null)add('DCC → 01 參數輸入',r.waterMethod?'水側冷負荷所需資料不完整，或出水溫度未高於進水溫度。':'尚未選擇顯熱負荷指數。',r.waterMethod?'請補填盤管進水溫度、出水溫度及實際循環總水量（L/s）；出水須高於進水，總水量須大於 0。':'請選擇 DCC 顯熱負荷指數（W/m²）。');
  if(!r.conditionReady)add('能源總覽 → 潔淨室條件','面積法缺少室內設計條件。','請選擇溫度與相對濕度。');
  if(!positive(r.dt))add('DCC → 01／02 盤管進出水溫度','供回水溫差無效。','請補填進、出水溫度；出水溫度須高於進水溫度。');
  if(p.flowBasis==='installed'&&!r.waterMethod&&(!positive(p.coilKW)||!positive(p.coilFlow)))add('DCC → 02 盤管選用','無法計算配置盤管總水量。','請填入大於 0 的單台盤管冷卻能力與單台額定水量。');
  for(const [key,label]of [['head','泵浦揚程（m）'],['pumpEff','泵浦效率（%）'],['motorEff','馬達效率（%）'],['duty','同時運轉泵數量（台）']])missing(p[key],label,'DCC → 02 PUMP 規格');
  if(r.pumpReady&&!r.flowAdequate)add('DCC → 02 泵浦設計水量','目前配置水量低於冷負荷所需水量。','請核對單台額定水量；或改選「依負荷與供回水溫差計算」作為水量基準。');
  if(r.pumpReady&&!finite(p.reserve))add('DCC → 02 馬達選型裕量','缺少馬達選型裕量，無法檢核容量。','請填入大於或等於 0 的馬達選型裕量（%）。');
  if(r.pumpReady&&finite(r.motorNeed)&&!r.motorAdequate){const need=EnergyNumbers.format(Math.ceil(r.motorNeed*100)/100,'kW');add('DCC → 02 馬達容量選擇',p.motorMode==='auto'&&r.motorSelected===null?'每台馬達需求約 '+need+' kW，超出自動選型最高 1,000.00 kW，因此「每台配置馬達容量」為空白。':'所填馬達容量不足或缺少容量資料。','請核對水量與運轉泵數；或切換「手動輸入配置馬達容量」，填入每台不低於 '+need+' kW 的容量。03 可已有功率估算，但 04 比較與總覽納入仍須通過此檢核。');}
  const b=state.dccResult;
  if(b?.reference==='project'){missing(b.coefficient,'基準冷源用電係數（kW/RT）','DCC → 04 Baseline');if(!finite(b.pump)||b.pump<0)add('DCC → 04 Baseline','缺少有效的基準運轉泵浦合計輸入功率。','請填入基準泵浦功率（kWe，須大於或等於 0）；來源說明為選填。');}
  const curve=DCCCurve.model(p,state.cleanroomDimensions);if(!curve.ready)add('DCC → 02／05 盤管曲線',curve.error||'盤管曲線所需參考條件不完整。','請核對單台盤管能力、額定水量、單台風量與進風乾球、進水溫度；補齊後再調整 05 試算條件。');
 }else if(page==='ffu'){
  const p=FFU.linkOverview(state),r=FFU.calculate(p),m=FFU.summary(state),v=FFU.ventilation(state,r);
  if(!(r.area>0))add('能源總覽 → 潔淨室條件','缺少面積，無法算出 FFU 台數。','請填寫長度與寬度。');
  if(m.unitW===null)add('FFU → 02 選擇 FFU','缺少可用單台輸入功率。','請依風機型錄填入型錄額定功耗（W／台）；VA 不能直接作為 W 使用。');
  if(v.volume===null||v.volume<=0)add('能源總覽 → 潔淨室條件','體積無效，ACH 無法計算。','請補填大於 0 的長、寬、高。');
  if(v.current.unitQ===null)add('FFU → 02／04','缺少可用單台風量，ACH 無法計算。','無曲線時請補填額定／量測單台風量（CMH）；使用曲線時請補齊曲線與系統阻抗、有效轉速。');
  if(p.calculationMode!=='estimate'&&!r.curveData)add('FFU → 04 節能分析','此型號沒有可用風機曲線，無法進行操作點與 Baseline 節能比較。','請匯入對應型號的原廠風量、壓力與功率曲線，或改選有曲線的型號；已有額定功耗時仍可顯示估算耗電。');
  else if(r.operating?.error)add('FFU → 04 節能分析',r.operating.error,'請核對轉速／風量是否位於曲線範圍內，並補填有效系統阻抗與曲線功率資料。');
 }else if(page==='cda'||page==='pv'){
  const r=CDA.calculate(state.cdaPlan,state.cleanroomDimensions);for(const error of r.errors||[])add(error.includes('每 1 HP')?'CDA → 01 參數輸入':'能源總覽 → 潔淨室條件',error.includes('每 1 HP')?'CDA 面積換算係數未完成。':page==='pv'?'PV 依 CDA 面積換算馬力，目前潔淨室面積未完成。':'CDA 缺少有效潔淨室面積。',error);
  if(page==='pv'){const m=PV.model(state),p=m.p;if(!m.baseReady&&m.semiMode){if(!finite(p.flow))add('PV → 03 Baseline','缺少基準真空流量。','請填入真空流量（m³/h）。');missing(p.ecf,'Baseline ECF（kWh/m³）','PV → 03 Baseline');}}
 }else if(page==='pcw'){
  const r=PCW.model(state);for(const error of r.errors)add(error.includes('泵浦設定')?'PCW → 01 泵浦設定':'PCW → 01 需求噸數',error,error.includes('泵浦設定')?'請補填 PCW 泵浦實際水量、揚程、轉速與泵浦馬達總效率。':'請至 DCC → 01 完成冷負荷計算；PCW 需求噸數＝DCC 需求噸數 × 0.2。');
 }else if(page==='exhaust'){
  const r=Exhaust.calculate(state);if(r.flow===null)add('能源總覽／排氣 → 01','缺少排氣風量計算資料。','請補填潔淨室長、寬、高，並在排氣頁填入有效 ACH。');if(!r.splitReady)add('排氣 → 01 支路設定','各支路風量分配比例未合計為 100%。','請調整一般、酸性、鹼性與有機排氣的分配比例，使合計為 100%。');
  for(const b of r.branches||[])if(b.power===null)add('排氣 → 01 '+(b.name||'支路'),'此支路功率無法計算。','請補齊有效風量分配、風機全壓、效率（大於 0 且不超過 100%）及處理設備功率。');
 }else if(page==='mau'||page.startsWith('mau-')){
  for(const x of issues){const pair=[['hours','運轉時數'],['tariff','電價'],['carbon','碳係數']].find(([,label])=>x.reason.startsWith(label));if(pair){x.field=pair[1];x.destination='all';x.selector='#'+pair[0];}}issues.push(...MAUValidation.collect(state,page));
 }else if(page==='process'){
  for(const error of ProcessEnergy.model(state).errors)add('製程機台 → 01 參數輸入','製程機台參數未完成或不符合範圍。',error);
 }
 if(['cda','pcw','pv'].includes(page)){
  const model=page==='cda'?CDA.compare(state):page==='pcw'?PCW.model(state):PV.model(state),p=model.p;
  if(page==='cda'&&!model.baselineReady&&p.reference==='project'||page==='pv'&&!model.baseReady&&!model.semiMode||page==='pcw'&&!model.base&&p.baselineMode==='measured'){
   if(!(p.source||'').trim())add(page.toUpperCase()+' → Baseline','數值基準缺少資料來源。','請填寫核定設計或同工況量測資料來源。');
   const power=page==='cda'?p.power:p.baseline;if(!positive(power))add(page.toUpperCase()+' → Baseline','缺少有效的基準功率。','請填入大於 0 的基準合計平均輸入功率（kW）。');
   if(!p.matched)add(page.toUpperCase()+' → Baseline','尚未確認基準與現有狀態屬於相同工況。','請核對比較條件，並勾選同工況確認；變更輸入後須重新確認。');
  }
  if(page==='pcw'&&p.baselineMode==='ecf'&&!finite(p.ecf))add('PCW → Baseline','缺少基準 ECF，無法計算基準耗電。','請填入 PCW ECF（kWh/m³）與適用範圍說明。');
 }
 return issues;
}
function place(){const panel=document.getElementById('calculation-feedback'),cards=document.getElementById('kpis');if(panel&&cards)cards.after(panel);}
function render(state,page){document.getElementById('calculation-feedback')?.remove();if(page==='records')return;const issues=collect(state,page);if(!issues.length)return;const panel=document.createElement('section');panel.id='calculation-feedback';panel.className='calculation-error-panel';panel.setAttribute('aria-label','計算檢核與補填資訊');panel.setAttribute('role','status');panel.innerHTML='<h2>計算檢核：請修正或補填以下資訊</h2><ul>'+issues.map(x=>'<li><b>'+esc(x.where)+'</b>'+(x.field?'<p>欄位：'+esc(x.field)+'</p>':'')+'<p>原因：'+esc(x.reason)+'</p><p>處理方式：'+esc(x.action)+'</p>'+(x.destination?'<button type="button" class="textbtn" data-select="'+esc(x.destination)+'" data-feedback-target="'+esc(x.selector||'')+'">前往補填 ↗</button>':'')+'</li>').join('')+'</ul>';panel.addEventListener('click',e=>{const b=e.target.closest('[data-feedback-target]');if(!b)return;const selector=b.dataset.feedbackTarget;setTimeout(()=>{const target=selector&&document.querySelector(selector);if(target){target.scrollIntoView({block:'center'});target.focus();}});});document.getElementById('kpis').after(panel);}
return {collect,render,place};})();
