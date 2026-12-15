#!/usr/bin/env python3
"""Verify access to existing official references, without declaring legal vigency.
Bounded public GET requests; no authentication or access-control bypass.
"""
import json, concurrent.futures as cf, datetime as dt, threading, time, urllib.parse as up, urllib.request as ur, urllib.error as ue, re, collections
from pathlib import Path
DATA=Path("data")
def load(n):return json.loads((DATA/n).read_text(encoding="utf-8"))
files=["aml-document-library.json","aml-document-library-supplement.json","aml-supplemental-document-library.json","aml-bulk-document-candidates-screened.json"]
jobs={}
for name in files:
    for x in load(name)["records"]:
        url=x.get("url","")
        if not url.startswith("https://"):continue
        parsed=up.urlsplit(url)
        if parsed.username or parsed.password or parsed.port not in (None,443):continue
        key=up.urldefrag(url)[0]
        if key not in jobs:jobs[key]={"url":key,"municipalities":[],"sources":[],"priority":3}
        j=jobs[key]
        if x.get("municipio") not in j["municipalities"]:j["municipalities"].append(x.get("municipio"))
        if name not in j["sources"]:j["sources"].append(name)
        p=0 if x.get("legalStatus")=="publicacao_confirmada" else 1 if "screened" in name else 2 if x.get("topic") in ("PDM","PP","PU","UE","RMUE","Condicionantes","UE / UOPG","Loteamentos") else 3
        j["priority"]=min(j["priority"],p)
# Official service endpoints, inspected separately from documents.
for x in load("aml-plan-catalog.json")["records"]:
    url=x.get("endpoint")
    if url and url.startswith("https://"):
        url += ("&" if "?" in url else "?")+"SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.3.0"
        if url not in jobs:jobs[url]={"url":url,"municipalities":[x.get("municipio")],"sources":["aml-plan-catalog.json"],"priority":1,"service":True}
allowed={up.urlsplit(x).hostname.lower() for x in jobs}
allowed.update({"www.diariodarepublica.pt","diariodarepublica.pt","files.diariodarepublica.pt","ssaigt.dgterritorio.pt","snit-mais.dgterritorio.gov.pt","servicos.dgterritorio.pt"})
def allowed_url(s):
    try:
        p=up.urlsplit(s);return p.scheme=="https" and p.hostname.lower() in allowed and not p.username and not p.password and p.port in (None,443)
    except Exception:return False
class Redirect(ur.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not allowed_url(newurl):raise ue.HTTPError(newurl,403,"redirect outside official-host allowlist",headers,fp)
        return super().redirect_request(req,fp,code,msg,headers,newurl)
opener=ur.build_opener(Redirect())
locks=collections.defaultdict(lambda:threading.BoundedSemaphore(3))
deadline=time.monotonic()+900
def check(j):
    u=j["url"]; out=dict(j)
    try:
        if not allowed_url(u):return dict(out,result="not_allowed")
        host=up.urlsplit(u).hostname.lower()
        with locks[host]:
            if time.monotonic()>deadline:return dict(out,result="not_attempted_time_budget")
            hdr={"User-Agent":"Laplace-AML-document-catalog/1.0 (public planning document verification)","Accept":"*/*","Range":"bytes=0-8191"}
            with opener.open(ur.Request(u,headers=hdr),timeout=7) as r:
                head=r.read(8192);typ=r.headers.get("Content-Type","")
                out.update(http=r.status,contentType=typ,finalUrl=r.geturl(),lastModified=r.headers.get("Last-Modified"),contentLength=r.headers.get("Content-Length"))
                sample=head.lstrip()
                if sample.startswith(b"%PDF-"):status="pdf_signature_confirmed"
                elif sample[:4]==b"PK\x03\x04":status="zip_signature_confirmed"
                elif sample[:3]==b"\xff\xd8\xff" or sample[:8]==b"\x89PNG\r\n\x1a\n":status="image_signature_confirmed"
                elif j.get("service"):
                    status="wms_capabilities_confirmed" if re.search(rb"WMS_Capabilities|WMT_MS_Capabilities",head,re.I) else "wms_response_unconfirmed"
                elif b"<html" in head.lower() or "text/html" in typ.lower():status="html_obtained"
                else:status="other_response_obtained"
                return dict(out,result=status)
    except ue.HTTPError as e:return dict(out,result="http_error",http=e.code,error=str(e.reason)[:200])
    except Exception as e:return dict(out,result="network_error",error=(type(e).__name__+": "+str(e))[:200])
# Spread each priority group across hosts instead of blocking the pool on one host.
groups=collections.defaultdict(collections.deque)
for j in sorted(jobs.values(),key=lambda x:x["priority"]):
    groups[(j["priority"],up.urlsplit(j["url"]).hostname)].append(j)
ordered=[]
for p in range(4):
    keys=[k for k in groups if k[0]==p]
    while keys:
        for k in keys:ordered.append(groups[k].popleft())
        keys=[k for k in keys if groups[k]]
previous=load("aml-document-access-verification.json")
prior={x["url"]:x for x in previous["results"]}
pending=[j for j in ordered if prior.get(j["url"],{}).get("result") in (None,"not_attempted_time_budget")]
with cf.ThreadPoolExecutor(max_workers=24) as ex:additional=list(ex.map(check,pending))
prior.update({x["url"]:x for x in additional})
results=[prior[j["url"]] for j in ordered if j["url"] in prior]
print("New checks:",len(additional))
summary=dict(collections.Counter(x["result"] for x in results))
candidate=[x for x in results if "aml-bulk-document-candidates-screened.json" in x["sources"]]
pub=[x for x in results if x["priority"]==0]
wms=[x for x in results if x.get("service")]
payload={"generatedUtc":dt.datetime.now(dt.timezone.utc).isoformat(),"purpose":"Verificação técnica de acesso; não verifica o conteúdo integral, aplicabilidade espacial ou vigência jurídica.","summary":summary,"candidateSummary":dict(collections.Counter(x["result"] for x in candidate)),"publishedPrioritySummary":dict(collections.Counter(x["result"] for x in pub)),"wmsSummary":dict(collections.Counter(x["result"] for x in wms)),"results":results}
(DATA/"aml-document-access-verification.json").write_text(json.dumps(payload,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
print(json.dumps({k:v for k,v in payload.items() if k!="results"},ensure_ascii=False,indent=2))
