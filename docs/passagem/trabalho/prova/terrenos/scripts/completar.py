import json,sys,os
sys.path.insert(0,os.path.dirname(__file__))
from factos import planos
from shapely.geometry import shape
p=f'/mnt/project-files/prova/terrenos/bruto/{sys.argv[1]}.json';d=json.load(open(p))
for t in d['lotes']:
    if 'factos' in t and 'planos_snit' not in t['factos']: t['factos']['planos_snit']=planos(sys.argv[1],shape(t['lote']))
json.dump(d,open(p,'w'),ensure_ascii=False,indent=1);print([ (t['id'],t['factos'].get('planos_snit')) for t in d['lotes'] if 'factos' in t])
