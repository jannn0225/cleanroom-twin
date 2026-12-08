"""Extract original vector paths from the user supplied TOPWELL 2016.12 catalogue.
Usage: python scripts/extract-topwell.py /path/to/cleanroom_fan_filter_unit.pdf
Requires PyMuPDF and numpy. Original coordinates are preserved; no fan-law data generation.
"""
import sys,json,hashlib,shutil
from pathlib import Path
import fitz,numpy as np
root=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]);doc=fitz.open(source)
assets=root/'dist/assets/topwell';assets.mkdir(parents=True,exist_ok=True)
if source.resolve()!=(assets/'cleanroom_fan_filter_unit-2016-12.pdf').resolve():shutil.copyfile(source,assets/'cleanroom_fan_filter_unit-2016-12.pdf')
configs=[('topwell-dc-1200x1200-2016',21,30,1000),('topwell-dc-1200x600-2016',18,20,1100)]
result={}
def flatten(d):
 pts=[]
 for item in d['items']:
  if item[0]=='c':
   a,b,c,e=[np.array([v.x,v.y]) for v in item[1:]]
   for t in np.linspace(0,1,241):pts.append((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*e)
  elif item[0]=='l':pts.extend([[v.x,v.y] for v in item[1:]])
 pts=np.array(pts)
 if pts[-1,0]<pts[0,0]:pts=pts[::-1]
 assert np.all(np.diff(pts[:,0])>=-1e-5)
 return pts
for id,pageNo,refQ,refRPM in configs:
 page=doc[pageNo-1];ds=page.get_drawings()
 border=next(d['rect'] for d in ds if .44<(d.get('width') or 0)<.46 and d['rect'].height>250 and d['rect'].y0<200)
 L,T,R,B=border;green=[];black=[]
 for d in ds:
  col=d.get('color');w=d.get('width') or 0
  if not col or not(1.1<w<1.3) or d['rect'].y1>420:continue
  if col[1]>.6 and col[0]<.3:green.append(d)
  elif max(col)<.2:black.append(d)
 assert len(green)==len(black)==5
 green.sort(key=lambda d:d['rect'].y0,reverse=True)
 black.sort(key=lambda d:d['rect'].y0,reverse=True)
 curves=[];lookup=[]
 def channel(d,maximum):
  p=flatten(d);q=(p[:,0]-L)/(R-L)*60;y=(B-p[:,1])/(B-T)*maximum
  low=max(0,float(q[0]));high=float(q[-1]);xs=sorted(set([low,high]+[float(x) for x in np.arange(.25,60,.25) if low<x<high]))
  return [[round(x,6),round(float(np.interp(x,q,y)),5)] for x in xs]
 def interp(points,q):return float(np.interp(q,[v[0] for v in points],[v[1] for v in points]))
 for rpm,dp,w in zip(range(800,1201,100),black,green):
  pressure=channel(dp,60*9.80665);power=channel(w,300)
  lookup.append({'rpm':rpm,'dp':pressure,'w':power})
  low=max(pressure[0][0],power[0][0]);high=min(pressure[-1][0],power[-1][0]);xs=[float(x) for x in np.arange(.5,60,.5) if low<=x<=high]
  points=[[q,round(interp(pressure,q),5),round(interp(power,q),5)] for q in xs if interp(pressure,q)>=2]
  assert len(points)>10
  assert all(q/60*p/w<=1.00001 for q,p,w in points)
  curves.append({'rpm':rpm,'points':points})
 # Crop the original pressure / input-power plot, keeping the original labels.
 clip=fitz.Rect(76,85,510,431);scale=2
 page.get_pixmap(matrix=fitz.Matrix(scale,scale),clip=clip).save(str(assets/(id+'.png')))
 size=id.split('topwell-dc-')[1].split('-2016')[0]
 url='assets/topwell/cleanroom_fan_filter_unit-2016-12.pdf#page='+str(pageNo)
 result[id]={'curves':curves,'lookupCurves':lookup,'origin':'catalog','source':f'使用者提供 TOPWELL 奇立型錄，封底 2016.12；PDF 第 {pageNo} 頁（印刷頁 {pageNo-1}）','sourceUrl':url,'image':'assets/topwell/'+id+'.png','pressureLabel':'風機靜壓（不含濾網）','efficiencyLabel':'風機靜壓效率（換算）','conditions':f'DC FFU {size}；表列 220 V。靜壓 Ps 為 unit without filter, with inlet guard（機組不含濾網、含進風護網）；功率為 Pin 輸入電功率。不是 2026 年版，也未確認與現售標準型相同。','method':'由提供型錄的黑色 Ps–Q 與綠色 Pin–Q 原始向量路徑讀取座標，1 mmAq = 9.80665 Pa，1 CMM = 60 CMH。共同區段每 0.5 CMM 取樣；壓力與功率各自保留有效查詢範圍。不外插，不以三次方律補功率。圖面讀值與插值為約值，非原廠測試數據表。','referenceExample':{'rpm':refRPM,'q':refQ},'imageAxis':{'width':round(clip.width*scale),'height':round(clip.height*scale),'left':(L-clip.x0)*scale,'right':(R-clip.x0)*scale,'top':(T-clip.y0)*scale,'bottom':(B-clip.y0)*scale,'maxCMH':3600,'maxDP':60*9.80665,'maxW':300},'catalogVersion':'2016.12','pressureBoundary':'without-filter-with-inlet-guard','sourceSHA256':hashlib.sha256(source.read_bytes()).hexdigest()}
 print(id,[(c['rpm'],len(c['points'])) for c in curves], 'duty values',[(c['rpm'],round(interp(c['dp'],refQ),2),round(interp(c['w'],refQ),2)) for c in lookup if c['rpm'] in [900,1000,1100]])
(root/'dist/topwell-data.js').write_text("'use strict';\n// Approximate vector readings from the unchanged user-supplied TOPWELL 2016.12 PDF.\nconst TOPWELL_DATA="+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n')
