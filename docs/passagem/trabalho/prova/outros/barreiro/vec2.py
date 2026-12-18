import pymupdf as fitz,json,numpy as np,warnings
warnings.filterwarnings('ignore')
from shapely.geometry import LineString,Point,mapping,shape
from shapely.ops import unary_union,polygonize,transform
from shapely import snap
import pyproj
p=fitz.open('/tmp/w/bdl/uopg.pdf')[0];dr=p.get_drawings()
VX=[155.24,238.52,321.8,405.08,488.36,571.64,738.32,821.6];HY=[76.36,159.64,242.92,326.2,409.48,492.76,659.44,742.72,826.0,909.28,992.56,1075.84,1159.12]
def bez(a,b,c,d): return [a*(1-t)**3+b*3*t*(1-t)**2+c*3*t*t*(1-t)+d*t**3 for t in np.linspace(0,1,10)]
def isgrid(a,b):
    return (abs(a.x-b.x)<0.05 and abs(a.y-b.y)>5 and any(abs(a.x-v)<0.1 for v in VX+[71.96,654.92])) or (abs(a.y-b.y)<0.05 and abs(a.x-b.x)>5 and any(abs(a.y-h)<0.1 for h in HY))
import sys
widths=set(float(x) for x in sys.argv[1].split(','))
lines=[]
for d in dr:
    w=round(d.get('width') or 0,2)
    if w not in widths: continue
    if d['rect'].x0<60 or d['rect'].x1>830 or d['rect'].y0<70 or d['rect'].y1>1165: 
        if w!=0.84: continue
    for it in d['items']:
        if it[0]=='l':
            if isgrid(it[1],it[2]): continue
            lines.append(LineString([(it[1].x,it[1].y),(it[2].x,it[2].y)]))
        elif it[0]=='c': lines.append(LineString([(q.x,q.y) for q in bez(*it[1:5])]))
        elif it[0]=='re':
            r=it[1];lines.append(LineString([(r.x0,r.y0),(r.x1,r.y0),(r.x1,r.y1),(r.x0,r.y1),(r.x0,r.y0)]))
U=unary_union(lines)
U=snap(U,U,float(sys.argv[2]) if len(sys.argv)>2 else 0.15);U=unary_union(U)

from collections import Counter
from shapely.strtree import STRtree
segs=list(U.geoms) if hasattr(U,'geoms') else [U]
deg=Counter()
for g in segs:
    c=list(g.coords);deg[(round(c[0][0],3),round(c[0][1],3))]+=1;deg[(round(c[-1][0],3),round(c[-1][1],3))]+=1
dang=[Point(k) for k,v in deg.items() if v==1]
tree=STRtree(segs);add=[]
GAP=float(sys.argv[3]) if len(sys.argv)>3 else 2.0
for d in dang:
    best=None
    for i in tree.query(d.buffer(GAP)):
        g=segs[i]
        if g.distance(d)<1e-6: 
            # own segment: allow connecting to far parts only
            continue
        dist=g.distance(d)
        if dist<=GAP and (best is None or dist<best[0]): best=(dist,g)
    if best:
        q=best[1].interpolate(best[1].project(d));add.append(LineString([d,q]))
print('dangles',len(dang),'ligados',len(add))
U=unary_union(segs+add)
faces=list(polygonize(U))
print('faces',len(faces))
L=json.load(open('/tmp/w/bdl/labels.json'))
def topt(x,y): return (116000+(x-71.96)/83.28*1000, 192000-(y-76.36)/83.28*1000)
t20790=pyproj.Transformer.from_crs(20790,3763,always_xy=True).transform
t4326=pyproj.Transformer.from_crs(20790,4326,always_xy=True).transform
U2=json.load(open('/mnt/project-files/prova/barreiro/barreiro-uopg-validadas.json'))['unidades']
area_f={u['ordem_publicacao']:u['area_total_ha'] for u in U2}
res={};out=[]
for l in L:
    pt=Point(l['x'],l['y'])
    fs=[f for f in faces if f.contains(pt)]
    if not fs: continue
    f=min(fs,key=lambda f:f.area)
    n=int(l['txt'])
    g=transform(lambda x,y:topt(x,y),f)
    a=transform(t20790,g).area/1e4
    res.setdefault(n,[]).append((a,f,g))
import pickle;pickle.dump({n:[(a,f.wkt,g.wkt) for a,f,g in v] for n,v in res.items()},open('/tmp/w/bdl/cand_'+'_'.join(sys.argv[1:])+'.pkl','wb'))
ok=0;bad=[]
for n in range(1,178):
    if n not in res: bad.append((n,'sem face'));continue
    a=min(res[n],key=lambda r:abs(r[0]-area_f[n]))
    e=(a[0]-area_f[n])/area_f[n]
    res[n]=a
    if abs(e)<=0.05: ok+=1
    else: bad.append((n,round(a[0],2),area_f[n],round(100*e)))
print('ok<=5%',ok);print(bad)
import pickle;pickle.dump({n:(r[0],r[2].wkt) for n,r in res.items() if isinstance(r,tuple)},open('/tmp/w/bdl/res.pkl','wb'))
