#!/usr/bin/env python3
"""Build a finite coverage denominator from official CRUS polygon attributes.
No geometry is retained. A completed page sequence is not legal certification.
"""
import collections, concurrent.futures, datetime, json, re, time, unicodedata, urllib.request, urllib.parse
from pathlib import Path
CODES={"1502":"Alcochete","1503":"Almada","1115":"Amadora","1504":"Barreiro","1105":"Cascais","1106":"Lisboa","1107":"Loures","1109":"Mafra","1506":"Moita","1507":"Montijo","1116":"Odivelas","1110":"Oeiras","1508":"Palmela","1510":"Seixal","1511":"Sesimbra","1512":"Setúbal","1111":"Sintra","1114":"Vila Franca de Xira"}
BASE="https://ogcapi.dgterritorio.gov.pt/collections/crus/items"
DEADLINE=time.monotonic()+420
data=json.loads(Path("data/aml-pdm-parameter-rules.json").read_text())
def norm(s):
    return "".join(x for x in unicodedata.normalize("NFD",str(s or "")) if unicodedata.category(x)!="Mn").lower().strip()
def alias(s):
    return re.sub(r"\s+"," ",re.sub(r"[\u2010-\u2015_.,:;()/\-]+"," ",norm(s))).strip()
def read(u):
    p=urllib.parse.urlsplit(u)
    if p.scheme!="https" or p.hostname!="ogcapi.dgterritorio.gov.pt" or p.path.rstrip("/")!="/collections/crus/items":raise ValueError("unexpected URL")
    req=urllib.request.Request(u,headers={"Accept":"application/geo+json, application/json","User-Agent":"Laplace-AML-document-catalog/1.0"})
    with urllib.request.urlopen(req,timeout=18) as res:
        if urllib.parse.urlsplit(res.geturl()).hostname!="ogcapi.dgterritorio.gov.pt":raise ValueError("unexpected redirect")
        raw=res.read(16_000_001)
        if len(raw)>16_000_000:raise ValueError("response size limit")
        return json.loads(raw)
def one(entry):
    code,city=entry; groups={}; pages=0; observed=0; seen=set(); expected=None; error=None
    params={"dtcc":code,"limit":100,"f":"json","skipGeometry":"true","properties":"dtcc,municipio,designacao_no_plano,classe_2021,categoria_2021,data_pub_origem,situacao_pdm,area_ha"}
    url=BASE+"?"+urllib.parse.urlencode(params)
    while url and pages<60 and time.monotonic()<DEADLINE:
        try:
            if url in seen:raise ValueError("pagination cycle")
            seen.add(url); j=read(url);fs=j.get("features")
            if not isinstance(fs,list):raise ValueError("invalid feature response")
            if pages==0:expected=j.get("numberMatched")
            for f in fs:
                p=f.get("properties") or {}
                if str(p.get("dtcc"))!=code or norm(p.get("municipio"))!=norm(city):raise ValueError("municipality filter failed or missing attributes")
                k=tuple(str(p.get(field) or "") for field in ("classe_2021","categoria_2021","designacao_no_plano","data_pub_origem","situacao_pdm"))
                row=groups.setdefault(k,{"polygons":0,"reportedAreaHa":0.0})
                row["polygons"]+=1
                try:row["reportedAreaHa"]+=float(p.get("area_ha") or 0)
                except (TypeError,ValueError):pass
                observed+=1
            pages+=1
            nxt=next((x.get("href") for x in j.get("links",[]) if x.get("rel")=="next"),None)
            url=urllib.parse.urljoin(url,nxt) if nxt else None
            if url:time.sleep(2.5)
        except Exception as e:
            error=type(e).__name__+": "+str(e)[:250];break
    completed=not url and not error and observed>0 and (not isinstance(expected,int) or observed==expected)
    rows=[]
    for k,v in sorted(groups.items()):
        cl,cat,des,version,status=k
        keys={alias(des)}-{""}
        pool=[r for r in data["rules"] if r["municipio"]==norm(city) and r.get("target","zone")=="zone"]
        matches=[r for r in pool if any(alias(a) in keys for a in r["aliases"])]
        if not matches:matches=[r for r in pool if any(alias(a)==alias(cat) for a in r["aliases"])]
        if not matches:matches=[r for r in pool if r.get("matchClass") and alias(r["matchClass"])==alias(cl)]
        rows.append({"classe":cl,"categoria":cat,"designacao":des,"dataPubOrigem":version,"situacaoPdm":status,"polygons":v["polygons"],"reportedAreaHa":round(v["reportedAreaHa"],3),"newRuleMatches":[r["id"] for r in matches],"coverage":"one_reference" if len(matches)==1 else "ambiguous" if matches else "unmatched_new_catalog"})
    return {"municipio":norm(city),"dtcc":code,"completePages":completed,"pages":pages,"expectedFeatures":expected,"features":observed,"designations":len(rows),"error":error or (None if completed else "empty, count mismatch or limit reached"),"rows":rows}

original=json.loads(Path("data/aml-crus-designation-coverage.json").read_text())
attempts=[]
for i,old in enumerate(original["municipalities"]):
    if old["completePages"]:continue
    if time.monotonic()>=DEADLINE:break
    result=one((old["dtcc"],CODES[old["dtcc"]]))
    attempts.append({k:v for k,v in result.items() if k!="rows"})
    if result["completePages"]:
        original["municipalities"][i]=result
    if result.get("error") and "429" in result["error"]:
        print("DGT rate limit: stopping all requests")
        break
    time.sleep(3)
original["recovery"]={"generatedUtc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"attempts":attempts,"policy":"Sequential requests; stop on HTTP 429; replace only completely paginated municipal snapshots."}
Path("data/aml-crus-designation-coverage.json").write_text(json.dumps(original,ensure_ascii=False,indent=2)+"\n")
print(json.dumps(attempts,ensure_ascii=False,indent=2))
