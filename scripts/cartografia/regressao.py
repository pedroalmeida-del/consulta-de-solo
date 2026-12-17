#!/usr/bin/env python3
"""Regressão: pontos fixos com resposta esperada (guardada em regressao_<concelho>.json). Uso:
  regressao.py gerar  <concelho> <OUTDIR> <fonte_slug> <campo> [n]   (grava esperados a partir da cópia ATUAL validada; usar só uma vez, com o serviço oficial confirmado)
  regressao.py testar <concelho> <OUTDIR>                             (exit 2 se algum ponto mudar de resposta)"""
import json,sys,math,random
from shapely.geometry import shape,Point
T=0.04
def loc(out,slug,x,y):
    idx=json.load(open(f"{out}/{slug}/index.json")); S=set(idx["calc"]); r=[]
    for lv in range(idx["niveis"]+1):
        t=T/2**lv; k=f"{lv}_{math.floor(x/t)}_{math.floor(y/t)}"
        if k in S:
            for f in json.load(open(f"{out}/{slug}/calc/{k}.geojson"))["features"]:
                if shape(f["geometry"]).intersects(Point(x,y)): r.append(f["properties"])
            break
    return r
def main(a):
    mode,mun,out=a[0],a[1],a[2]; fn=f"regressao_{mun}.json"
    if mode=="gerar":
        slug,campo=a[3],a[4]; n=int(a[5]) if len(a)>5 else 12; random.seed(11); pts=[]
        ks=json.load(open(f"{out}/{slug}/index.json"))["calc"]
        while len(pts)<n:
            k=random.choice(ks); fs=json.load(open(f"{out}/{slug}/calc/{k}.geojson"))["features"]; g=shape(random.choice(fs)["geometry"]).representative_point()
            pts.append({"x":round(g.x,6),"y":round(g.y,6),"esperado":sorted({str(p.get(campo)) for p in loc(out,slug,g.x,g.y)})})
        json.dump({"camada":slug,"campo":campo,"pontos":pts},open(fn,"w"),indent=1,ensure_ascii=False); print("gerados",n)
    else:
        d=json.load(open(fn)); bad=0
        for p in d["pontos"]:
            r=sorted({str(q.get(d["campo"])) for q in loc(out,d["camada"],p["x"],p["y"])})
            if r!=p["esperado"]: bad+=1; print("MUDOU",p,r)
        print("regressão:",len(d["pontos"])-bad,"/",len(d["pontos"]),"iguais"); return 2 if bad else 0
sys.exit(main(sys.argv[1:]))
