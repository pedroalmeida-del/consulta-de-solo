#!/usr/bin/env python3
"""Validacao: (a) 3 pontos dentro + 3 fora por plano via GetFeatureInfo ao vivo; (b) comparacao com factos.planos_snit dos 113 lotes.
Saidas: validacao_a.json, validacao_b.json"""
import json,glob,os,sys,urllib.parse,urllib.request,ssl,time,re
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
from shapely.geometry import shape,Point,Polygon
from shapely.ops import transform
HERE=os.path.dirname(os.path.abspath(__file__))
T_IN=Transformer.from_crs(4326,3763,always_xy=True);T_OUT=Transformer.from_crs(3763,4326,always_xy=True)
G=json.load(open(os.path.join(HERE,'aml-pp-pu-limites.geojson')))['features']
def g3763(f): return transform(lambda x,y,z=None:T_IN.transform(x,y),shape(f['geometry']))
def fi(base,x,y,idigt):
    """GetFeatureInfo em EPSG:3763; janela 10x10 m a 0.1 m/px, ponto no centro (tolerancia do serv. <= 0.5 m)."""
    q=urllib.parse.urlencode({'SERVICE':'WMS','VERSION':'1.1.1','REQUEST':'GetFeatureInfo','LAYERS':'Limite_do_IGT','QUERY_LAYERS':'Limite_do_IGT','SRS':'EPSG:3763','BBOX':f'{x-5},{y-5},{x+5},{y+5}','WIDTH':100,'HEIGHT':100,'X':50,'Y':50,'INFO_FORMAT':'text/xml'})
    err=None
    for i in range(5):
        try:
            t=urllib.request.urlopen(base+'?'+q,timeout=60).read().decode('utf8','ignore')
            if 'FeatureCollection' in t or 'IDIGT' in t or '<?xml' in t: return bool(re.search(r'Name="IDIGT">\s*%d<'%idigt,t)),None
            err='resposta inesperada '+t[:80]
        except Exception as e: err=str(e)[:80]
        time.sleep(2*(i+1))
    return None,err
def pontos(g,d):
    ins=g.buffer(-d);out=g.buffer(d)
    P=[]
    for k,(geom,esp) in enumerate([(ins,True),(out,False)]):
        if geom.is_empty: geom=g;esp=None
        if geom.geom_type=='MultiPolygon': geom=max(geom.geoms,key=lambda a:a.area)
        r=geom.exterior
        for fr in (.1,.45,.8):
            p=r.interpolate(fr,normalized=True);P.append((p.x,p.y,esp))
    return [(x,y,e) for x,y,e in P if e is not None]
def va(f):
    p=f['properties'];g=g3763(f);d=min(5.0,max(2.0,0.02*g.length**.5*5))
    res=[]
    for x,y,esp in pontos(g,d):
        sh,err=fi(p['fonte'],x,y,p['idigt'])
        res.append({'esperado_dentro':esp,'obtido_dentro':sh,'erro':err,'x':round(x,1),'y':round(y,1),'d_m':d})
    ok=sum(1 for r in res if r['obtido_dentro']==r['esperado_dentro']);err=sum(1 for r in res if r['erro'])
    return {'idigt':p['idigt'],'tipo':p['tipo'],'nome':p['nome'],'pontos':len(res),'ok':ok,'erros_servico':err,'detalhe':res}
def vb():
    out=[];mp={f['properties']['idigt']:(f,g3763(f)) for f in G}
    tot=0
    for fn in sorted(glob.glob('/mnt/project-files/prova/terrenos/bruto/*.json')):
        slug=os.path.basename(fn)[:-5]
        for l in json.load(open(fn))['lotes']:
            if 'factos' not in l: continue
            tot+=1
            lote=transform(lambda x,y,z=None:T_IN.transform(x,y),shape(l['lote']))
            fact={p['idigt'] for p in l['factos'].get('planos_snit',[]) if p['pontos_dentro_de_5']>0}
            parcial={p['idigt'] for p in l['factos'].get('planos_snit',[]) if p['pontos_dentro_de_5']>0 and p['pontos_dentro_de_5']<5}
            tocados={p['idigt'] for p in l['factos'].get('planos_snit',[])}
            meu={}
            for i,(f,g) in mp.items():
                if g.intersects(lote): meu[i]=lote.intersection(g).area/lote.area
            mine=set(meu)
            out.append({'id':l['id'],'factos':sorted(fact),'factos_parciais_(1-4_de_5_pontos)':sorted(parcial),'meus':{str(k):round(v,3) for k,v in meu.items()},'igual':fact==mine,'so_factos':sorted(fact-mine),'so_meus':sorted(mine-fact)})
    return tot,out
if __name__=='__main__':
    if 'a' in sys.argv:
        with ThreadPoolExecutor(4) as ex: R=list(ex.map(va,G))
        json.dump(R,open(os.path.join(HERE,'validacao_a.json'),'w'),ensure_ascii=False,indent=1)
        print('planos',len(R),'pontos',sum(r['pontos'] for r in R),'ok',sum(r['ok'] for r in R),'erros servico',sum(r['erros_servico'] for r in R))
        for r in R:
            if r['ok']<r['pontos']: print('DIF',r['idigt'],r['nome'],r['ok'],'/',r['pontos'],[ (d['esperado_dentro'],d['obtido_dentro'],d['erro']) for d in r['detalhe'] if d['obtido_dentro']!=d['esperado_dentro']])
    if 'b' in sys.argv:
        tot,out=vb();json.dump(out,open(os.path.join(HERE,'validacao_b.json'),'w'),ensure_ascii=False,indent=1)
        print('lotes',tot,'iguais',sum(o['igual'] for o in out))
        for o in out:
            if not o['igual']: print('DIF',o['id'],'so_factos',o['so_factos'],'so_meus',o['so_meus'],o['meus'],'parciais',o['factos_parciais_(1-4_de_5_pontos)'])
