"""Descarrega a CRUS (DGT OGC) de um concelho por quadrículas de 0,03° à volta dos 131 casos (±0,12°).
Uso: python3 -I baixar_crus.py <slug>  -> /tmp/w/crus/<slug>.json"""
import json,os,sys,time,unicodedata,urllib.request,urllib.parse
P='/mnt/project-files/prova'
OGC='https://ogcapi.dgterritorio.gov.pt/collections/crus/items'
norm=lambda s:''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn')
def get(u):
    for k in range(6):
        try: return json.load(urllib.request.urlopen(u,timeout=120))
        except Exception:
            if k==5: raise
            time.sleep(4*(k+1))
slug=sys.argv[1]
cs=[l['centro'] for l in json.load(open(f'{P}/terrenos/bruto/{slug}.json'))['lotes'] if l.get('centro')]
x0,x1=min(c[0] for c in cs)-.12,max(c[0] for c in cs)+.12
y0,y1=min(c[1] for c in cs)-.12,max(c[1] for c in cs)+.12
out={};x=x0
while x<x1:
    y=y0;vazio_col=True
    while y<y1:
        fs=get(OGC+'?'+urllib.parse.urlencode({'bbox':f'{x},{y},{x+.03},{y+.03}','limit':900,'f':'json'}))['features']
        if len(fs)>=900: print('AVISO quadrícula cheia',x,y,flush=True)
        for f in fs:
            if norm(slug.replace('-',' '))==norm(f['properties'].get('municipio','')): out[f['properties']['fid']]=f
        y+=.03
    x+=.03
os.makedirs('/tmp/w/crus',exist_ok=True)
json.dump({'features':list(out.values())},open(f'/tmp/w/crus/{slug}.json','w'))
print(slug,len(out),flush=True)
