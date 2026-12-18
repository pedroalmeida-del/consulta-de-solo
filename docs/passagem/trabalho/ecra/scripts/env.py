import gzip,json,base64,math,sys,statistics
from pyproj import Transformer
T=Transformer.from_crs(4326,3763,always_xy=True)
d=json.load(gzip.open('/mnt/project-files/cartografia/alturas/lidar-grelha-50m-aml.json.gz'))
tiles=d['tiles']
idx={}
for k,t in tiles.items(): idx[(round(t['o'][0]),round(t['o'][1]))]=t
def cell(x,y):
    for (E,N),t in idx.items():
        if E<=x<E+1000 and N-1000<y<=N:
            g=base64.b64decode(t['g']);c=int((x-E)//50);r=int((N-y)//50);i=(r*20+c)*4
            return list(g[i:i+4])
def env(lat,lon,R=150):
    x,y=T.transform(lon,lat); hs=[]
    for dx in range(-R,R+1,50):
        for dy in range(-R,R+1,50):
            if dx*dx+dy*dy>R*R: continue
            v=cell(x+dx,y+dy)
            if v and v[0]>=30 and v[3]/20<=3: hs.append(v[2]/4)
    if not hs: return None
    h=statistics.median(hs); return dict(celulas=len(hs),cercea_m=round(h,1),pisos=round(h/3.8))
for name,lat,lon in [('moita-01',38.6443,-9.0),('lisboa-01',38.74858,-9.175291)]:
    print(name,env(lat,lon),env(lat,lon,250))
