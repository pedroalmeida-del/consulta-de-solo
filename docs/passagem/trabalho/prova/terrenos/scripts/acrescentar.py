"""Acrescenta um lote a bruto/<slug>.json: lote dentro da interseção de um polígono CRUS (filtro por texto da designação) com uma geometria extra (GeoJSON/shape em EPSG:3763).
Uso: python3 -I acrescentar.py <slug> <tipo> <texto-designacao> <extra.geojson|-> [seed]"""
import json,sys,os,random,warnings
warnings.filterwarnings('ignore')
sys.path.insert(0,os.path.dirname(__file__))
from factos import factos
from shapely.geometry import shape,mapping,box,Point
from shapely.ops import transform,unary_union
import pyproj
to3763=pyproj.Transformer.from_crs(4326,3763,always_xy=True).transform
to4326=pyproj.Transformer.from_crs(3763,4326,always_xy=True).transform
slug,tipo,txt,extra=sys.argv[1:5];R=random.Random(int(sys.argv[5]) if len(sys.argv)>5 else 5)
crus=[(f['properties'],transform(to3763,shape(f['geometry']).buffer(0))) for f in json.load(open(f'/tmp/w/crus/{slug}.json'))['features'] if txt.lower() in f['properties']['designacao_no_plano'].lower()]
X=None if extra=='-' else unary_union([shape(f['geometry']).buffer(0) for f in json.load(open(extra))['features']])
R.shuffle(crus)
for p,g in crus:
    a=g if X is None else g.intersection(X)
    inner=a.buffer(-22)
    if inner.is_empty or inner.area<50: continue
    x0,y0,x1,y1=inner.bounds
    for _ in range(300):
        pt=Point(R.uniform(x0,x1),R.uniform(y0,y1))
        if inner.contains(pt): break
    else: continue
    l=box(pt.x-15,pt.y-20,pt.x+15,pt.y+20)
    path=f'/mnt/project-files/prova/terrenos/bruto/{slug}.json';d=json.load(open(path))
    t={'tipo':tipo,'designacao_base':p['designacao_no_plano'],'fid_base':p['fid'],'lote':mapping(transform(to4326,l)),'nota':'acrescentado: '+os.path.basename(extra)}
    t['id']=f"{slug}-{len(d['lotes'])+1:02d}";c=shape(t['lote']).centroid;t['centro']=[round(c.x,6),round(c.y,6)]
    t['factos']=factos(slug,shape(t['lote']))
    d['lotes'].append(t);json.dump(d,open(path,'w'),ensure_ascii=False,indent=1);print('ok',t['id'],p['designacao_no_plano']);break
else: print('sem lugar')
