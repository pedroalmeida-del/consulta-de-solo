"""Interseta os terrenos da prova (113 lotes + perímetros + casos reais) com as camadas de UOPG/UE disponíveis."""
import json,glob,os,sys
from shapely.geometry import shape, Point
REPO='/home/user/consulta-de-solo'; PF='/mnt/project-files'
camadas={}
def add(mun,nome,feats,label):
    camadas.setdefault(mun,[]).extend((nome,shape(f['geometry']),label(f['properties'])) for f in feats if f.get('geometry'))
for mun in ['seixal','alcochete']:
    d=json.load(open(f'{REPO}/data/subzonas/{mun}.geojson'))
    add(mun,'subzonas',[f for f in d['features'] if f['properties'].get('camada') in('uopg','ue','uop')],lambda p:p.get('rotulo') or p.get('subzona'))
for mun,lay in [('loures','uopg'),('loures','suopg'),('odivelas','uopg'),('seixal','ue')]:
    seen=set();feats=[]
    for f in glob.glob(f'{REPO}/data/cartografia/{mun}/{lay}/calc/*.geojson'):
        for ft in json.load(open(f))['features']:
            k=json.dumps(ft['properties'],sort_keys=True)
            feats.append(ft)
    def lab(p): return ' | '.join(str(p.get(k)) for k in ('TI','H3','DESIGNACAO','designacao','NOME','nome','UOPG','SUOPG','Designacao') if p.get(k))[:120] or json.dumps(p,ensure_ascii=False)[:120]
    add(mun,lay,feats,lab)
b=json.load(open(f'{PF}/prova/barreiro/barreiro-uopg.geojson'))
add('barreiro','barreiro-uopg',b['features'],lambda p:str(p.get('id') or p.get('uopg') or p)[:80])
out=[]
def test(mun,id_,geom):
    hits={}
    for nome,s,l in camadas.get(mun,[]):
        try:
            if s.intersects(geom):
                a=s.intersection(geom).area/geom.area if geom.area>0 else 1
                if a>0.001 or geom.area==0: hits[l]=max(hits.get(l,0),round(a,3))
        except Exception: pass
    out.append({'municipio':mun,'id':id_,'uopg':hits})
for f in sorted(glob.glob(f'{PF}/prova/terrenos/bruto/*.json')):
    d=json.load(open(f))
    for l in [x for x in d['lotes'] if 'lote' in x]: test(d['municipio'] if 'municipio' in d else os.path.basename(f)[:-5], l['id'], shape(l.get('lote') or l.get('geometry') or {'type':'Point','coordinates':l['centro']}))
for f in sorted(glob.glob(f'{PF}/prova/motor/perimetros/*.json')):
    d=json.load(open(f)); g=d.get('perimetro') or d.get('geometria') or d.get('geometry')
    if g: test(os.path.basename(f)[:-5],'perimetro-'+os.path.basename(f)[:-5],shape(g))
test('seixal','seixal-real-uopg62',Point(-9.099591,38.5899).buffer(0.0003))
json.dump(out,open(f'{PF}/uopg-regras/prova-uopg.json','w'),ensure_ascii=False,indent=1)
print('municipios com camada:',{k:len(v) for k,v in camadas.items()})
for o in out:
    if o['uopg']: print(o['id'],o['uopg'])
