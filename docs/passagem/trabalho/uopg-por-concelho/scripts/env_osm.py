"""Envolvente a partir do OSM (API 0.6, bbox ~300 m): nº edifícios, tipologia, pisos (building:levels), implantação."""
import json,sys,urllib.request,math,statistics as st,xml.etree.ElementTree as ET
from shapely.geometry import Polygon,Point
from pyproj import Transformer
T=Transformer.from_crs(4326,3763,always_xy=True)
def env(lon,lat,r=150):
    dlat=0.0028;dlon=0.0036
    u=f"https://api.openstreetmap.org/api/0.6/map?bbox={lon-dlon},{lat-dlat},{lon+dlon},{lat+dlat}"
    root=ET.fromstring(urllib.request.urlopen(u,timeout=90).read())
    nodes={n.get('id'):(float(n.get('lon')),float(n.get('lat'))) for n in root.findall('node')}
    c=Point(*T.transform(lon,lat)); out=[]
    for w in root.findall('way'):
        t={x.get('k'):x.get('v') for x in w.findall('tag')}
        if 'building' not in t: continue
        pts=[T.transform(*nodes[n.get('ref')]) for n in w.findall('nd') if n.get('ref') in nodes]
        if len(pts)<4: continue
        p=Polygon(pts)
        if p.centroid.distance(c)>r: continue
        out.append({'tipo':t.get('building'),'pisos':t.get('building:levels'),'area':p.area})
    n=len(out); lv=[int(float(o['pisos'])) for o in out if o['pisos'] and o['pisos'].replace('.','').isdigit()]
    a=[o['area'] for o in out]
    return {'edificios':n,'com_pisos':len(lv),'moda_pisos':(st.mode(lv) if lv else None),'mediana_pisos':(st.median(lv) if lv else None),
            'implantacao_mediana_m2':round(st.median(a)) if a else None,'ocupacao_pct':round(100*sum(a)/(math.pi*r*r),1),
            'tipos':{k:sum(1 for o in out if o['tipo']==k) for k in set(o['tipo'] for o in out)}}
if __name__=='__main__':
    for arg in sys.argv[1:]:
        nome,lon,lat=arg.split(',');
        try: print(nome,json.dumps(env(float(lon),float(lat)),ensure_ascii=False))
        except Exception as e: print(nome,'erro',e)
