import pickle,json,warnings
warnings.filterwarnings('ignore')
from shapely.geometry import shape,mapping
from shapely.ops import transform,unary_union
import pyproj
B=pickle.load(open('/tmp/w/bdl/best.pkl','rb'))
U={u['ordem_publicacao']:u for u in json.load(open('/mnt/project-files/prova/barreiro/barreiro-uopg-validadas.json'))['unidades']}
to3763=pyproj.Transformer.from_crs(4326,3763,always_xy=True).transform
to4326=pyproj.Transformer.from_crs(3763,4326,always_xy=True).transform
C=json.load(open('/tmp/w/crus-barreiro.json'))['features']+json.load(open('/tmp/w/crus-barreiro2.json'))['features']
crus=[(f['properties']['designacao_no_plano'],transform(to3763,shape(f['geometry']).buffer(0))) for f in C]
cat={'UZH':'Habitação em Área de Expansão','UHC':'Habitação em Área Consolidada','UHR':'Habitação em Área de Reconversão','UEQ':'Equipamento em Área Consolidada','UZE':'Equipamento em Área de Expansão','IX':'Industrial em Área de Expansão','IR':'Industrial em Área de Reconversão','IC':'Industrial em Área Consolidada','AGR':'Agrícola','FLR':'Florestal','VPR':'Verde de Recreio','M':'Militar'}
keep=[k for k,v in B.items() if abs(v['erro_pct'])<=17 or v['ok']]
keep.sort(key=lambda k:B[k]['geom'].area)
taken=None;feats=[];stats={'validada':0,'provavel':0,'cat_ok':0}
for k in keep:
    g=B[k]['geom'].buffer(0)
    if taken is not None: g=g.difference(taken)
    taken=g if taken is None else unary_union([taken,g])
    a=g.area/1e4;ref=U[k]['area_total_ha'];tol=max(.05*ref,g.length*5/1e4)
    estado='validada' if abs(a-ref)<=tol else ('provavel' if abs(a-ref)/ref<=0.17 else None)
    if not estado: continue
    # CRUS category cross-check
    share={}
    for d,cg in crus:
        I=g.intersection(cg).area
        if I>0: share[d]=share.get(d,0)+I
    dom=max(share,key=share.get) if share else None
    pct=round(100*share[dom]/g.area) if dom else 0
    want=cat.get(U[k]['categoria'])
    want_pct=round(100*sum(v for d,v in share.items() if want and want in d)/g.area) if want else None
    cok=want_pct is not None and want_pct>=50
    stats[estado]+=1;stats['cat_ok']+=cok
    feats.append({'type':'Feature','properties':{'camada':'uopg','subzona':'UOPG %d'%k,'uopg':k,'nome':U[k]['nome'],'categoria':U[k]['categoria'],
      'area_ficha_ha':ref,'area_vetor_ha':round(a,3),'erro_area_pct':round(100*(a-ref)/ref,1),'estado':estado,
      'crus_dominante':dom,'crus_dominante_pct':pct,'crus_categoria_ficha_pct':want_pct},
      'geometry':mapping(transform(to4326,g).simplify(0.000005))})
print(stats,len(feats))
bad=[(f['properties']['uopg'],f['properties']['categoria'],f['properties']['crus_categoria_ficha_pct'],f['properties']['crus_dominante'][:45] if f['properties']['crus_dominante'] else None) for f in feats if (f['properties']['crus_categoria_ficha_pct'] or 0)<50]
print(len(bad),bad)
json.dump({'type':'FeatureCollection','name':'barreiro-uopg','fonte':'https://www.cm-barreiro.pt/wp-content/uploads/2025/03/02_Planta_identificacao_UOPGs.pdf','geometria_derivada':True,'features':feats},open('/mnt/project-files/prova/barreiro/barreiro-uopg.geojson','w'),ensure_ascii=False)
