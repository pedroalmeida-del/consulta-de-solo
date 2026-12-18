# Uso: python3 -I comparar.py  (le /tmp/loren e /tmp/snit-loures; so leitura)
import geopandas as gpd, pandas as pd, numpy as np, json, warnings
from shapely.ops import unary_union
from shapely import make_valid
warnings.filterwarnings('ignore')
S='/tmp/loren/'; N='/tmp/snit-loures/1107_PLANTA_TEMA_7t7oqati/'
def rd(p,crs=None):
    g=gpd.read_file(p)
    if g.crs is None: g=g.set_crs(4326)
    g=g.to_crs(3763); g['geometry']=[make_valid(x.buffer(0)) if not x.is_valid else x for x in g.geometry]
    g.geometry=gpd.GeoSeries(g.geometry).force_2d(); return g
svc_ids=[83,84,85,86,87,88,89,90,91,100,103,105,107,501]
snit_map={83:'AreaMaxInf',84:'EstTejo_FP',85:'CAgua_REN',86:'PaulCanic',87:'EstTejo',88:'AElevSusGeo',89:'Escarpas',90:'Escarpas_FP',91:'AreaRisEros',100:'ZAC',103:'Cabeceiras',105:'PaulCanicFP',107:'Sapal',501:'CAgua_CanDH'}
def U(gs): return unary_union([g for g in gs if not g.is_empty])
svc={i:rd(f'{S}{i}.geojson') for i in svc_ids}
snit={i:rd(f'{N}1107_{snit_map[i]}.shp') for i in svc_ids}
print('Por camada: n svc/snit, area ha svc/snit, dif simetrica ha')
for i in svc_ids:
    a,b=U(svc[i].geometry),U(snit[i].geometry)
    print(i,snit_map[i],len(svc[i]),len(snit[i]),round(a.area/1e4,2),round(b.area/1e4,2),round(a.symmetric_difference(b).area/1e4,3))
exs,exn=U(rd(S+'504.geojson').geometry),U(rd(N+'1107_EXCL.shp').geometry)
rs,rn=U(rd(S+'516.geojson').geometry),U(rd(N+'1107_REINT.shp').geometry)
is_,in_=U(rd(S+'515.geojson').geometry),U(rd(N+'1107_INCL.shp').geometry)
print('EXCL ha svc/snit/difsim',exs.area/1e4,exn.area/1e4,exs.symmetric_difference(exn).area/1e4)
print('REINT ha',rs.area/1e4,rn.area/1e4,rs.symmetric_difference(rn).area/1e4,'| INCL',is_.area/1e4,in_.area/1e4,is_.symmetric_difference(in_).area/1e4)
us,un=U([U(g.geometry) for g in svc.values()]),U([U(g.geometry) for g in snit.values()])
print('Uniao REN ha svc/snit',us.area/1e4,un.area/1e4,'difsim',us.symmetric_difference(un).area/1e4)
print('EXCL dentro da uniao %',exn.intersection(un).area/exn.area*100,' REINT dentro %',rn.intersection(un).area/rn.area*100,' REINT ∩ EXCL ha',rn.intersection(exn).area/1e4,' INCL dentro da uniao %',in_.intersection(un).area/in_.area*100)
fs=us.difference(exs); fn=un.difference(exn)
# variantes: reintegracoes repostas na REN
fs2=us.difference(exs.difference(rs)); fn2=un.difference(exn.difference(rn))
for nome,a,b in [('REN-EXCL',fs,fn),('REN-(EXCL-REINT)',fs2,fn2)]:
    d=a.symmetric_difference(b)
    print(nome,'svc ha',round(a.area/1e4,2),'snit ha',round(b.area/1e4,2),'difsim ha',round(d.area/1e4,3),'%',round(d.area/b.area*100,4))
# concelho: usar convex envelope da uniao REN+EXCL como proxy? usar CAOP se existir
lim=None
import glob
for p in glob.glob('/tmp/snit-loures/1107_AdPGRI_Ord _1__qt89reme/LimiteConcelho_CAOP2016.shp'):
    lim=rd(p); lim=U(lim.geometry)
if lim is None: lim=U(rd(N+'1107_EXCL.shp').geometry).convex_hull
print('Limite concelho ha',lim.area/1e4)
# pontos
rng=np.random.default_rng(42); minx,miny,maxx,maxy=lim.bounds
from shapely.geometry import Point
bd=lim.boundary; pts=[]
while len(pts)<30:
    p=Point(rng.uniform(minx,maxx),rng.uniform(miny,maxy))
    if lim.contains(p) and bd.distance(p)>3: pts.append(p)
def inn(g,p): return g.contains(p)
disc=0
for k,p in enumerate(pts):
    for nome,a,b in [('REN-EXCL',fs,fn),('REN-(EXCL-REINT)',fs2,fn2)]:
        pass
    ra,rb,rc,rd_=inn(fs,p),inn(fn,p),inn(fs2,p),inn(fn2,p)
    if ra!=rb or rc!=rd_: disc+=1; print('DISCREPANCIA',k,p.x,p.y,ra,rb,rc,rd_)
print('pontos',len(pts),'dentro REN-EXCL svc/snit',sum(inn(fs,p) for p in pts),sum(inn(fn,p) for p in pts),'discrepancias',disc)
# pontos adicionais em zonas de REN (mais exigentes): 30 pontos na uniao e 30 nas bordas das exclusoes
sel=[]
while len(sel)<300:
    p=Point(rng.uniform(minx,maxx),rng.uniform(miny,maxy))
    if lim.contains(p) and bd.distance(p)>3: sel.append(p)
d2=sum(inn(fs,p)!=inn(fn,p) for p in sel); print('300 pontos extra: discrepancias',d2,'; dentro REN svc',sum(inn(fs,p) for p in sel))
# linhas 104
l=pd.concat([gpd.read_file(S+'104_0.geojson'),gpd.read_file(S+'104_2000.geojson')]).to_crs(3763)
ln=gpd.read_file(N+'1107_CAgua_DH.shp')
print('linhas svc',len(l),'comprimento km',l.length.sum()/1e3,'snit',len(ln),ln.length.sum()/1e3)
print('hausdorff-ish: dif simetrica de buffer 0.5m ha',U(l.geometry).buffer(.5).symmetric_difference(U(ln.geometry).buffer(.5)).area/1e4)
