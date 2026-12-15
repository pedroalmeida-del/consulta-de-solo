#!/usr/bin/env python3
"""Build a conservative DR text-fragment index; never infer a legal rule."""
import collections, concurrent.futures, json, re, sys, pathlib, hashlib
from urllib.parse import urlparse
import requests
from bs4 import BeautifulSoup

ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/"data"
RX_URL=re.compile(r'https://diariodarepublica\.pt/dr/(?:detalhe|legislacao-consolidada)/[A-Za-z0-9_./-]+')
HEAD=re.compile(r'^(?:artigo|art\.)\s*(\d{1,4})(?:\s*\.?\s*[º°])?(?:\s*[-–]\s*([A-Z]))?(?:\s*[-–—:]\s*(.+))?\s*$',re.I)
NUM=re.compile(r'^(\d{1,3})\s*[-–—.]\s+\S')
LETTER=re.compile(r'^([a-z])\)\s+\S')
def clean(s): return re.sub(r'\s+',' ',s).strip()
def norm(s): return clean(s).casefold()
def key(m): return m[1]+("-"+m[2].upper() if m[2] else "")
def blocks(html):
    soup=BeautifulSoup(html,"html.parser")
    for e in soup(["script","style","noscript","svg","nav","footer","header"]): e.decompose()
    body=soup.body or soup
    # Leaf semantic blocks; don't count parent and child twice.
    out=[]
    for e in body.find_all(["p","h1","h2","h3","h4","h5","h6","li","div","td","th"]):
        if e.find(["p","h1","h2","h3","h4","h5","h6","li","div","td","th"]): continue
        t=clean(e.get_text(" ",strip=True))
        if t: out.append(t)
    return out, norm(body.get_text(" ",strip=True))
def choose(t, full):
    # A text fragment must match exactly once in the entire source, not just its article.
    words=t.split()
    if not words: return None
    for n in (8,12,16,24,32):
        phrase=" ".join(words[:n])
        if len(phrase)>=18 and full.count(norm(phrase))==1: return phrase
    return None
def index_document(html):
    lines,full=blocks(html)
    sections=[]
    for i,t in enumerate(lines):
        m=HEAD.fullmatch(t)
        if m: sections.append((i,key(m)))
    grouped=collections.defaultdict(list)
    for k,(start,a) in enumerate(sections):
        end=sections[k+1][0] if k+1<len(sections) else len(lines)
        grouped[a].append(lines[start:end])
    result={}; ambiguous=[]; duplicate=[]
    for a,variants in grouped.items():
        # Duplicate numbers in an amending instrument and its republication
        # are not resolved by guessing. Identical section bodies are equivalent
        # but their non-unique fragments will still be rejected.
        if len(variants)>1:
            duplicate.append(a)
            if any(v!=variants[0] for v in variants[1:]):
                ambiguous.append(a); continue
        sec=variants[0]
        if len(sec)<2: continue
        heading=choose(sec[0],full)
        # Unique heading/title/first operative paragraph in this section.
        title=choose(sec[1],full)
        first=choose(sec[2],full) if len(sec)>2 and NUM.match(sec[2]) else None
        anchor=heading or title or first
        if anchor: result[a]=anchor
        subs=collections.defaultdict(list); paragraph=None
        for line in sec[1:]:
            m=NUM.match(line)
            if m:
                paragraph=m[1]; subs[a+"/"+paragraph].append(line); continue
            l=LETTER.match(line)
            if l and paragraph: subs[a+"/"+paragraph+"/"+l[1]].append(line)
        for k,ls in subs.items():
            if len(ls)==1:
                anchor=choose(ls[0],full)
                if anchor: result[k]=anchor
    return result,{"headings":len(sections),"distinct_articles":len(grouped),"duplicate_article_numbers":sorted(duplicate),"ambiguous_articles":sorted(ambiguous)}
def source_urls():
    html=(ROOT/"index.html").read_text()
    catalog=json.loads((OUT/"aml-pdm-parameter-rules.json").read_text())
    urls=set(RX_URL.findall(html))
    for r in catalog["rules"]:
        u=r.get("source","")
        if RX_URL.fullmatch(u): urls.add(u)
    return sorted(urls)
def browser_html(u):
    # DR currently serves an application shell to a plain HTTP client.
    # Render the official page, without relying on third-party mirrors.
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome",headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
        try:
            page=browser.new_page(locale="pt-PT")
            page.goto(u,wait_until="domcontentloaded",timeout=35000)
            page.wait_for_function(r"() => /(?:^|\n)\s*(?:Artigo|Art\.)\s+\d+/im.test(document.body.innerText)",timeout=25000)
            if urlparse(page.url).hostname not in ("diariodarepublica.pt","www.diariodarepublica.pt"): raise ValueError("unexpected browser redirect")
            return page.content()
        finally: browser.close()
def fetch(u):
    i=urlparse(u).path.rstrip("/").split("/")[-1]
    try:
        r=requests.get(u,headers={"User-Agent":"Mozilla/5.0 (compatible; ConsultaDeSoloLegalAudit/1.0)"},timeout=(12,45))
        r.raise_for_status()
        if urlparse(r.url).hostname not in ("diariodarepublica.pt","www.diariodarepublica.pt"): raise ValueError("unexpected redirect")
        html=r.text; mode="http"
        idx,report=index_document(html)
        if not report["headings"]:
            html=browser_html(u); mode="browser"; idx,report=index_document(html)
        if not report["headings"]: raise ValueError("no article headings recognized after browser rendering")
        return i,idx,{"source":u,"status":"parsed","retrieval":mode,**report,"verified_fragments":len(idx),"source_sha256":hashlib.sha256(html.encode()).hexdigest()}
    except Exception as e:
        return i,{},{"source":u,"status":"failed","error":str(e)[:300],"verified_fragments":0}
def selftest():
    html="""<html><body><p>Artigo 10.º</p><p>Condições urbanísticas específicas da zona de teste</p><p>1 - Requisito completamente singular da primeira parcela nesta simulação.</p><p>a) Condição singular para uma autorização na parcela de teste.</p><p>Artigo 11.º</p><p>Primeira redação do artigo repetido</p><p>Artigo 11.º</p><p>Segunda redação do artigo repetido</p></body></html>"""
    d,a=index_document(html)
    assert "10" in d and "10/1" in d and "10/1/a" in d and "11" not in d and "11" in a["ambiguous_articles"], (d,a)
    print("Legal index self-test OK")
def main():
    selftest()
    if "--self-test" in sys.argv: return
    urls=source_urls()
    idx={}; audit=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        for i,entries,r in pool.map(fetch,urls):
            if entries: idx[i]=entries
            audit.append(r)
            print(r["status"],i,r["verified_fragments"],r.get("error",""),flush=True)
    (OUT/"legal-article-index.js").write_text("/* Generated only from unique passages in official DR documents. */\nconst LP_LEGAL_ARTICLE_INDEX = "+json.dumps(idx,ensure_ascii=False,sort_keys=True,separators=(",",":"))+";\n")
    (OUT/"legal-link-audit.json").write_text(json.dumps({"sources":len(urls),"parsed":sum(r["status"]=="parsed" for r in audit),"verified_fragments":sum(r["verified_fragments"] for r in audit),"documents":audit},ensure_ascii=False,indent=2)+"\n")
    if not idx: raise SystemExit("No documents indexed; do not publish an empty verification.")
if __name__=="__main__": main()
