"""Factos espaciais de um lote de teste (polígono WGS84), a partir de fontes oficiais e das cópias próprias.
Uso como módulo: factos(slug, geom_wgs84) -> dict. Só leitura; nada é inferido."""
import json,os,math,time,urllib.request,urllib.parse,warnings
warnings.filterwarnings('ignore')
from shapely.geometry import shape,mapping,box
from shapely.ops import transform,unary_union
import pyproj
to3763=pyproj.Transformer.from_crs(4326,3763,always_xy=True).transform
ESP='/mnt/project-files/cartografia/dados-espelho'
SUB='/mnt/project-files/cartografia/dados'
OGC='https://ogcapi.dgterritorio.gov.pt/collections/'
def get(u):
    for k in range(6):
        try: return json.load(urllib.request.urlopen(u,timeout=120))
        except Exception as e:
            if k==5: raise
            time.sleep(4*(k+1))
def mirror(layerdir,g):
    """Lê a cópia em quadrículas (index.json + calc/<nivel>_<tx>_<ty>.geojson) e devolve as features que tocam g."""
    idx=os.path.join(layerdir,'index.json')
    if not os.path.exists(idx): return None
    I=json.load(open(idx));T=I.get('tile_graus',0.04);x0,y0,x1,y1=g.bounds;parts={}
    for k in I['calc']:
        n,tx,ty=map(int,k.split('_'));t=T/2**n
        if tx*t>x1 or (tx+1)*t<x0 or ty*t>y1 or (ty+1)*t<y0: continue
        for f in json.load(open(os.path.join(layerdir,'calc',k+'.geojson')))['features']:
            fid=f['properties'].get('_fid',id(f));parts.setdefault(fid,[]).append(f)
    out=[]
    for fid,fs in parts.items():
        geom=unary_union([shape(f['geometry']).buffer(0) for f in fs])
        if geom.intersects(g): out.append((fs[0]['properties'],geom))
    return out
def ogc(coll,g,pad=0.0):
    x0,y0,x1,y1=g.bounds
    d=get(OGC+coll+'/items?'+urllib.parse.urlencode({'bbox':f'{x0-pad},{y0-pad},{x1+pad},{y1+pad}','limit':100,'f':'json'}))
    return [(f['properties'],shape(f['geometry']).buffer(0) if f['geometry']['type'].endswith('Polygon') else shape(f['geometry'])) for f in d['features']]
def area_m2(a): return round(transform(to3763,a).area,1)
def dist_m(a,b): return round(transform(to3763,a).distance(transform(to3763,b)),1)
def factos(slug,g):
    F={'area_lote_m2':area_m2(g)}
    crus=json.load(open(f'/tmp/w/crus/{slug}.json'))['features']
    F['crus']=[]
    for f in crus:
        s=shape(f['geometry']).buffer(0)
        if s.intersects(g):
            p=f['properties'];a=area_m2(s.intersection(g))
            if a>0.5: F['crus'].append({'fid':p['fid'],'designacao':p['designacao_no_plano'],'classe':p['classe_2021'],'categoria':p['categoria_2021'],'data':p['data_pub_origem'][:10],'deposito':p['registo_ou_deposito'],'escala':p['escala_origem'],'area_m2':a})
    gp=transform(to3763,g)
    near=[]
    for f in crus:
        s=transform(to3763,shape(f['geometry']).buffer(0));d=s.exterior.distance(gp) if hasattr(s,'exterior') else s.boundary.distance(gp)
        if d<15 and f['properties']['fid'] not in [c['fid'] for c in F['crus']]: near.append({'designacao':f['properties']['designacao_no_plano'],'dist_m':round(s.distance(gp),1)})
    F['crus_vizinhas_15m']=near
    # subzonas da cartografia própria
    sp=os.path.join(SUB,slug+'.geojson')
    if os.path.exists(sp):
        F['subzonas']=[{k:v for k,v in f['properties'].items() if k in('camada','subzona','rotulo')}|{'area_m2':area_m2(shape(f['geometry']).buffer(0).intersection(g))} for f in json.load(open(sp))['features'] if shape(f['geometry']).buffer(0).intersects(g)]
    if slug=='barreiro':
        F['uopg']=[{'uopg':f['properties']['uopg'],'nome':f['properties']['nome'],'estado':f['properties']['estado'],'area_m2':area_m2(shape(f['geometry']).buffer(0).intersection(g))} for f in json.load(open('/mnt/project-files/prova/barreiro/barreiro-uopg.geojson'))['features'] if shape(f['geometry']).buffer(0).intersects(g)]
    # condicionantes nacionais (cópias)
    C={}
    for lay,d in [('REN (DGT/SRUP)','nacional-dgt-srup/ren-areal'),('RAN (DGT/SRUP)','nacional-dgt-srup/ran'),('Cheia 100 anos fluvial (APA)','nacional-apa/inundacao-100anos-fluvial'),('Cheia 100 anos costeira (APA)','nacional-apa/inundacao-100anos-costeira'),('Cheia 20 anos (APA)','nacional-apa/inundacao-20anos'),('Cheia 1000 anos (APA)','nacional-apa/inundacao-1000anos'),('POC área (APA)','nacional-apa/poc-area'),('ZPE (ICNF)','nacional-icnf/zpe'),('ZEC/SIC (ICNF)','nacional-icnf/sic'),('Área protegida (ICNF)','nacional-icnf/rnap'),('AUGI (DGT)','nacional-dgt/augi'),('Regime florestal (DGT)','nacional-dgt/regime-florestal')]:
        r=mirror(os.path.join(ESP,d),g)
        if r is None: C[lay]='sem cópia'; continue
        C[lay]=[{'area_m2':area_m2(geom.intersection(g)),'atributos':{k:v for k,v in p.items() if k in('designacao','tipologia','serv_lei','serv_data','legenda_1','nome','NOME','name','Nome','municipio','categoria','classe','ecossistema','tipo')}} for p,geom in r if area_m2(geom.intersection(g))>0.5]
    # municipais (cópias próprias)
    md=os.path.join(ESP,slug)
    if os.path.isdir(md):
        for lay in sorted(os.listdir(md)):
            if lay in('manifest.json','classificacao-solo'): continue
            r=mirror(os.path.join(md,lay),g)
            if r is None: continue
            hits=[{'area_m2':area_m2(geom.intersection(g)),'atributos':{k:v for k,v in p.items() if not k.startswith('_') and k.lower() not in('objectid','shape','st_area(shape)','st_length(shape)','shape_length','shape_area','globalid')}} for p,geom in r]
            hits=[h for h in hits if h['area_m2']>0.5 or lay in('loteamentos',)]
            if hits and all('TI' in h['atributos'] and 'INDICE_SEQUENCIAL_PC' in h['atributos'] for h in hits):
                # serviço SARUP do Seixal: todas as camadas devolvem o conjunto inteiro; agrupar uma vez por TI
                if slug+':SARUP' in C: continue
                C[slug+':SARUP']=[{'area_m2':h['area_m2'],'atributos':{'TI':h['atributos']['TI'],'H3':h['atributos'].get('H3'),'H4':h['atributos'].get('H4')}} for h in hits]
                continue
            C[slug+':'+lay]=hits
    # SRUP lineares e outros (OGC DGT, consulta direta)
    pad=0.0015
    for coll,lab in [('srup_rede_viaria','Rede rodoviária nacional'),('srup_rede_ferroviaria','Rede ferroviária'),('srup_rede_eletrica','Rede elétrica'),('srup_aeronautica','Servidão aeronáutica'),('srup_defesa_militar_zonas','Defesa militar (zonas)'),('srup_perigosidade_inc_rural','Perigosidade de incêndio rural'),('srup_areas_protegidas','Áreas protegidas (SRUP)'),('srup_zpe','ZPE (SRUP)'),('srup_zec','ZEC (SRUP)'),('srup_arvores_areal','Árvores de interesse público')]:
        try: r=ogc(coll,g,pad if coll in('srup_rede_viaria','srup_rede_ferroviaria','srup_rede_eletrica') else 0)
        except Exception as e: C[lab]='falha: '+str(e)[:60]; continue
        hits=[]
        for p,geom in r:
            if geom.geom_type.endswith('Polygon'):
                a=area_m2(geom.intersection(g))
                if a>0.5: hits.append({'area_m2':a,'atributos':{k:p.get(k) for k in('designacao','servidao','tipologia','serv_lei','classifica','legenda','classe','gridcode','perigosidade') if p.get(k) not in(None,'',' ')}})
            else:
                dd=dist_m(geom,g)
                if dd<=150: hits.append({'dist_m':dd,'atributos':{k:p.get(k) for k in('designacao','servidao','tipologia','serv_lei') if p.get(k)}})
        C[lab]=hits
    F['condicionantes']=C
    try: F['planos_snit']=planos(slug,g)
    except Exception as e: F['planos_snit']='falha: '+str(e)[:60]
    return F

DTCC={'alcochete':'1502','almada':'1503','amadora':'1115','barreiro':'1504','cascais':'1105','lisboa':'1106','loures':'1107','mafra':'1109','moita':'1506','montijo':'1507','odivelas':'1116','oeiras':'1110','palmela':'1508','seixal':'1510','sesimbra':'1511','setubal':'1512','sintra':'1111','vila-franca-de-xira':'1114'}
import re
def planos(slug,g):
    """PP/PU do SNIT cujo retângulo toca o lote; confirma com GetFeatureInfo na camada Limite_do_IGT em 5 pontos do lote."""
    P=json.load(open('/mnt/project-files/prova/terrenos/snit-pp-pu-aml.json'));out=[]
    x0,y0,x1,y1=g.bounds;c=g.centroid
    pts=[(c.x,c.y),(x0+(x1-x0)*.1,y0+(y1-y0)*.1),(x1-(x1-x0)*.1,y0+(y1-y0)*.1),(x0+(x1-x0)*.1,y1-(y1-y0)*.1),(x1-(x1-x0)*.1,y1-(y1-y0)*.1)]
    for p in P:
        if DTCC[slug] not in p['dtcc']: continue
        a,b,cc,d=p['bbox']
        if a>x1 or cc<x0 or b>y1 or d<y0: continue
        url=f"https://servicos.dgterritorio.pt/sdisnitWMS{p['tipo']}{p['idType']}_{DTCC[slug]}_{p['idigt']}_1/wmservice.aspx"
        dentro=0;erro=None
        for x,y in pts:
            e=0.00005
            q=url+'?'+urllib.parse.urlencode({'SERVICE':'WMS','VERSION':'1.1.1','REQUEST':'GetFeatureInfo','LAYERS':'Limite_do_IGT','QUERY_LAYERS':'Limite_do_IGT','SRS':'EPSG:4326','BBOX':f'{x-e},{y-e},{x+e},{y+e}','WIDTH':11,'HEIGHT':11,'X':5,'Y':5,'INFO_FORMAT':'text/xml'})
            try:
                t=urllib.request.urlopen(q,timeout=60).read().decode('utf8','ignore')
                if 'IDIGT' in t: dentro+=1
            except Exception as ex: erro=str(ex)[:60]
        out.append({'tipo':p['tipo'],'nome':p['nome'],'idigt':p['idigt'],'pontos_dentro_de_5':dentro,'erro':erro,'dinamica':p['dinamica'][:3]})
    return out
