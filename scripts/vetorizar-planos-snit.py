#!/usr/bin/env python3
"""Vetoriza os limites dos PP/PU em vigor da AML a partir da camada Limite_do_IGT dos WMS da DGT.
Uso: python3 vetorizar_planos.py [--workers 4]
Saidas (na pasta do script): aml-pp-pu-limites.geojson, falhas.json, cache/ (PNG por plano/tile)."""
import json,os,sys,time,io,datetime,urllib.parse,urllib.request,ssl
from concurrent.futures import ThreadPoolExecutor
import numpy as np,cv2
from PIL import Image
from pyproj import Transformer
from shapely.geometry import Polygon,MultiPolygon,box,shape,mapping
from shapely.ops import unary_union,transform as shp_transform
from shapely import set_precision

HERE=os.path.dirname(os.path.abspath(__file__))
SRC=os.environ.get('SNIT_PP_PU','/mnt/project-files/prova/terrenos/snit-pp-pu-aml.json')  # lista do SNIT (GetInstrumentsAsync, tipos 6 e 7, em vigor)
CACHE=os.path.join(HERE,'cache');os.makedirs(CACHE,exist_ok=True)
MUN={'1502':'Alcochete','1503':'Almada','1115':'Amadora','1504':'Barreiro','1105':'Cascais','1106':'Lisboa','1107':'Loures','1109':'Mafra','1506':'Moita','1507':'Montijo','1116':'Odivelas','1110':'Oeiras','1508':'Palmela','1510':'Seixal','1511':'Sesimbra','1512':'Setúbal','1111':'Sintra','1114':'Vila Franca de Xira'}
T_IN=Transformer.from_crs(4326,3763,always_xy=True);T_OUT=Transformer.from_crs(3763,4326,always_xy=True)
CTX=ssl.create_default_context()
TILE=2000

CAT={str(r['code']):r['endpoint'] for r in json.load(open('/home/user/consulta-de-solo/data/aml-plan-catalog.json'))['records']}
def wms_url(p):
    # o sufixo final (_1/_2) e a versao do servico: usar o endpoint do catalogo (leitura) quando existe
    return CAT.get(str(p['idigt'])) or wms_url0(p)
def wms_url0(p): return f"https://servicos.dgterritorio.pt/sdisnitWMS{p['tipo']}{p['idType']}_{p['dtcc'][0]}_{p['idigt']}_1/wmservice.aspx"

def get(url,tries=6):
    err=None
    for i in range(tries):
        try:
            return urllib.request.urlopen(url,timeout=90,context=CTX).read()
        except Exception as e:
            err=e;time.sleep(2*(i+1))
    raise err

def getmap_tile(base,bb,w,h):
    q=urllib.parse.urlencode({'SERVICE':'WMS','VERSION':'1.1.1','REQUEST':'GetMap','LAYERS':'Limite_do_IGT','STYLES':'','SRS':'EPSG:3763','BBOX':','.join(f'{v:.3f}' for v in bb),'WIDTH':w,'HEIGHT':h,'FORMAT':'image/png','TRANSPARENT':'true'})
    for i in range(4):
        b=get(base+'?'+q)
        try:
            return np.array(Image.open(io.BytesIO(b)).convert('RGBA'))[...,3]>0
        except Exception: time.sleep(2)  # resposta nao-imagem (erro XML): repetir
    raise RuntimeError('resposta nao e imagem: '+b[:120].decode('utf8','ignore'))

def mosaic(p,pad):
    a,b,c,d=p['bbox']
    xs,ys=zip(*[T_IN.transform(x,y) for x in(a,c) for y in(b,d)])
    ext=max(max(xs)-min(xs),max(ys)-min(ys))
    res=min(1.0,max(0.25,ext/2500))
    x0,x1=min(xs)-pad,max(xs)+pad;y0,y1=min(ys)-pad,max(ys)+pad
    W=int(np.ceil((x1-x0)/res));H=int(np.ceil((y1-y0)/res))
    x1=x0+W*res;y1=y0+H*res
    M=np.zeros((H,W),bool);base=wms_url(p)
    for ty in range(0,H,TILE):
        for tx in range(0,W,TILE):
            w=min(TILE,W-tx);h=min(TILE,H-ty)
            bb=(x0+tx*res,y1-(ty+h)*res,x0+(tx+w)*res,y1-ty*res)
            M[ty:ty+h,tx:tx+w]=getmap_tile(base,bb,w,h)
    return M,(x0,y1,res)

def poligonos(M,geo):
    x0,y1,res=geo
    k=np.ones((3,3),np.uint8)
    line=cv2.dilate(M.astype(np.uint8),k)
    pad=np.pad(line,1)
    inv=(pad==0).astype(np.uint8)
    n,lab=cv2.connectedComponents(inv,connectivity=4)
    outside=(lab==lab[0,0])
    filled=(~outside).astype(np.uint8)[1:-1,1:-1]
    filled=cv2.erode(filled,k)
    cs,hier=cv2.findContours(filled,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
    polys=[];
    def conv(c): return [(x0+(pt[0][0]+0.5)*res,y1-(pt[0][1]+0.5)*res) for pt in c]
    outers={}
    for i,c in enumerate(cs):
        if hier[0][i][3]==-1 and len(c)>=4: outers[i]=[conv(c),[]]
    for i,c in enumerate(cs):
        if hier[0][i][3]!=-1 and hier[0][i][3] in outers and len(c)>=4: outers[hier[0][i][3]][1].append(conv(c))
    for sh,holes in outers.values():
        pg=Polygon(sh,holes).buffer(0)
        if pg.area>0: polys.append(pg)
    return unary_union(polys),res

def processar(p):
    ident=p['idigt']
    pad=60.0
    for tentativa in range(3):
        M,geo=mosaic(p,pad)
        if M[0,:].any() or M[-1,:].any() or M[:,0].any() or M[:,-1].any(): pad*=3;continue  # linha toca o bordo: alargar
        break
    else: raise RuntimeError('limite toca bordo do mosaico apos alargar')
    if not M.any(): raise RuntimeError('GetMap vazio (sem pixeis de limite)')
    g,res=poligonos(M,geo)
    if g.is_empty: raise RuntimeError('poligono vazio')
    area_px=g.area
    tol=min(0.5,res)  # simplificacao <=1 m (usa 0.5 m)
    g=g.simplify(tol,preserve_topology=True)
    g=shp_transform(lambda x,y:T_OUT.transform(x,y),g)
    g=set_precision(g,1e-6)
    return g,res,area_px

def props(p,g,res,area):
    din=p['dinamica'];prim=[d for d in din if d['condicao'].startswith('1ª PUBLICAÇÃO')]
    last=sorted(din,key=lambda d:d['data'])[-1] if din else None
    conds=[d['condicao'].upper() for d in din]
    flag=lambda ks:[d['condicao'] for d in din if any(k in d['condicao'].upper() for k in ks)]
    return {'idigt':p['idigt'],'tipo':p['tipo'],'nome':p['nome'],'municipio':'; '.join(MUN.get(c,c) for c in p['dtcc']),'dtcc':p['dtcc'],
      'diploma':({'dr':prim[0]['dr'],'data':prim[0]['data']} if prim else None),
      'ultima_dinamica':({'condicao':last['condicao'],'dr':last['dr'],'data':last['data']} if last else None),
      'fonte':wms_url(p),'metodo':'vetorizado do WMS','data_recolha':datetime.date.today().isoformat(),
      'resolucao_m':res,'area_m2_aprox':round(area),
      'dinamica_suspensao':flag(['SUSPENS']),'dinamica_revogacao':flag(['REVOG']),'dinamica_nao_eficaz':flag(['NÃO EFICAZ','NAO EFICAZ','INEFIC']),
      'dinamica_normas_provisorias':flag(['NORMAS PROVIS']),'dinamica_completa':din}

def main():
    P=json.load(open(SRC));nw=4
    if '--workers' in sys.argv: nw=int(sys.argv[sys.argv.index('--workers')+1])
    feats=[];falhas=[]
    fp=os.path.join(HERE,'aml-pp-pu-limites.geojson')
    if os.path.exists(fp) and '--force' not in sys.argv:  # retoma: so processa o que falta
        feats=json.load(open(fp))['features'];have={f['properties']['idigt'] for f in feats};P=[p for p in P if p['idigt'] not in have]
    def job(p):
        try:
            g,res,a=processar(p);return p,g,res,a,None
        except Exception as e: return p,None,None,None,str(e)[:200]
    with ThreadPoolExecutor(nw) as ex:
        for p,g,res,a,err in ex.map(job,P):
            if err: falhas.append({'idigt':p['idigt'],'nome':p['nome'],'erro':err});print('FALHA',p['idigt'],err,flush=True)
            else:
                feats.append({'type':'Feature','properties':props(p,g,res,a),'geometry':mapping(g)});print('ok',p['idigt'],res,flush=True)
    feats.sort(key=lambda f:(f['properties']['municipio'],f['properties']['tipo'],f['properties']['idigt']))
    json.dump({'type':'FeatureCollection','name':'aml-pp-pu-limites','crs':{'type':'name','properties':{'name':'urn:ogc:def:crs:OGC:1.3:CRS84'}},'features':feats},open(os.path.join(HERE,'aml-pp-pu-limites.geojson'),'w'),ensure_ascii=False,separators=(',',':'))
    json.dump(falhas,open(os.path.join(HERE,'falhas.json'),'w'),ensure_ascii=False,indent=1)
    print(len(feats),'obtidos',len(falhas),'falhas')
if __name__=='__main__': main()
