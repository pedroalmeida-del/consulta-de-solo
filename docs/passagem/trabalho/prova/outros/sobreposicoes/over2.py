import json,urllib.request,warnings
warnings.filterwarnings('ignore')
from shapely.geometry import shape,Point
from shapely.ops import transform
import pyproj
tr=pyproj.Transformer.from_crs(4326,3763,always_xy=True).transform
B="https://ogcapi.dgterritorio.gov.pt/collections/crus/items"
get=lambda u: json.load(urllib.request.urlopen(u,timeout=90))
d=json.load(open('/mnt/project-files/prova/prova-70-terrenos.json'))
K=['fid','designacao_no_plano','classe_2021','categoria_2021','escala_origem','fonte','area_ha','data_pub_origem','registo_ou_deposito','situacao_pdm']
out=[]
for p in d['pontos']:
    if not p['sobreposicao_crus']: continue
    x,y=p['pt'];e=0.0003
    P=transform(tr,Point(x,y))
    parcel=P.buffer(17.84)  # ~1000 m2 circle
    fs=get(f"{B}?bbox={x-e},{y-e},{x+e},{y+e}&limit=100")['features']
    feats=[];geoms=[]
    for f in fs:
        full=get(f"{B}/{f['id']}");g=transform(tr,shape(full['geometry']))
        if not g.is_valid: g=g.buffer(0)
        dist=g.distance(P)
        if g.intersects(parcel):
            feats.append({k:full['properties'].get(k) for k in K}|{'dist_ponto_m':round(dist,2),'area_no_circulo_m2':round(g.intersection(parcel).area,1)});geoms.append(g)
    pairs=[]
    for i in range(len(geoms)):
        for j in range(i+1,len(geoms)):
            a,b=geoms[i],geoms[j];I=a.intersection(b).area
            if I>0.05: pairs.append({'fids':[feats[i]['fid'],feats[j]['fid']],'intersecao_m2':round(I,1),'pct_do_menor':round(100*I/min(a.area,b.area),2),'igual':a.symmetric_difference(b).area<1})
    out.append({'municipio':p['municipio'],'pt':p['pt'],'fid_prova':p['fid'],'designation_prova':p['designation'],'features_no_circulo':feats,'sobreposicoes_reais':pairs})
    print(p['municipio'],p['fid'],[(f['fid'],f['dist_ponto_m'],f['area_no_circulo_m2'],f['data_pub_origem'][:10],f['fonte'][:4]) for f in feats],pairs,flush=True)
json.dump(out,open('/mnt/project-files/prova/sobreposicoes/sobreposicoes-24-bruto.json','w'),ensure_ascii=False,indent=1)
