'use strict';
const ProjectData=(()=>{
const marker='CLEANROOM_PROJECT_DATA_V1';
function exportRow(state){return [marker,JSON.stringify({format:'cleanroom-project',version:1,state})];}
function parseCSV(text){const rows=[];let row=[],cell='',quoted=false,closed=false;const input=text.replace(/^\uFEFF/,'');for(let i=0;i<input.length;i++){const c=input[i];if(quoted){if(c==='"'){if(input[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}if(c==='"'){if(cell||closed)throw Error('CSV 引號格式不正確。');quoted=true;}else if(c===','){row.push(cell);cell='';closed=false;}else if(c==='\r'||c==='\n'){if(c==='\r'&&input[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';closed=false;}else{if(closed)throw Error('CSV 引號後出現無效字元。');cell+=c;}}if(quoted)throw Error('CSV 引號未完整結束。');if(cell||row.length||closed){row.push(cell);rows.push(row);}return rows;}
function inspect(value,depth=0){if(depth>30)throw Error('資料層級過深。');if(value===null||typeof value==='boolean')return;if(typeof value==='number'){if(!Number.isFinite(value))throw Error('資料含無效數字。');return;}if(typeof value==='string'){if(value.length>500000)throw Error('資料文字過長。');return;}if(typeof value!=='object')throw Error('資料格式不正確。');for(const [key,v] of Object.entries(value)){if(['__proto__','prototype','constructor'].includes(key))throw Error('資料含不支援的欄位。');inspect(v,depth+1);}}
function parse(text){let envelope;try{const clean=text.replace(/^\uFEFF/,'').trim();if(clean.startsWith('{'))envelope=JSON.parse(clean);else{const matches=parseCSV(clean).filter(r=>r[0]===marker);if(matches.length!==1||matches[0].length!==2)throw Error('請選擇新版「匯出分析 CSV」產生的檔案；舊版報表或一般 CSV 缺少完整專案參數，無法還原。');envelope=JSON.parse(matches[0][1]);}}catch(e){if(e instanceof SyntaxError)throw Error('檔案內容不是有效的專案資料。');throw e;}inspect(envelope);if(envelope?.format!=='cleanroom-project'||envelope.version!==1||!envelope.state||Array.isArray(envelope.state)||typeof envelope.state!=='object')throw Error('不支援此專案檔格式或版本。');return envelope.state;}
const sections=[['ffu','FFU'],['dcc','DCC'],['mau','MAU'],['process','製程機台'],['cda','CDA'],['pcw','PCW'],['exhaust','排氣系統'],['pv','PV'],['purewater','純水'],['wastewater','廢水'],['lighting','照明設備'],['office','Office'],['specialgas','特殊氣體'],['specialchemical','特殊化學']];
const systemMarker='CLEANROOM_SYSTEM_DATA_V1';
const planKeys={ffu:['ffuPlan'],dcc:['dccPlan','dccResult'],mau:['mauPlan'],process:[],cda:['cdaPlan'],pcw:['pcwPlan'],exhaust:['exhaustPlan'],pv:['pvPlan'],purewater:[],wastewater:[],lighting:[],office:[],specialgas:[],specialchemical:[]};
const clone=v=>JSON.parse(JSON.stringify(v));
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
function pickSystem(state,id){
 if(!Object.hasOwn(planKeys,id))throw Error('不支援此系統。');
 const patch={};for(const key of [...planKeys[id],id+'Period'])if(Object.hasOwn(state,key))patch[key]=clone(state[key]);
 for(const key of ['params','savings','confirmed'])if(state[key]&&Object.hasOwn(state[key],id))patch[key]={[id]:clone(state[key][id])};
 return patch;
}
function mergeSystem(current,patch,id){
 const next=clone(current),picked=pickSystem(patch,id);
 for(const [key,value]of Object.entries(picked)){if(['params','savings','confirmed'].includes(key))next[key]={...(next[key]||{}),...value};else next[key]=value;}
 // These fields belong to the shared overview, even though legacy storage nests them in plans.
 if(id==='ffu')for(const key of ['grade','length','width','area','areaMode']){if(Object.hasOwn(current.ffuPlan||{},key))next.ffuPlan[key]=clone(current.ffuPlan[key]);else delete next.ffuPlan[key];}
 if(id==='dcc')for(const key of ['temperature','rh','condition']){if(Object.hasOwn(current.dccPlan||{},key))next.dccPlan[key]=clone(current.dccPlan[key]);else delete next.dccPlan[key];}
 return next;
}
function parseSystem(text,id){
 let envelope;const clean=text.replace(/^\uFEFF/,'').trim();
 try{if(clean.startsWith('{'))envelope=JSON.parse(clean);else{const matches=parseCSV(clean).filter(r=>[marker,systemMarker].includes(r[0]));if(matches.length!==1||matches[0].length!==2)throw Error('請使用本網站匯出的系統 CSV 或新版分析 CSV。');envelope=JSON.parse(matches[0][1]);}}catch(e){if(e instanceof SyntaxError)throw Error('檔案內容不是有效的系統資料。');throw e;}
 inspect(envelope);
 if(envelope.version!==1||!record(envelope.state)||!['cleanroom-system','cleanroom-project'].includes(envelope.format))throw Error('不支援此資料格式或版本。');
 if(envelope.format==='cleanroom-system'&&envelope.system!==id&&!(typeof AdditionalSystems!=='undefined'&&AdditionalSystems.legacyGroups[envelope.system]?.includes(id)))throw Error('檔案屬於 '+(sections.find(([key])=>key===envelope.system)?.[1]||'其他系統')+'，請選擇對應的上傳區。');
 const state=clone(envelope.state);if(typeof AdditionalSystems!=='undefined')AdditionalSystems.ensure(state);
 if(!record(state.params?.[id])||!Object.hasOwn(state.savings||{},id)||!planKeys[id].every(key=>record(state[key])))throw Error('檔案缺少 '+sections.find(([key])=>key===id)[1]+' 完整參數。');
 return pickSystem(state,id);
}
function prepareSystems(current,imports,normalize){
 if(!imports.length)throw Error('請先選擇至少一個系統檔案。');
 let next=clone(current);const seen=new Set();
 for(const {id,patch}of imports){if(seen.has(id))throw Error('同一系統不可重複匯入。');seen.add(id);const candidate=mergeSystem(next,patch,id),normalized=normalize(candidate);next=mergeSystem(next,pickSystem(normalized,id),id);}
 return next;
}
function systemCSV(state,id){const patch=pickSystem(state,id),rows=[['10. 孿生潔淨室 — '+sections.find(([key])=>key===id)[1]+' 系統資料'],['說明','請在對應系統選檔區匯入；共用條件沿用能源總覽。'],[systemMarker,JSON.stringify({format:'cleanroom-system',version:1,system:id,state:patch})]];return '\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');}
function bind(getState,normalize,apply){
 const dialog=document.getElementById('import-dialog'),grid=document.getElementById('import-system-files'),message=document.getElementById('import-message'),submit=document.getElementById('apply-import');
 const files=new Map();let session=0,mode='systems',full=null;const fullInput=document.getElementById('import-all-file'),fullStatus=document.getElementById('import-all-status');
 grid.innerHTML=sections.map(([id,label])=>`<section class="system-import-card"><div class="system-import-head"><h3>${label}</h3><button type="button" class="textbtn" data-export-system="${id}" aria-label="匯出 ${label} 系統 CSV">匯出本系統 CSV</button></div><label for="import-file-${id}">${label} 資料檔</label><input id="import-file-${id}" data-import-system="${id}" type="file" accept=".csv,text/csv"><p class="fine" id="import-status-${id}" role="status">尚未選擇檔案</p><button type="button" class="textbtn clear-system-import" data-clear-system="${id}" aria-label="清除 ${label} 選檔">清除選檔</button></section>`).join('');
 function update(){if(mode==='all'){submit.disabled=!full?.state;message.textContent=full?.state?'完整專案已準備好；按下「匯入並套用」後取代全部專案參數。':full?'請修正讀取中或格式錯誤的完整專案檔案。':'請選擇本網站匯出的完整分析 CSV。';return;}const entries=[...files.values()],ready=entries.filter(x=>x.patch),invalid=entries.some(x=>!x.patch);submit.disabled=!ready.length||invalid;message.textContent=!entries.length?'請依系統選擇檔案，可一次匯入多個系統。':invalid?'請修正讀取中或格式錯誤的檔案，或清除該系統的選檔。':`已準備 ${ready.length} 個系統：${ready.map(x=>sections.find(([id])=>id===x.id)[1]).join('、')}。按下「匯入並套用」後更新對應頁面。`;}
 function resetSelection(){session++;files.clear();full=null;fullInput.value='';fullStatus.textContent='尚未選擇檔案';for(const input of grid.querySelectorAll('input'))input.value='';for(const [id]of sections)document.getElementById('import-status-'+id).textContent='尚未選擇檔案';update();}
 document.getElementById('import').onclick=()=>{resetSelection();dialog.showModal();};
 dialog.addEventListener('change',e=>{if(e.target.name!=='import-mode')return;mode=e.target.value==='all'?'all':'systems';document.getElementById('import-all-panel').hidden=mode!=='all';document.getElementById('import-systems-panel').hidden=mode==='all';resetSelection();});
 document.getElementById('clear-all-import').onclick=()=>{session++;full=null;fullInput.value='';fullStatus.textContent='尚未選擇檔案';update();};
 fullInput.addEventListener('change',async()=>{const chosen=fullInput.files[0],request=++session,entry={};full=chosen?entry:null;fullStatus.textContent=chosen?'讀取中…':'尚未選擇檔案';update();if(!chosen)return;try{if(chosen.size>5*1024*1024)throw Error('檔案不可超過 5 MB。');const text=await chosen.text();if(request!==session||full!==entry)return;entry.state=normalize(parse(text));fullStatus.textContent=`已讀取 ${chosen.name}，包含完整專案與十四個系統參數。`;}catch(e){if(request!==session||full!==entry)return;fullStatus.textContent=e.message||'讀取失敗，請重新選擇。';}update();});
 document.getElementById('cancel-import').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{session++;files.clear();full=null;});
 grid.addEventListener('click',e=>{const clearId=e.target.closest('[data-clear-system]')?.dataset.clearSystem;if(clearId){files.delete(clearId);document.getElementById('import-file-'+clearId).value='';document.getElementById('import-status-'+clearId).textContent='尚未選擇檔案';update();return;}const id=e.target.closest('[data-export-system]')?.dataset.exportSystem;if(!id)return;const url=URL.createObjectURL(new Blob([systemCSV(getState(),id)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`cleanroom-${id}-data.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 grid.addEventListener('change',async e=>{const input=e.target,id=input.dataset.importSystem;if(!id)return;const status=document.getElementById('import-status-'+id),chosen=input.files[0];if(!chosen){files.delete(id);status.textContent='尚未選擇檔案';update();return;}const entry={id},request=session;files.set(id,entry);status.textContent='讀取中…';update();try{if(chosen.size>5*1024*1024)throw Error('每個檔案不可超過 5 MB。');const text=await chosen.text();if(request!==session||files.get(id)!==entry)return;const patch=parseSystem(text,id);prepareSystems(getState(),[{id,patch}],normalize);entry.patch=patch;status.textContent=`已讀取 ${chosen.name}，待套用至 ${sections.find(([key])=>key===id)[1]}。`;}catch(e){if(request!==session||files.get(id)!==entry)return;status.textContent=e.message||'讀取失敗，請重新選擇。';}update();});
 submit.onclick=()=>{if(submit.disabled)return;try{if(mode==='all'){if(!full?.state)return;apply(full.state,sections.map(([id])=>id));dialog.close();return;}const imports=[...files.values()];apply(prepareSystems(getState(),imports,normalize),imports.map(x=>x.id));dialog.close();}catch(e){message.textContent=e.message||'無法套用資料，目前設定未變更。';}};
}
return {exportRow,parseCSV,parse,bind,pickSystem,parseSystem,mergeSystem,prepareSystems,systemCSV,sections};
})();
if(typeof module!=='undefined')module.exports=ProjectData;
