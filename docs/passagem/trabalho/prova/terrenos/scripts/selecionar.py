"""Escolhe 5 a 7 lotes de teste reais por concelho e recolhe os factos de cada um.
Uso: python3 -I selecionar.py <slug> [seed]. Saída: ../bruto/<slug>.json"""
import json,sys,random,os,urllib.request,urllib.parse,warnings
warnings.filterwarnings('ignore')
sys.path.insert(0,os.path.dirname(__file__))
from factos import factos,mirror,ESP,get
from shapely.geometry import shape,mapping,box,Point
from shapely.ops import transform,unary_union
import pyproj
to3763=pyproj.Transformer.from_crs(4326,3763,always_xy=True).transform
to4326=pyproj.Transformer.from_crs(3763,4326,always_xy=True).transform
slug=sys.argv[1];seed=int(sys.argv[2]) if len(sys.argv)>2 else 17
R=random.Random(seed)
crus=[(f['properties'],transform(to3763,shape(f['geometry']).buffer(0))) for f in json.load(open(f'/tmp/w/crus/{slug}.json'))['features']]
prova=json.load(open('/mnt/project-files/prova/prova-70-terrenos.json'))['pontos']+json.load(open('/mnt/project-files/prova/prova-69-terrenos-acaso.json'))
CU=unary_union([g for _,g in crus]).buffer(0.5)
cobre=lambda l:l.intersection(CU).area/l.area>0.99
usados={p.get('fid') for p in prova if p.get('municipio')==slug.replace('-',' ')}
def lote(cx,cy,w=30,h=40): return box(cx-w/2,cy-h/2,cx+w/2,cy+h/2)
def ponto_dentro(geom,margem=30,tent=400):
    inner=geom.buffer(-margem)
    if inner.is_empty: return None
    x0,y0,x1,y1=inner.bounds
    for _ in range(tent):
        p=Point(R.uniform(x0,x1),R.uniform(y0,y1))
        if inner.contains(p): return p
    return None
def escolhe(filtro,evita=set(),preferir_novo=True):
    cands=[(p,g) for p,g in crus if filtro(p) and g.area>6000 and p['fid'] not in evita]
    if not cands: return None
    novos=[c for c in cands if c[0]['fid'] not in usados] if preferir_novo else []
    pool=sorted(novos or cands,key=lambda c:-c[1].area)[:8]
    R.shuffle(pool)
    for p,g in pool:
        pt=ponto_dentro(g)
        if pt and cobre(lote(pt.x,pt.y)): return p,lote(pt.x,pt.y)
    return None
U=lambda p:p['classe_2021']=='Solo Urbano'
UZ=lambda p:'urbanizável' in p['classe_2021']
RU=lambda p:p['classe_2021']=='Solo Rústico'
cat=lambda p,*ks:any(k.lower() in (p['categoria_2021']+' '+p['designacao_no_plano']).lower() for k in ks)
out=[];feitos=set()
def add(tipo,res,nota=''):
    if not res: out.append({'tipo':tipo,'falta':nota or 'sem polígono adequado'});return
    p,l=res;feitos.add(p['fid'])
    out.append({'tipo':tipo,'designacao_base':p['designacao_no_plano'],'fid_base':p['fid'],'lote':mapping(transform(to4326,l)),'nota':nota})
add('urbano habitacional',escolhe(lambda p:U(p) and cat(p,'habitac','residenc','central','mist','baixa densidade')) or escolhe(lambda p:U(p) and cat(p,'consolidad','espaço urbano') and not cat(p,'verde','equipament','industri','turís','atividades')))
add('urbano outra categoria',escolhe(lambda p:U(p) and cat(p,'atividades económicas','industri','equipamento','turís'),feitos))
add('urbanizável ou expansão',escolhe(lambda p:UZ(p) or (U(p) and cat(p,'expans','urbanizáv','a estruturar','programad')),feitos))
add('solo rústico',escolhe(lambda p:RU(p) and cat(p,'agríc','florest','agro','rural'),feitos))
add('aglomerado ou edificação dispersa',escolhe(lambda p:RU(p) and cat(p,'aglomerado','edificação dispersa','povoamento','núcleo'),feitos))
# fronteira urbano / rústico (ou urbano / urbano de classe diferente)
def fronteira():
    us=[(p,g) for p,g in crus if not RU(p)];rs=[(p,g) for p,g in crus if RU(p)]
    if not rs: rs=[(p,g) for p,g in crus if not U(p)]
    pares=[]
    for p,g in us:
        for q,h in rs:
            if g.distance(h)<0.5:
                L=g.boundary.intersection(h.buffer(0.5))
                if L.length>80: pares.append((p,q,L))
    if not pares: return None
    p,q,L=R.choice(sorted(pares,key=lambda t:-t[2].length)[:10])
    pt=L.interpolate(R.uniform(0.3,0.7),normalized=True)
    return p,lote(pt.x,pt.y),q
fr=fronteira()
if fr: p,l,q=fr;out.append({'tipo':'fronteira entre classes','designacao_base':p['designacao_no_plano']+' | '+q['designacao_no_plano'],'fid_base':p['fid'],'lote':mapping(transform(to4326,l)),'nota':''})
else: out.append({'tipo':'fronteira entre classes','falta':'sem par urbano/rústico contíguo'})
# condicionante: lote urbano dentro de REN, RAN ou cheia
def condicionante():
    lays=[os.path.join(ESP,'nacional-dgt-srup/ren-areal'),os.path.join(ESP,'nacional-dgt-srup/ran'),os.path.join(ESP,'nacional-apa/inundacao-100anos-fluvial')]
    pool=[(p,g) for p,g in crus if U(p) and g.area>6000];R.shuffle(pool)
    for p,g in pool[:60]:
        gw=transform(to4326,g)
        for ld in lays:
            hits=mirror(ld,gw) or []
            for hp,hg in hits:
                if 'exclus' in str(hp.get('tipologia','')).lower(): continue
                inter=transform(to3763,hg).intersection(g)
                if inter.area>3000:
                    pt=ponto_dentro(inter,margem=12)
                    if pt and cobre(lote(pt.x,pt.y)): return p,lote(pt.x,pt.y),os.path.basename(ld)
    return None
c=condicionante()
if c: p,l,lay=c;out.append({'tipo':'urbano com condicionante','designacao_base':p['designacao_no_plano'],'fid_base':p['fid'],'lote':mapping(transform(to4326,l)),'nota':'escolhido por interseção com '+lay})
else: out.append({'tipo':'urbano com condicionante','falta':'sem interseção urbana com REN, RAN ou cheia 100 anos'})
# plano ou loteamento
def arc(url,where='1=1'):
    d=get(url+'/query?'+urllib.parse.urlencode({'where':where,'outFields':'*','returnGeometry':'true','outSR':4326,'f':'geojson','resultRecordCount':200}))
    return [(f['properties'],shape(f['geometry']).buffer(0)) for f in d.get('features',[]) if f.get('geometry')]
fontes={'seixal':[('mirror','seixal/pp-aprovado','plano de pormenor'),('mirror','seixal/loteamentos','loteamento')],
        'palmela':[('arc','https://geoportal.cm-palmela.pt/arcgis/rest/services/PlantasLocalizacao/MapServer/5','plano em vigor'),('arc','https://geoportal.cm-palmela.pt/arcgis/rest/services/PlantasLocalizacao/MapServer/4','loteamento')],
        'barreiro':[('uopg','loteamento/alvará (referido)','loteamento referido na ficha da UOPG')]}
for kind,src,lab in fontes.get(slug,[]):
    try:
        if kind=='mirror':
            I=json.load(open(os.path.join(ESP,src,'index.json')))
            k=R.choice(I['calc']);fs=json.load(open(os.path.join(ESP,src,'calc',k+'.geojson')))['features']
            polys=[(f['properties'],shape(f['geometry']).buffer(0)) for f in fs]
        elif kind=='arc': polys=arc(src)
        else:
            V={u['ordem_publicacao']:u for u in json.load(open('/mnt/project-files/prova/barreiro/barreiro-uopg-validadas.json'))['unidades']}
            polys=[(f['properties'],shape(f['geometry'])) for f in json.load(open('/mnt/project-files/prova/barreiro/barreiro-uopg.geojson'))['features'] if src in V[f['properties']['uopg']]['gestao'] and f['properties']['estado']=='validada']
        polys=[(p,transform(to3763,g)) for p,g in polys if g.area>0];R.shuffle(polys)
        ok=None
        for p,g in polys:
            pt=ponto_dentro(g,margem=15)
            if pt: ok=(p,lote(pt.x,pt.y,20,25));break
        if ok: out.append({'tipo':lab,'designacao_base':json.dumps({k:v for k,v in ok[0].items() if k.lower() not in('shape','objectid','globalid','shape_length','shape_area','st_area(shape)','st_length(shape)')},ensure_ascii=False)[:400],'lote':mapping(transform(to4326,ok[1])),'nota':'fonte: '+src})
        else: out.append({'tipo':lab,'falta':'sem polígono com margem em '+src})
    except Exception as e: out.append({'tipo':lab,'falta':'falha '+src+': '+str(e)[:80]})
# factos
for i,t in enumerate(out,1):
    t['id']=f'{slug}-{i:02d}'
    if 'lote' in t:
        g=shape(t['lote']);c=g.centroid;t['centro']=[round(c.x,6),round(c.y,6)]
        t['factos']=factos(slug,g)
    print(t['id'],t['tipo'],t.get('designacao_base','')[:60],t.get('falta',''),flush=True)
os.makedirs('/mnt/project-files/prova/terrenos/bruto',exist_ok=True)
json.dump({'municipio':slug,'seed':seed,'lotes':out},open(f'/mnt/project-files/prova/terrenos/bruto/{slug}.json','w'),ensure_ascii=False,indent=1)
