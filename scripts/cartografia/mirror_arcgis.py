#!/usr/bin/env python3
"""Espelha camadas ArcGIS MapServer para GeoJSON próprio, em duas versões:
  <slug>.calc.geojson  geometria original do serviço (só coordenadas a 1e-7° ≈ 1 cm) -> classe, condicionantes, áreas, interseções
  <slug>.vis.geojson   simplificada (~1,5 m, 5 casas) -> só desenho do mapa
Validação antes de substituir (por camada): esquema (campos), nº de elementos, área total, extensão (limite ±2 %),
geometrias válidas. Se falhar, mantém a versão anterior, regista em FALHAS.json e sai com código 2 (a Action abre issue, não PR).
Uso: mirror_arcgis.py mirror_sources_X.json OUTDIR [--tol 0.02]"""
import json,sys,time,hashlib,os,urllib.request,urllib.parse,datetime
from shapely.geometry import shape,mapping
from shapely.ops import unary_union
import ssl
CTX=None  # só definido com --sem-tls (uso único, autorizado pelo PA a 2026-12-17; nunca por defeito, nem na Action)
def q(url,p,tries=3,path="/query"):
    for i in range(tries):
        try: return json.load(urllib.request.urlopen(urllib.parse.quote(url,safe=":/%")+path+"?"+urllib.parse.urlencode(p),timeout=90,context=CTX))
        except Exception as e: err=e; time.sleep(3)
    raise err
def rnd(c,n):
    c=list(c)
    return [rnd(x,n) for x in c] if isinstance(c[0],(list,tuple)) else [round(v,n) for v in c]
def stats(feats):
    gs=[shape(f["geometry"]) for f in feats if f.get("geometry")]
    if not gs: return {"area":0,"bbox":None,"invalidas":0,"campos":[]}
    u=unary_union([reparar(g) if not g.is_valid else g for g in gs])
    return {"area":u.area,"bbox":list(u.bounds),"invalidas":sum(not g.is_valid for g in gs),"campos":sorted(feats[0]["properties"].keys())}
def xy(c):
    return [xy(x) for x in c] if isinstance(c[0],list) else c[:2]
def fetch_ogc(base,param,values,limit=200):
    """OGC API Features (DGT): um pedido paginado por valor do filtro (ex.: municipio, ou bbox da AML).
    A API devolve no máximo 200 por página: pagina até página vazia ou offset>=numberMatched (nunca pelo limit pedido).
    Com param=bbox o filtro é espacial e completo; o filtro municipio subestima e depende da coleção."""
    feats=[]
    for v in values:
        off=0
        while True:
            d=q(base,{"f":"json",param:v,"limit":limit,"offset":off},path="/items")
            fs=d.get("features",[])
            for f in fs:
                if f.get("geometry") and f["geometry"].get("coordinates"): f["geometry"]["coordinates"]=xy(f["geometry"]["coordinates"])
                f["properties"]["_filtro"]=v
            feats+=fs; off+=len(fs)
            if not fs or off>=d.get("numberMatched",off): break
    return feats
def aviso_ogc(l,feats,bbox):
    """Cruza a recolha por municipio com a consulta espacial à caixa da AML (numberMatched e ids).
    Elementos cujo bbox próprio fica fora da caixa (ex.: linha de OEIRAS a norte) são descontados.
    É AVISO e não falha: a caixa apanha também concelhos vizinhos, por isso só os ids dos concelhos pedidos entram na comparação."""
    from shapely.geometry import box
    cx=",".join(map(str,bbox)); B=box(*bbox)
    n=q(l["ogcapi"],{"f":"json","bbox":cx,"limit":1},path="/items").get("numberMatched")
    na=lambda t:str(t or "").strip().upper()
    pedidos={na(v) for v in l["valores"]}
    dentro={f.get("id") for f in feats if f.get("geometry") and shape(f["geometry"]).envelope.intersects(B)}
    espacial={f.get("id") for f in fetch_ogc(l["ogcapi"],"bbox",[cx]) if na(f["properties"].get("municipio")) in pedidos}
    if dentro==espacial: return None
    return f'{l["slug"]}: por municipio {len(dentro)} dentro da caixa ({len(feats)-len(dentro)} fora), por caixa {len(espacial)} dos mesmos concelhos (numberMatched {n}); só município {sorted(map(str,dentro-espacial))[:5]}, só caixa {sorted(map(str,espacial-dentro))[:5]}'
def fetch(url,bbox=None):
    sp={"geometry":",".join(map(str,bbox)),"geometryType":"esriGeometryEnvelope","inSR":4326,"spatialRel":"esriSpatialRelIntersects"} if bbox else {}
    n=q(url,{"where":"1=1","returnCountOnly":"true","f":"json",**sp})["count"]; feats=[];off=0
    size=500
    while off<n:
        try: d=q(url,{"where":"1=1","outFields":"*","outSR":4326,"f":"geojson","resultOffset":off,"resultRecordCount":size,"geometryPrecision":7,**sp},tries=2)
        except Exception:
            if size==1: raise
            size=max(1,size//4); continue
        if "features" not in d:
            if size==1: raise Exception(str(d)[:100])
            size=max(1,size//4); continue
        for f in d["features"]:
            if f.get("geometry") and f["geometry"].get("coordinates"): f["geometry"]["coordinates"]=xy(f["geometry"]["coordinates"])
        feats+=d["features"]; off+=size
    assert len(feats)==n,(len(feats),n)
    return feats
def dump(feats,prec,simp=None):
    out=[]
    for f in feats:
        g=f.get("geometry")
        if g:
            if simp:
                s=shape(g).simplify(simp,preserve_topology=True)
                if s.is_empty: s=shape(g)
                g=mapping(s)
            g={"type":g["type"],"coordinates":rnd(g["coordinates"],prec)}
        out.append({"type":"Feature","properties":f["properties"],"geometry":g})
    return json.dumps({"type":"FeatureCollection","features":out},separators=(",",":"),ensure_ascii=False).encode()
def reparar(g):
    """Repara sem perder área: buffer(0) pode eliminar lóbulos de polígonos auto-intersectados (Lisboa ARU perdia 4,65 km²)."""
    from shapely.validation import make_valid
    v=make_valid(g)
    if g.geom_type.endswith("Polygon"):
        ps=[x for x in getattr(v,"geoms",[v]) if x.geom_type.endswith("Polygon")]
        v=unary_union(ps) if ps else g.buffer(0)
    return v
TILE=0.04; MAXGZ=100_000; MAXLEVEL=4
def tiles(feats,prec,simp=None):
    """Quadtree adaptativo: tiles de 0,04° subdivididos (até 4 níveis) enquanto o gzip > 100 KB. Chave '<nivel>_<tx>_<ty>' (lado = 0,04/2^nivel).
    Cada tile tem as partes cortadas à célula (soma das áreas preservada); _fid liga pedaços do mesmo elemento."""
    import math,gzip
    from shapely.geometry import box
    from shapely.ops import unary_union as uu
    base=[]
    for k,f in enumerate(feats):
        if not f.get("geometry"): continue
        g=shape(f["geometry"]); g=g if g.is_valid else reparar(g)
        base.append((k,f["properties"],g))
    def kind(g): return ("Polygon","MultiPolygon") if g.geom_type.endswith("Polygon") else ("LineString","MultiLineString") if g.geom_type.endswith("LineString") else ("Point","MultiPoint")
    def clip(g,b):
        if b.contains(g): return g
        p=g.intersection(b)
        if p.geom_type=="GeometryCollection":
            keep=[x for x in p.geoms if x.geom_type in kind(g)]
            p=uu(keep) if keep else p
        return None if p.is_empty or p.geom_type not in kind(g) else p
    def enc(items):
        fs=[]
        for k,pr,p in items:
            q=p.simplify(simp,preserve_topology=True) if simp else p
            if q.is_empty: continue
            m=mapping(q); pr=dict(pr); pr["_fid"]=k
            fs.append({"type":"Feature","properties":pr,"geometry":{"type":m["type"],"coordinates":rnd(m["coordinates"],prec)}})
        return json.dumps({"type":"FeatureCollection","features":fs},separators=(",",":"),ensure_ascii=False).encode() if fs else None
    out={}
    def rec(lv,tx,ty,items):
        t=TILE/2**lv; b=box(tx*t,ty*t,(tx+1)*t,(ty+1)*t)
        its=[]
        for k,pr,g in items:
            p=clip(g,b)
            if p is not None: its.append((k,pr,p))
        if not its: return
        data=enc(its)
        if data is None: return
        if lv<MAXLEVEL and len(gzip.compress(data,6))>MAXGZ:
            for dx in (0,1):
                for dy in (0,1): rec(lv+1,tx*2+dx,ty*2+dy,its)
        else: out[f"{lv}_{tx}_{ty}"]=data
    xs=[g.bounds for _,_,g in base]
    if not xs: return out
    for tx in range(math.floor(min(b[0] for b in xs)/TILE),math.floor(max(b[2] for b in xs)/TILE)+1):
        for ty in range(math.floor(min(b[1] for b in xs)/TILE),math.floor(max(b[3] for b in xs)/TILE)+1):
            bb=box(tx*TILE,ty*TILE,(tx+1)*TILE,(ty+1)*TILE)
            rec(0,tx,ty,[x for x in base if x[2].bounds[0]<=bb.bounds[2] and x[2].bounds[2]>=bb.bounds[0] and x[2].bounds[1]<=bb.bounds[3] and x[2].bounds[3]>=bb.bounds[1]])
    return out
def check(old,new,tol):
    e=[]
    if not old: return e
    if new["n"]==0: e.append("camada vazia")
    if abs(new["n"]-old["elementos"])>max(1,tol*old["elementos"]): e.append(f'elementos {old["elementos"]}->{new["n"]}')
    if old["area"] and abs(new["area"]-old["area"])/old["area"]>tol: e.append(f'área {old["area"]:.3e}->{new["area"]:.3e}')
    if old.get("bbox") and new["bbox"]:
        d=max(abs(a-b) for a,b in zip(old["bbox"],new["bbox"]))
        if d>0.02*max(old["bbox"][2]-old["bbox"][0],old["bbox"][3]-old["bbox"][1]): e.append("extensão mudou >2 %")
    if set(old["campos"])-set(new["campos"]): e.append("campos em falta: "+",".join(set(old["campos"])-set(new["campos"])))
    if new["invalidas"]>old.get("invalidas",0)+max(1,0.01*new["n"]): e.append("geometrias inválidas")
    return e
def main(src,out,tol=0.02):
    cfg=json.load(open(src)); os.makedirs(out,exist_ok=True); changed=0; falhas={}
    mp=os.path.join(out,"manifest.json"); man=json.load(open(mp)) if os.path.exists(mp) else {}
    for l in cfg["layers"]:
        s=l["slug"]; url=l["geojson_url"] if l.get("geojson_url") else l["geojson_origem"] if l.get("geojson") else l["ogcapi"] if l.get("ogcapi") else f'{l["service"]}/{l["id"]}'
        try:
            feats=[dict(f,geometry=dict(f["geometry"],coordinates=xy(f["geometry"]["coordinates"]))) if f.get("geometry") else f for f in json.load(urllib.request.urlopen(l["geojson_url"],timeout=120,context=CTX))["features"]] if l.get("geojson_url") else json.load(open(os.path.join(os.path.dirname(os.path.abspath(src)),l["geojson"])))["features"] if l.get("geojson") else fetch_ogc(l["ogcapi"],l["param"],l["valores"]) if l.get("ogcapi") else fetch(url,l.get("bbox") or cfg.get("bbox")); st=stats(feats); st["n"]=len(feats)
        except Exception as e:
            falhas[s]=["pedido falhou: "+str(e)[:150]]; continue
        if l.get("ogcapi") and l.get("param")=="municipio" and cfg.get("bbox"):
            try:
                av=aviso_ogc(l,feats,cfg["bbox"])
                if av: print("AVISO",av)
            except Exception as e: print("AVISO",s,"validação por caixa indisponível:",str(e)[:100])
        err=check(man.get(s),st,tol)
        if err: falhas[s]=err; continue
        calc=dump(feats,7); h=hashlib.sha256(calc).hexdigest(); tl=man.get(s,{}).get("indice"); nt=man.get(s,{}).get("n_tiles")
        if man.get(s,{}).get("sha256")!=h or tl is None or not os.path.exists(os.path.join(out,s,"index.json")):
            import shutil
            shutil.rmtree(os.path.join(out,s),ignore_errors=True)
            tl={}
            for kind,pr,sm in (("calc",7,None),("vis",5,l.get("simplify",1.5e-5))):
                d=os.path.join(out,s,kind); os.makedirs(d)
                tt=tiles(feats,pr,sm); tl[kind]=sorted(tt)
                for k,b in tt.items(): open(os.path.join(d,k+".geojson"),"wb").write(b)
            json.dump({"tile_graus":TILE,"niveis":MAXLEVEL,"calc":tl["calc"],"vis":tl["vis"]},open(os.path.join(out,s,"index.json"),"w"),separators=(",",":"))
            nt={k:len(v) for k,v in tl.items()}
            changed+=1
        man[s]={"fonte":url,"entidade":cfg["entidade"],"licenca":cfg["licenca"],"elementos":st["n"],"area":st["area"],"bbox":st["bbox"],"campos":st["campos"],"invalidas":st["invalidas"],"sha256":h,"mirror":f"{s}/{{kind}}/{{nivel}}_{{tx}}_{{ty}}.geojson","indice":f"{s}/index.json","n_tiles":nt,"recolhido":datetime.date.today().isoformat(),**({"tls_verificado":False,"nota_tls":"obtido com o certificado do servidor expirado e a verificação TLS desligada (autorizado pelo utilizador, 2026-12-17); a Action volta a validar e substitui quando o certificado for renovado"} if CTX else {})}
    json.dump(man,open(mp,"w"),indent=1,ensure_ascii=False)
    fp=os.path.join(out,"FALHAS.json")
    if falhas: json.dump(falhas,open(fp,"w"),indent=1,ensure_ascii=False)
    elif os.path.exists(fp): os.remove(fp)
    print("CHANGED",changed,"FALHAS",len(falhas)); return 2 if falhas else 0
if __name__=="__main__":
    a=[x for x in sys.argv[1:] if x!="--sem-tls"]
    if "--sem-tls" in sys.argv:
        CTX=ssl.create_default_context(); CTX.check_hostname=False; CTX.verify_mode=ssl.CERT_NONE
    sys.exit(main(a[0],a[1],float(a[3]) if len(a)>3 else 0.02))
