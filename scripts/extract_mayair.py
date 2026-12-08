"""Rebuild catalog readings: python scripts/extract_mayair.py /path/to/official.pdf
Requires PyMuPDF; run from repository root. The source hash must match the recorded catalog.
"""
import fitz,math,json,hashlib,sys
from pathlib import Path
source_path=Path(sys.argv[1]);
expected=json.loads(Path('tests/mayair-provenance.json').read_text())['sha256'];
assert hashlib.sha256(source_path.read_bytes()).hexdigest()==expected, 'Different PDF revision: recalibrate the vector paths before use.'
p=fitz.open(source_path);page=p[13];draw=page.get_drawings()
def chains(idx):
 parts=[];c=[]
 for it in draw[idx]['items']:
  if it[0]!='l':continue
  a,b=it[1:];a=(a.x,a.y);b=(b.x,b.y)
  if c and abs(a[0]-c[-1][0])+abs(a[1]-c[-1][1])>.01:parts.append(c);c=[]
  if not c:c=[a]
  c.append(b)
 if c:parts.append(c)
 return [sorted(c) for c in parts if len(c)>5]
def interp(pts,x):
 for a,b in zip(pts,pts[1:]):
  if a[0]<=x<=b[0]:return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])
 raise ValueError(x)
configs=[dict(id='mayair-f24el',title='F-24EL',crop=(65,407,259,578),origin=92.3844,xpercmh=(218.311-92.3844)/2000,yzero=543.915,y300=419.218,pmax=300,wmax=160,ns=[1000,1150,1300,1500],ps=[chains(344)[0],*chains(342)],ws=list(reversed(chains(345)))),dict(id='mayair-f34em',title='F-34EM',crop=(333,407,527,578),origin=361.074,xpercmh=(502.433-361.074)/3000,yzero=544.383,y300=414.374,pmax=500,wmax=300,ns=[800,1000,1150,1300,1500],ps=[chains(956)[0],chains(958)[0],chains(956)[1],chains(956)[2],chains(956)[3]],ws=list(reversed(chains(959)))),dict(id='mayair-f44eh',title='F-44EH',crop=(65,583,260,756),origin=92.8957,xpercmh=(234.813-92.8957)/4000,yzero=721.220,y300=591.410,pmax=500,wmax=400,ns=[900,1000,1100,1200,1300],ps=[*reversed(chains(127)),chains(125)[0],chains(123)[0]],ws=list(reversed(chains(949))))]
out={};provenance=[]
for c in configs:
 curves=[]
 for n,P,W in zip(c['ns'],c['ps'],c['ws']):
  # Use the descending branch after its peak pressure; require overlapping drawn power data.
  peak=min(range(len(P)),key=lambda i:P[i][1]);P=P[peak:]
  low=max(P[0][0],W[0][0]);high=min(P[-1][0],W[-1][0]);qlo=(low-c['origin'])/c['xpercmh'];qhi=(high-c['origin'])/c['xpercmh'];qs=[qlo]+list(range(math.ceil(qlo/50)*50,math.floor(qhi/50)*50+1,50))+[qhi];points=[]
  for cmh in sorted(set(qs)):
   x=c['origin']+cmh*c['xpercmh'];x=min(high,max(low,x));dp=(c['yzero']-interp(P,x))/(c['yzero']-c['y300'])*c['pmax'];w=(c['yzero']-interp(W,x))/(c['yzero']-c['y300'])*c['wmax']
   if dp<15:continue
   q=round(cmh/60,5);dp=round(dp,2);w=round(w,2);assert 0<q/60*dp/w<1
   assert not points or dp<=points[-1][1]+.05,(c['id'],n,dp,points[-1])
   points.append([q,dp,w])
  assert len(points)>=2
  curves.append(dict(rpm=n,points=points))
  print(c['title'],n,'CMM',points[0][0],points[-1][0],'Pa',points[0][1],points[-1][1],'W',points[0][2],points[-1][2])
 page.get_pixmap(matrix=fitz.Matrix(4,4),clip=fitz.Rect(*c['crop'])).save('dist/assets/mayair/'+c['id']+'.png')
 out[c['id']]=dict(curves=curves,source='MayAir 2024 官方 FFU 型錄，頁碼 13（PDF 第 14 頁）',conditions='型錄 '+c['title']+' 曲線；壓力為 Total Static Pressure（全靜壓），功率為 Power W。濾網初阻曲線標示厚度 70 mm；請另核對現場濾網／供電條件。',origin='catalog',pressureLabel='風機全靜壓',efficiencyLabel='整機靜壓效率（換算）',image='assets/mayair/'+c['id']+'.png',sourceUrl='https://mayairgroup.com/wp-content/uploads/2024/07/Fan-Filter-Brochure-INTLM-B-FFU-U-E-V1-R1-2403-3.pdf#page=14',method='由官方 PDF 的黑色壓力線與藍色功率線讀取向量座標，CMH ÷ 60 換算 CMM；每 50 CMH 取樣。僅保留兩條曲線共同涵蓋的穩定遞減區段、且全靜壓 ≥ 15 Pa。圖面讀值與內插均為約值，並非原廠數值測試表。',referenceExample={'rpm':1300 if c['id']=='mayair-f24el' else 1150 if c['id']=='mayair-f34em' else 1100,'q':18 if c['id']=='mayair-f24el' else 25 if c['id']=='mayair-f34em' else 30})
 # Preserve pressure and power independently for point queries outside their common domain.
 lookup=[]
 for n,P,W in zip(c['ns'],c['ps'],c['ws']):
  P=P[min(range(len(P)),key=lambda i:P[i][1]):]
  channels={}
  for name,line,scale in [('dp',P,c['pmax']),('w',W,c['wmax'])]:
   low=line[0][0];high=line[-1][0];qlo=(low-c['origin'])/c['xpercmh'];qhi=(high-c['origin'])/c['xpercmh']
   qs=sorted(set([qlo,qhi]+list(range(math.ceil(qlo/25)*25,math.floor(qhi/25)*25+1,25))))
   channels[name]=[[round(q/60,6),round(max(0,(c['yzero']-interp(line,min(high,max(low,c['origin']+q*c['xpercmh']))))/(c['yzero']-c['y300'])*scale),3)] for q in qs if q>=0]
  lookup.append(dict(rpm=n,**channels))
 axisCMH=2250 if c['id']=='mayair-f24el' else 3000 if c['id']=='mayair-f34em' else 4000
 out[c['id']]['lookupCurves']=lookup
 out[c['id']]['imageAxis']={'width':(c['crop'][2]-c['crop'][0])*4,'height':(c['crop'][3]-c['crop'][1])*4,'left':(c['origin']-c['crop'][0])*4,'right':(c['origin']+axisCMH*c['xpercmh']-c['crop'][0])*4,'top':(c['y300']-c['crop'][1])*4,'bottom':(c['yzero']-c['crop'][1])*4,'maxCMH':axisCMH,'maxDP':c['pmax'],'maxW':c['wmax']}
 provenance.append({'model':c['id'],'drawingPressurePaths':[344,342] if c['id']=='mayair-f24el' else [956,958] if c['id']=='mayair-f34em' else [123,125,127],'drawingPowerPath':345 if c['id']=='mayair-f24el' else 959 if c['id']=='mayair-f34em' else 949,'axis':{k:c[k] for k in ['origin','xpercmh','yzero','y300','pmax','wmax']}})
Path('dist/mayair-data.js').write_text("'use strict';\n// Approximate readings of the cited official PDF vector drawings, not factory test-point tables.\nconst MAYAIR_DATA="+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
Path('tests/mayair-provenance.json').write_text(json.dumps({'source':'https://mayairgroup.com/wp-content/uploads/2024/07/Fan-Filter-Brochure-INTLM-B-FFU-U-E-V1-R1-2403-3.pdf','sha256':hashlib.sha256(source_path.read_bytes()).hexdigest(),'pdfPage':14,'printedPage':13,'extraction':provenance},indent=2))
