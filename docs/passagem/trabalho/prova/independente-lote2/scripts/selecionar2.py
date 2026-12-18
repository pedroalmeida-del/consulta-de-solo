"""Escolhe 2 terrenos NOVOS por concelho, independentes dos 131 casos da prova de desenvolvimento
(113 lotes de terrenos/bruto + 18 perímetros) e dos pontos das provas de 69/70 pontos.
Regras de independência: polígono CRUS diferente de todos os usados e centro a ≥ 500 m de qualquer caso anterior.
Tamanhos diferentes dos 30×40 m da prova anterior. Tipos distribuídos por rotação entre concelhos.
Uso: python3 -I selecionar.py <slug> <indice-do-concelho 0..17> [seed]  -> ../bruto/<slug>.json"""
import socket;socket.setdefaulttimeout(25)
import json,sys,random,os,warnings
warnings.filterwarnings('ignore')
sys.path.insert(0,'/mnt/project-files/prova/terrenos/scripts')
from factos import factos,mirror,ESP
from shapely.geometry import shape,mapping,box,Point
from shapely.ops import transform,unary_union
import pyproj
to3763=pyproj.Transformer.from_crs(4326,3763,always_xy=True).transform
to4326=pyproj.Transformer.from_crs(3763,4326,always_xy=True).transform
P='/mnt/project-files/prova'
slug=sys.argv[1];idx=int(sys.argv[2]);NN=int(sys.argv[3]);seed=int(sys.argv[4]) if len(sys.argv)>4 else 2613
R=random.Random(seed*100+idx)
crus=[(f['properties'],transform(to3763,shape(f['geometry']).buffer(0))) for f in json.load(open(f'/tmp/w/crus/{slug}.json'))['features']]
# --- casos já usados
usados_fid=set();centros=[]
for f in os.listdir(f'{P}/terrenos/bruto'):
    for l in json.load(open(f'{P}/terrenos/bruto/{f}'))['lotes']:
        if l.get('centro'):
            centros.append(Point(to3763(*l['centro'])))
            usados_fid.update(c['fid'] for c in l['factos'].get('crus',[]))
            if l.get('fid_base'): usados_fid.add(l['fid_base'])
for f in os.listdir(f'{P}/motor/perimetros'):
    d=json.load(open(f'{P}/motor/perimetros/{f}'))
    centros.append(transform(to3763,shape(d['geometry'])).centroid)
    usados_fid.update(c['fid'] for c in (d.get('factos') or {}).get('crus',[]) if 'fid' in c)
for p in json.load(open(f'{P}/prova-70-terrenos.json'))['pontos']+json.load(open(f'{P}/prova-69-terrenos-acaso.json')):
    if p.get('fid'): usados_fid.add(p['fid'])
    if p.get('pt'): centros.append(Point(to3763(*p['pt'])))
for l in json.load(open(f'{P}/independente/bruto/{slug}.json'))['lotes']:
    if l.get('centro'): centros.append(Point(to3763(*l['centro'])))
    if l.get('fid_base'): usados_fid.add(l['fid_base'])
# outros concelhos já escolhidos nesta prova (para não repetir sítio entre corridas)
CU=unary_union([g for _,g in crus]).buffer(0.5)
cobre=lambda l:l.intersection(CU).area/l.area>0.99
longe=lambda pt:min(pt.distance(c) for c in centros)>=500
TAM=[(25,35),(40,50),(20,30),(35,60),(50,70),(28,45)]
def lote(pt,w,h): return box(pt.x-w/2,pt.y-h/2,pt.x+w/2,pt.y+h/2)
def ponto_dentro(geom,margem,tent=300):
    inner=geom.buffer(-margem)
    if inner.is_empty: return None
    x0,y0,x1,y1=inner.bounds
    for _ in range(tent):
        p=Point(R.uniform(x0,x1),R.uniform(y0,y1))
        if inner.contains(p) and longe(p): return p
    return None
def escolhe(filtro,evita=(),area_min=8000):
    w,h=R.choice(TAM)
    cands=[(p,g) for p,g in crus if filtro(p) and g.area>area_min and p['fid'] not in usados_fid and p['fid'] not in evita]
    R.shuffle(cands)
    for p,g in cands[:40]:
        pt=ponto_dentro(g,max(w,h)/2+8)
        if pt:
            l=lote(pt,w,h)
            if cobre(l) and g.contains(l): return p,l
    return None
U=lambda p:p['classe_2021']=='Solo Urbano'
TX=lambda p:(p['categoria_2021']+' '+p['designacao_no_plano']).lower().replace('urbanos e urbanizáveis','').replace('urbano e urbanizável','')
UZ=lambda p:'urbaniz' in p['classe_2021'].lower() or any(k in TX(p) for k in ('urbanizáv','previst','expans','a consolidar','a estruturar','programad','reestrutura'))
RU=lambda p:p['classe_2021']=='Solo Rústico'
cat=lambda p,*ks:any(k.lower() in TX(p) for k in ks)
NAO_HAB=('verde','equipament','industri','turís','atividades','infraestrut','canal','espaço público')
TIPOS={
 'A':('urbano consolidado',lambda p:U(p) and not UZ(p) and cat(p,'consolidad','central','habitac','residenc','mist','urbano') and (not cat(p,*NAO_HAB) or cat(p,'habitac'))),
 'B':('urbanizável ou expansão',lambda p:not RU(p) and UZ(p) and (not cat(p,*NAO_HAB) or cat(p,'habitac'))),
 'C':('solo rústico',lambda p:RU(p) and cat(p,'agríc','florest','agro','rural','natural')),
 'D':('aglomerado rural ou edificação dispersa',lambda p:RU(p) and cat(p,'aglomerado','edificação dispersa','povoamento','núcleo','ocupação turística')),
 'E':('atividades económicas',lambda p:U(p) and cat(p,'atividades económicas','actividades económicas','industri','armaz','logíst','empresar')),
}
def add_tipo(k,evita=()):
    if k in TIPOS:
        nome,flt=TIPOS[k];r=escolhe(flt,evita)
        if r: p,l=r;return {'tipo':nome,'designacao_base':p['designacao_no_plano'],'fid_base':p['fid'],'lote':l,'nota':''}
        return None
    if k=='G':  # urbano com condicionante (REN, RAN ou cheia de 100 anos)
        lays=['nacional-dgt-srup/ren-areal','nacional-dgt-srup/ran','nacional-apa/inundacao-100anos-fluvial']
        pool=[(p,g) for p,g in crus if U(p) and not cat(p,'verde','canal','infraestrut') and g.area>6000 and p['fid'] not in usados_fid];R.shuffle(pool)
        for p,g in pool[:80]:
            gw=transform(to4326,g)
            for ld in lays:
                for hp,hg in (mirror(os.path.join(ESP,ld),gw) or []):
                    if 'exclus' in str(hp.get('tipologia','')).lower(): continue
                    inter=transform(to3763,hg).intersection(g)
                    if inter.area>2500:
                        w,h=R.choice(TAM[:3]);pt=ponto_dentro(inter,max(w,h)/2+3)
                        if pt:
                            l=lote(pt,w,h)
                            if cobre(l): return {'tipo':'urbano com condicionante','designacao_base':p['designacao_no_plano'],'fid_base':p['fid'],'lote':l,'nota':'escolhido por interseção com '+os.path.basename(ld)}
        return None
    if k=='F':  # dentro de PP/PU do SNIT (confirmado depois por factos.planos)
        from factos import planos,DTCC
        PL=[p for p in json.load(open(f'{P}/terrenos/snit-pp-pu-aml.json')) if DTCC[slug] in p['dtcc']];R.shuffle(PL)
        for pl in PL[:12]:
            a,b,c,d=pl['bbox'];bb=transform(to3763,box(a,b,c,d))
            pool=[(p,g) for p,g in crus if g.intersects(bb) and not cat(p,'verde','canal','infraestrut') and p['fid'] not in usados_fid];R.shuffle(pool)
            for p,g in pool[:6]:
                w,h=R.choice(TAM[:3]);pt=ponto_dentro(g.intersection(bb),max(w,h)/2+3,100)
                if not pt: continue
                l=lote(pt,w,h)
                if not cobre(l): continue
                pls=planos(slug,transform(to4326,l))
                if any(x['idigt']==pl['idigt'] and x['pontos_dentro_de_5']==5 for x in pls):
                    return {'tipo':'com plano de pormenor ou urbanização','designacao_base':p['designacao_no_plano'],'fid_base':p['fid'],'lote':l,'nota':'dentro de '+pl['tipo']+' '+pl['nome']}
        return None
ORD=['A','C','B','F','D','E','G','A']
out=[]
for n in range(NN):
    k=ORD[(n+idx)%7] if n<7 else 'A'
    t=None
    for kk in [k]+[a for a in 'ABCGFDE' if a!=k]:
        t=add_tipo(kk,[o.get('fid_base') for o in out])
        if t:
            c=transform(to3763,t['lote']) if False else t['lote'];centros.append(c.centroid);break
    out.append(t or {'tipo':TIPOS.get(k,(k,))[0],'falta':'sem polígono novo adequado'})
for i,t in enumerate(out,1):
    t['id']=f'{slug}-p{i}'
    if 'lote' in t:
        g=transform(to4326,t['lote']);t['lote']=mapping(g);c=g.centroid;t['centro']=[round(c.x,6),round(c.y,6)]
        t['factos']=factos(slug,g)
    print(t['id'],t['tipo'],t.get('designacao_base','')[:70],t.get('falta',''),flush=True)
os.makedirs(f'{P}/independente/bruto',exist_ok=True)
json.dump({'municipio':slug,'seed':seed,'metodo':'independente/lote2/scripts/selecionar2.py','lotes':out},open(f'{P}/independente/lote2/bruto/{slug}.json','w'),ensure_ascii=False,indent=1)
