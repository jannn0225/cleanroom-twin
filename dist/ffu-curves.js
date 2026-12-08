'use strict';
// Manufacturer data only. No generated example points are shipped in the catalog.
const FFUCurves=(()=>{
const sources={
'4x4':{url:'https://www.topwell-pes.com.tw/catalog/clean_room_fan_filter_unit2025.pdf',label:'TOPWELL 2025 官方型錄',note:'已核對產品頁與 2025 型錄，未取得此型號完整的 RPM–Q–Pa–W 曲線點表。'},
'2x4':{url:'https://www.topwell-pes.com.tw/catalog/clean_room_fan_filter_unit2025.pdf',label:'TOPWELL 2025 官方型錄',note:'已核對產品頁與 2025 型錄，未取得此型號完整的 RPM–Q–Pa–W 曲線點表。'},
'airtech-td30':{url:'https://www.air-tech.com.tw/webls-zh-tw/product-Cleanroom-Fan-Filter-Unit-(FFU)-pro-02-17.html',label:'富泰 TD-30E 官方規格與手冊',note:'官方公開 30 CMM、160 W 額定點，未列對應 RPM 與完整性能曲線，不能用單點拼成曲線。'},
'airtech18':{url:'https://www.air-tech.com.tw/proimages/E-catalog/20210812-ffu-DM-A4_ch.pdf',label:'富泰 TD18E 官方型錄',note:'官方列最大風量 18 CMM 及 160 VA；未取得完整性能曲線，VA 也不能直接當作 W。'}
};
for(const id of ['aaf4','aaf2'])sources[id]={url:'https://res.cloudinary.com/aafintl-dev/image/upload/v1719843662/AstroFan_EC_FFU_AFP-CS-113J.pdf',label:'AAF 美國版 AFP-CS-113J 官方資料表',note:'有指定濾網／電壓的額定功率表，但未取得此型號多轉速風機全壓／輸入功率曲線。濾網壓損圖不等於風機曲線。'};
for(const id of ['aaf-4x4','aaf-2x4','aaf-2x2'])sources[id]={url:'https://aafasia.com/wp-content/uploads/2022/07/AstroFan-FFU-EC_2022.pdf',label:'AAF 亞洲版 AstroFan EC 官方型錄',note:'型錄公開尺寸及額定風量；未取得此型號完整的 RPM–Q–Pa–W 曲線。不可混用美國版或不同濾網數據。'};
const official={...(typeof MAYAIR_DATA==='undefined'?{}:MAYAIR_DATA),...(typeof TOPWELL_DATA==='undefined'?{}:TOPWELL_DATA)};
// Project-authorized equivalence: standard TOPWELL units use the matching 2016.12 curves.
const productCurveLinks={'4x4':'topwell-dc-1200x1200-2016','2x4':'topwell-dc-1200x600-2016'};
for(const [id,curveId] of Object.entries(productCurveLinks)){const d=official[curveId];if(d)official[id]={...d,linkedCurveId:curveId,assignmentNote:`依本專案指定，${id==='4x4'?'4×4 標準型 DC FFU 對應 DC FFU 1200×1200':'2×4 標準型 DC FFU 對應 DC FFU 1200×600'}，套用 2016.12 型錄曲線。`,conditions:d.conditions+'；本專案依使用者指定視為相同產品並套用此曲線。'};}
for(const [id,d] of Object.entries(official))sources[id]={url:d.sourceUrl,label:d.catalogVersion?'奇立 TOPWELL 提供型錄 · '+d.catalogVersion:'MayAir 官方型錄 · 第 13 頁原圖',note:d.method};
const error=message=>({error:message});
function parse(text){
 const lines=String(text).replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(l=>l.trim());
 if(lines[0]&&/^rpm\s*[,;\t ]/i.test(lines[0]))lines.shift();
 if(lines.length<4||lines.length>2000)throw Error('曲線需至少 4 列，最多 2000 列；至少兩個轉速，每個轉速至少兩個點。');
 const groups=new Map();for(const line of lines){const row=line.trim().split(/[,，;\s]+/).map(Number);if(row.length!==4||row.some(v=>!Number.isFinite(v))||row[0]<=0||row[0]>100000||row[1]<0||row[1]>100000||row[2]<0||row[2]>100000||row[3]<=0||row[3]>1000000||row[1]/60*row[2]/row[3]>1.000001)throw Error('每列須為 RPM,風量CMM,全壓Pa,整機輸入電功率W；請核對數值與單位（效率不能超過100%）。');
 const [rpm,q,dp,w]=row;if(!groups.has(rpm))groups.set(rpm,[]);groups.get(rpm).push([q,dp,w]);}
 const curves=[...groups].sort((a,b)=>a[0]-b[0]).map(([rpm,points])=>{points.sort((a,b)=>a[0]-b[0]);if(points.length<2||points.some((p,i)=>i&&(p[0]<=points[i-1][0]||p[1]>points[i-1][1])))throw Error('每個轉速至少兩個點，風量須唯一且遞增，全壓不遞增；請使用穩定工作區段。');return{rpm,points};});
 if(curves.length<2)throw Error('請提供至少兩個實測轉速，才能計算變速或反算轉速。');return curves;
}
function data(id,v){if(v.vendorCsv?.trim()&&v.vendorSource?.trim()&&v.vendorConditions?.trim()){try{return{curves:parse(v.vendorCsv),source:v.vendorSource,conditions:v.vendorConditions,origin:'user'};}catch{return null;}}return official[id]??null;}
const near=(a,b)=>Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(a),Math.abs(b));
function atQ(c,q){if(q<c.points[0][0]-1e-7||q>c.points.at(-1)[0]+1e-7)return null;for(let i=1;i<c.points.length;i++){const a=c.points[i-1],b=c.points[i];if(q>=a[0]-1e-7&&q<=b[0]+1e-7){const t=Math.max(0,Math.min(1,(q-a[0])/(b[0]-a[0])));return{dp:a[1]+t*(b[1]-a[1]),w:a[2]+t*(b[2]-a[2])};}}return null;}
function bracket(d,n){const exact=d.curves.find(c=>near(c.rpm,n));if(exact)return[exact,exact];for(let i=1;i<d.curves.length;i++)if(n>d.curves[i-1].rpm&&n<d.curves[i].rpm)return[d.curves[i-1],d.curves[i]];return null;}
function point(d,n,q){const pair=bracket(d,n);if(!pair)return null;const [a,b]=pair,A=atQ(a,q),B=atQ(b,q);if(!A||!B)return null;const t=a===b?0:(n-a.rpm)/(b.rpm-a.rpm),dp=A.dp+t*(B.dp-A.dp),w=A.w+t*(B.w-A.w);return{rpm:n,q,dp,w,eff:q/60*dp/w*100};}
function solve(d,base,p){
 if(!base||base.dp<=0)return error('目前轉速與風量不在曲線範圍內，或基準全壓為零；請核對目前工況。');
 if(!['constant','quadratic'].includes(p.pressureModel))return error('請選擇調整後的系統壓力條件，才能模擬節電工作點。');
 const required=q=>p.pressureModel==='constant'?base.dp:base.dp*(q/base.q)**2;
 if(p.control==='reduction'){
  if(typeof p.reduction!=='number'||p.reduction<0||p.reduction>=100)return error('請輸入 0 至 99.9% 的風量降低比例。');const q=base.q*(1-p.reduction/100),dp=required(q);const roots=[];
  for(let i=1;i<d.curves.length;i++){const a=d.curves[i-1],b=d.curves[i],A=atQ(a,q),B=atQ(b,q);if(!A||!B)continue;const lo=Math.min(A.dp,B.dp),hi=Math.max(A.dp,B.dp);if(dp<lo-1e-7||dp>hi+1e-7)continue;if(near(A.dp,B.dp)){if(near(dp,A.dp))return error('此風量下有多個可行轉速，曲線不足以唯一決定工作點。');continue;}const n=a.rpm+(b.rpm-a.rpm)*(dp-A.dp)/(B.dp-A.dp);roots.push(point(d,n,q));}
  const unique=roots.filter((x,i)=>x&&roots.findIndex(y=>y&&near(x.rpm,y.rpm))===i);return unique.length===1?unique[0]:error(unique.length?'存在多個可行工作點，請提供更完整曲線。':'目標風量／壓力超出已提供曲線範圍，不進行外插或三次方補值。');
 }
 if(!(p.rpm>0))return error('請輸入調整後轉速。');const pair=bracket(d,p.rpm);if(!pair)return error('目標轉速超出已提供的曲線範圍，不進行外插。');const [a,b]=pair,lo=Math.max(a.points[0][0],b.points[0][0]),hi=Math.min(a.points.at(-1)[0],b.points.at(-1)[0]);if(!(hi>lo))return error('兩個轉速曲線的風量範圍沒有重疊，無法內插。');
 const gap=q=>point(d,p.rpm,q).dp-required(q);if(gap(lo)<-1e-7||gap(hi)>1e-7)return error('目標轉速與系統阻力的交點不在曲線範圍內，不進行外插。');let L=lo,H=hi;for(let i=0;i<70;i++){const mid=(L+H)/2;if(gap(mid)>0)L=mid;else H=mid;}return point(d,p.rpm,(L+H)/2);
}
return{sources,official,parse,data,point,solve};
})();
