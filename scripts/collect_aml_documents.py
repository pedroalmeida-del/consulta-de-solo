#!/usr/bin/env python3
"""Read-only, bounded collection from already identified official AML sources.
Results are discovery candidates, not certifications of legal validity.
No credentials, browser impersonation, or access-control bypass.
"""
import concurrent.futures as cf
import datetime as dt
import html.parser
import json
import re
import threading
import time
import urllib.error
import urllib.parse as up
import urllib.request as ur
from pathlib import Path
from collections import defaultdict

DATA = Path("data")
OUT = DATA / "aml-bulk-document-discovery.json"
DEADLINE = time.monotonic() + 330
MAX_BYTES = 3_000_000
UA = "Laplace-AML-document-catalog/1.0 (public planning document references)"
MUNICIPALITIES = {
    "alcochete","almada","amadora","barreiro","cascais","lisboa","loures","mafra",
    "moita","montijo","odivelas","oeiras","palmela","seixal","sesimbra","setubal",
    "sintra","vila franca de xira"
}
DOC = re.compile(r"\.(?:pdf|docx?|xlsx?|odt|ods|zip|shp|geojson|kml|kmz|gml|dwg|dxf|tiff?|jpe?g)(?:$|[?#])",re.I)
DOC_PATH = re.compile(r"/(?:uploads/(?:document|writer_file)|ficheiros|documentos/download|download/|media/|files/)",re.I)
PLAN = re.compile(r"plano.{0,30}(?:diretor|director|pormenor|urbaniza)|\bpdm\b|\bpp\b|\bpu\b|unidade.{0,20}execu|uopg|suopg|loteamento|alvar[aá]|condicionantes|regulamento|ordenamento|reabilita.{0,25}urbana|\bren\b|\bran\b|aug[ií]|medidas preventivas|planta",re.I)
PCGT = "pcgt.dgterritorio.gov.pt"
def read(name):
    return json.loads((DATA/name).read_text(encoding="utf-8"))
main = read("aml-document-library.json")
supp = read("aml-document-library-supplement.json")
old = read("aml-supplemental-document-library.json")
pcgt = read("aml-pcgt-source-index.json")
seeds = []
known = set()
for lib in (main,supp,old):
    for r in lib.get("records",[]):
        known.add((r.get("municipio"),r.get("url")))
    for r in lib.get("sources",[]):
        if r.get("municipio") in MUNICIPALITIES and r.get("url"):
            seeds.append(dict(r, category="municipal"))
for r in pcgt["sources"]:
    seeds.append(dict(r, topic="IGT — procedimento", title="Índice PCGT", category="pcgt_index"))
    if isinstance(r.get("pages"),int):
        for page in range(1,r["pages"]):
            url = r["url"] + ("&" if "?" in r["url"] else "?") + "page=" + str(page)
            seeds.append(dict(r,url=url,topic="IGT — procedimento",title="Índice PCGT",category="pcgt_index"))
for r in pcgt["dossiers"]:
    seeds.append(dict(r,topic="IGT — procedimento",category="pcgt_dossier"))

def domain(url):
    return (up.urlsplit(url).hostname or "").lower().removeprefix("www.")
allowed = {domain(x["url"]) for x in seeds}
allowed.update({"dgterritorio.gov.pt","diariodarepublica.pt","files.diariodarepublica.pt","ssaigt.dgterritorio.pt","participa.pt"})
def permitted(url):
    p=up.urlsplit(url)
    return p.scheme=="https" and not p.username and not p.password and (p.port is None or p.port==443) and domain(url) in allowed
def canonical(url):
    p=up.urlsplit(url)
    return up.urlunsplit((p.scheme,p.netloc,p.path,p.query,""))
class Redirect(ur.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not permitted(newurl):
            raise ur.HTTPError(newurl,403,"redirect outside official seed allowlist",headers,fp)
        return super().redirect_request(req,fp,code,msg,headers,newurl)
opener=ur.build_opener(Redirect())
class Links(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links=[];self.href=None;self.parts=[];self.title=[];self.intitle=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="a":
            self.href=a.get("href");self.parts=[]
        if tag=="title":self.intitle=True
    def handle_data(self,data):
        if self.href:self.parts.append(data)
        if self.intitle:self.title.append(data)
    def handle_endtag(self,tag):
        if tag=="a" and self.href:
            self.links.append((self.href," ".join(" ".join(self.parts).split())))
            self.href=None;self.parts=[]
        if tag=="title":self.intitle=False
locks=defaultdict(lambda:threading.BoundedSemaphore(2))
def fetch(seed):
    url=seed["url"]
    result={k:seed.get(k) for k in ("municipio","topic","title","url","category")}
    if time.monotonic()>=DEADLINE:
        return dict(result,error="time_budget")
    if not permitted(url):return dict(result,error="outside_https_allowlist")
    if DOC.search(url):return dict(result,status="direct_document_seed_not_downloaded",links=[])
    try:
        with locks[domain(url)]:
            if time.monotonic()>=DEADLINE:return dict(result,error="time_budget")
            with opener.open(ur.Request(url,headers={"User-Agent":UA,"Accept":"text/html,application/xhtml+xml"}),timeout=10) as response:
                ctype=response.headers.get("Content-Type","")
                if "html" not in ctype and "xml" not in ctype:
                    return dict(result,status="non_html",http=response.status,contentType=ctype,links=[])
                raw=response.read(MAX_BYTES+1)
                if len(raw)>MAX_BYTES:return dict(result,error="response_size_limit")
                final=response.geturl()
                if not permitted(final):return dict(result,error="redirect_outside_allowlist")
                parser=Links()
                parser.feed(raw.decode(response.headers.get_content_charset() or "utf-8",errors="replace"))
                links=[]
                for href,label in parser.links:
                    try:
                        target=up.urljoin(final,href)
                        p=up.urlsplit(target)
                        if p.scheme not in ("http","https") or p.username or p.password:continue
                        if DOC.search(target) or DOC_PATH.search(target) or PLAN.search(label+" "+p.path) or (domain(target)==PCGT and re.match(r"^/node/\d+/?$",p.path)) or (domain(target)==PCGT and "page=" in p.query):
                            links.append({"url":target,"title":label[:400]})
                    except (ValueError,TypeError):
                        continue
                return dict(result,status="html_obtained",http=response.status,finalUrl=final,pageTitle=" ".join(" ".join(parser.title).split())[:400],links=links)
    except Exception as exc:
        return dict(result,error=type(exc).__name__+": "+str(exc)[:220])
def unique(rows):
    out={}
    for r in rows:
        try:key=(r["municipio"],canonical(r["url"]))
        except (ValueError,KeyError):continue
        if key not in out:out[key]=r
    return list(out.values())
def run(rows):
    rows=unique(rows)
    with cf.ThreadPoolExecutor(max_workers=10) as ex:
        return list(ex.map(fetch,rows))
initial=run(seeds)
pages_seen={(r["municipio"],canonical(r["url"])) for r in initial}
dossiers={}
extra=[]
for r in initial:
    for link in r.get("links",[]):
        target=link["url"]
        if not permitted(target):continue
        p=up.urlsplit(target)
        key=(r["municipio"],canonical(target))
        if domain(target)==PCGT and re.match(r"^/node/\d+/?$",p.path):
            if len(link["title"])<4:continue
            dossiers[key]={"municipio":r["municipio"],"topic":"IGT — procedimento","title":link["title"],"url":canonical(target),"category":"pcgt_dossier","index":r["url"]}
        elif r["category"]=="pcgt_index" and domain(target)==PCGT and p.path==up.urlsplit(r["url"]).path and "page=" in p.query and key not in pages_seen:
            extra.append(dict(municipio=r["municipio"],topic=r["topic"],title="Índice PCGT",url=canonical(target),category="pcgt_index"))
more_indices=run(extra[:100])
for r in more_indices:
    for link in r.get("links",[]):
        target=link["url"]
        if permitted(target) and domain(target)==PCGT and re.match(r"^/node/\d+/?$",up.urlsplit(target).path) and len(link["title"])>=4:
            dossiers[(r["municipio"],canonical(target))]=dict(municipio=r["municipio"],topic="IGT — procedimento",title=link["title"],url=canonical(target),category="pcgt_dossier",index=r["url"])
# Consult individual dossiers, capped to protect origin and execution budget.
existing_pages=pages_seen | {(r["municipio"],canonical(r["url"])) for r in more_indices}
pending_dossiers=[r for k,r in sorted(dossiers.items()) if k not in existing_pages]
dossier_pages=run(pending_dossiers[:250])
# Municipal child pages: only planning-specific links on the same already known host.
municipal_children=[]
counts=defaultdict(int)
for r in initial:
    if r["category"]!="municipal":continue
    for link in r.get("links",[]):
        target=link["url"]
        if not permitted(target) or domain(target)!=domain(r["url"]) or DOC.search(target) or DOC_PATH.search(target):continue
        if not PLAN.search(link["title"]) or len(link["title"])<8:continue
        if (r["municipio"],canonical(target)) in existing_pages:continue
        if counts[r["municipio"]]>=12:continue
        municipal_children.append(dict(municipio=r["municipio"],topic=r["topic"],title=link["title"],url=canonical(target),category="municipal"))
        existing_pages.add((r["municipio"],canonical(target)))
        counts[r["municipio"]]+=1
children=run(municipal_children)
allpages=initial+more_indices+dossier_pages+children
candidates={}
for r in allpages:
    for l in r.get("links",[]):
        target=l["url"];p=up.urlsplit(target)
        if not permitted(target):continue
        if not (DOC.search(target) or DOC_PATH.search(target) or domain(target)=="diariodarepublica.pt" and "/dr/detalhe/" in p.path):continue
        if re.search(r"\.(?:png|svg|ico|gif)(?:$|[?#])",target,re.I):continue
        key=(r["municipio"],canonical(target))
        if key in known or key in candidates:continue
        candidates[key]=dict(municipio=r["municipio"],topic=r["topic"],zone=r.get("title") or "",title=l["title"] or up.unquote(p.path.rsplit("/",1)[-1]),url=target,source=r["url"],kind="Documento referenciado",legalStatus="por_validar",status="hiperligação extraída; conteúdo e eficácia não verificados")
summary={}
for muni in sorted(MUNICIPALITIES):
    p=[x for x in allpages if x["municipio"]==muni]
    summary[muni]={"pagesAttempted":len(p),"htmlObtained":sum(x.get("status")=="html_obtained" for x in p),"errors":sum("error" in x for x in p),"pcgtDossiersDiscovered":sum(k[0]==muni for k in dossiers),"newCandidateLinks":sum(k[0]==muni for k in candidates)}
payload={"generatedUtc":dt.datetime.now(dt.timezone.utc).isoformat(),"purpose":"Descoberta em lote de fontes oficiais previamente identificadas. Não é validação jurídica nem inventário exaustivo. Nenhum PDF foi copiado.","summary":summary,"pcgtDossiers":list(dossiers.values()),"candidateDocuments":list(candidates.values()),"pageAudit":[{k:v for k,v in x.items() if k!="links"} for x in allpages],"limitations":["Limites de tempo e volume; fontes com autenticação não contornadas.","Ligações extraídas de HTML; conteúdo, data, vigência e correspondência espacial por confirmar.","Não representa todos os alvarás ou documentos não publicados."]}
OUT.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(json.dumps({"pages":len(allpages),"html":sum(x.get("status")=="html_obtained" for x in allpages),"errors":sum("error" in x for x in allpages),"dossiers":len(dossiers),"candidates":len(candidates),"byMunicipality":summary},ensure_ascii=False,indent=2))
