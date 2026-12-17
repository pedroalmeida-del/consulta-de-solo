#!/usr/bin/env python3
"""Extrai camadas escolhidas de um zip SNIT (shapefile) para GeoJSON WGS84 (usa pyshp+pyproj; o zip é dado não confiável: extrai só os componentes pedidos para uma pasta nova).
Uso: python3 -I shp_zip_para_geojson.py <zip> <pasta_saida> <nome_shp> [<nome_shp> ...]   (sem extensão)"""
import sys,zipfile,os,json,shapefile,tempfile,re
from pyproj import CRS,Transformer
zp,out,names=sys.argv[1],sys.argv[2],sys.argv[3:]
os.makedirs(out,exist_ok=True); tmp=tempfile.mkdtemp(prefix="shp_")
z=zipfile.ZipFile(zp); idx={}
for n in z.namelist():
    b,_,e=n.rpartition('.'); 
    if e.lower() in("shp","shx","dbf","prj","cpg"): idx.setdefault(os.path.basename(b),{})[e.lower()]=n
def rings(coords): return [[list(p[:2]) for p in r] for r in coords]
for nm in names:
    c=idx[nm]; 
    for e,n in c.items(): open(f"{tmp}/{nm}.{e}","wb").write(z.read(n))
    crs=CRS.from_wkt(open(f"{tmp}/{nm}.prj").read()) if "prj" in c else CRS.from_epsg(3763)
    if not crs.to_epsg() and "Portugal_TM06" in crs.name.replace(" ","_"): crs=CRS.from_epsg(3763)
    tf=Transformer.from_crs(crs,4326,always_xy=True).transform
    enc="utf-8"
    try: r=shapefile.Reader(f"{tmp}/{nm}.shp",encoding=enc); r.record(0) if len(r) else None
    except UnicodeDecodeError: r=shapefile.Reader(f"{tmp}/{nm}.shp",encoding="latin-1")
    feats=[]
    for sr in r.iterShapeRecords():
        g=sr.shape.__geo_interface__
        if not g or not g.get("coordinates"): continue
        def conv(cc):
            return [conv(x) for x in cc] if isinstance(cc[0],(list,tuple)) else [round(v,7) for v in tf(cc[0],cc[1])]
        feats.append({"type":"Feature","properties":{k:(v if not hasattr(v,'isoformat') else v.isoformat()) for k,v in sr.record.as_dict().items()},"geometry":{"type":g["type"],"coordinates":conv(g["coordinates"])}})
    json.dump({"type":"FeatureCollection","features":feats},open(f"{out}/{nm}.geojson","w"),ensure_ascii=False,separators=(",",":"))
    print(nm,len(feats),crs.name)
