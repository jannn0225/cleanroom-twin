const EnergyNumbers=(()=>{
const totalUnit=/(?:^|[\s（(])(?:kWh|[kt]g?CO[₂2]e|tCO[₂2]e)(?=$|[\s）)])/;
const powerUnit=/(?:^|[\s（(])kW(?:e|th)?(?=$|[\s）)]|\/台)/;
function format(value,unit,digits=2){if(typeof value!=='number'||!Number.isFinite(value))return '—';const power=powerUnit.test(unit),energy=totalUnit.test(unit);const places=power?2:energy?0:digits;return (Object.is(value,-0)?0:value).toLocaleString('zh-TW',{minimumFractionDigits:power?2:0,maximumFractionDigits:places});}
function exportRows(rows){let columns=[];return rows.map(row=>{
 if(row.length>2&&row.every(v=>typeof v==='string'))columns=row;
 return row.map((value,index)=>{if(typeof value!=='number'||!Number.isFinite(value))return value;const label=row.length===2&&index===1?String(row[0]):row.length>2&&columns.length===row.length?String(columns[index]):'';if(powerUnit.test(label))return value.toLocaleString('en-US',{useGrouping:false,minimumFractionDigits:2,maximumFractionDigits:2});if(totalUnit.test(label))return Number(value.toLocaleString('en-US',{useGrouping:false,maximumFractionDigits:0}))||0;return value;});
});}
return {exportRows,format};})();
if(typeof module!=='undefined')module.exports=EnergyNumbers;
