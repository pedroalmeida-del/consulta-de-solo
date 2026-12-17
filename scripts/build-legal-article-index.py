#!/usr/bin/env python3
"""Build a conservative DR text-fragment index; never infer a legal rule."""
import collections, concurrent.futures, json, re, sys, pathlib, hashlib
from urllib.parse import urlparse
import subprocess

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
    from bs4 import BeautifulSoup
    soup=BeautifulSoup(html,"html.parser")
    for e in soup(["script","style","noscript","svg","nav","footer","header"]): e.decompose()
    body=soup.body or soup
    # Preserve the boundaries of explicit line breaks without splitting
    # inline references or counting nested elements twice.
    for br in body.find_all("br"): br.replace_with("\n")
    out=[]
    tags=["p","h1","h2","h3","h4","h5","h6","li","div","td","th"]
    heading_prefix=re.compile(r'^[«“"]?\s*((?:artigo|art\.)\s+\d{1,4}\s*\.?\s*[º°](?:\s*[-–]\s*[A-Z](?!\w))?)(?:\s+)(.+)$',re.I)
    for e in body.find_all(tags):
        if e.find(tags): continue
        for line in e.get_text(" ",strip=False).splitlines():
            t=clean(line)
            if not t: continue
            h=heading_prefix.fullmatch(t)
            # Some DR templates put article number and epigraph in one block.
            # Only split short headings; a prose paragraph is not a heading.
            if h and len(h[2])<=130 and not re.search(r'[.;]\s|\d+\s*[-–]\s+',h[2]):
                out.extend([clean(h[1]),clean(h[2])])
            else: out.append(t)
    return out, norm(body.get_text(" ",strip=True))
def choose(t, full):
    # A text fragment must match exactly once in the entire source, not just its article.
    words=t.split()
    if not words: return None
    for n in (8,12,16,24,32):
        phrase=" ".join(words[:n])
        if len(phrase)>=18 and full.count(norm(phrase))==1: return phrase
    return None
# Source-specific, manually checked starts of the integral regulations.
# Match Article 1 and its actual title; do not assume the last article 1 is correct.
REPUBLICATION_TITLES={
    "24171-2026-1175177087":"Objeto, âmbito territorial e vinculação",
    "10087-2025-914926343":"Âmbito e objeto",
    "17542-2023-221461589":"Âmbito Territorial",
    "5280-2023-208531926":"Objeto e âmbito",
    "19978-2024-887067893":"Âmbito",
    "19629-2022-202198163":"Objeto e âmbito territorial",
}
def republication_start(all_sections,lines):
    # Index (in lines) of the Article 1 that opens a full republication: followed
    # by Articles 2-4 and at least 15 distinct articles. None if not identified.
    start=None
    for j,(i,a) in enumerate(all_sections):
        if a!="1": continue
        if {"2","3","4"}.issubset({x for _,x in all_sections[j+1:j+20]}) and len({x for _,x in all_sections[j:]})>=15: start=i
    return start
def pick_variant(variants,starts,rep_start):
    # Same article number with different texts: an amendment (usually with "[...]")
    # followed by the republication. Take the variant that starts after the
    # republication and has no "[...]"; None when this is not unambiguous.
    if rep_start is None: return None
    ok=[v for v,s in zip(variants,starts) if s>=rep_start and not any("[...]" in x for x in v)]
    return ok[0] if ok and all(v==ok[0] for v in ok) else None
def index_document(html, document_id=None):
    lines,full=blocks(html)
    all_sections=[]
    for i,t in enumerate(lines):
        m=HEAD.fullmatch(t.strip("«»“”\" "))
        if m: all_sections.append((i,key(m)))
    sections=all_sections[:]
    scope="publication"
    expected=REPUBLICATION_TITLES.get(document_id)
    if expected:
        # A full Article 1 with the verified epigraph, followed by Article 2,
        # is required. Partial amendment extracts do not establish this scope.
        candidates=[]
        for j,(i,a) in enumerate(all_sections):
            if a!="1": continue
            nearby=" ".join(lines[i+1:i+5])
            # Compare the verified title at the start; tolerate split
            # formatting, case and line boundaries.
            if not norm(nearby).startswith(norm(expected)): continue
            following={a for _,a in all_sections[j+1:j+20]}
            if not {"2","3","4"}.issubset(following): continue
            selected=all_sections[j:]
            if len({a for _,a in selected})>=15:candidates.append(j)
        if candidates:
            sections=all_sections[candidates[-1]:]; scope="republication"
    if expected and scope!="republication":
        sample=[(i,lines[max(0,i-2):i+5]) for i,a in all_sections if a=="1"]
        # The failure report contains heading context, so a failed source
        # can be investigated without guessing where its republication starts.
        raise ValueError("verified republication start not found; candidates="+repr(sample)[:1200])
    if not expected:
        # Only use a standalone, explicit republication heading followed by
        # the initial articles of a substantial regulation.
        markers=[i for i,t in enumerate(lines) if len(t)<160 and re.fullmatch(r'Republicação\s+d[eo]\s+(?:Regulamento|Plano Diretor Municipal|PDM)(?:\s+.+)?',t,re.I)]
        candidates=[]
        for i in markers:
            after=[(j,k) for j,(k,a) in enumerate(all_sections) if i<k<=i+20 and a=="1"]
            for j,k in after:
                if j+1<len(all_sections) and all_sections[j+1][1]=="2":
                    selected=all_sections[j:]
                    if len({a for _,a in selected})>=15:candidates.append(j)
        if len(set(candidates))==1:
            sections=all_sections[candidates[0]:]; scope="republication"
    grouped=collections.defaultdict(list); starts=collections.defaultdict(list)
    rep_start=sections[0][0] if scope=="republication" else republication_start(all_sections,lines)
    for k,(start,a) in enumerate(sections):
        end=sections[k+1][0] if k+1<len(sections) else len(lines)
        sec=lines[start:end]
        for j,t in enumerate(sec[1:],1):
            if re.fullmatch(r'(?:ANEXO|ANEXOS)\s+(?:[IVXLCDM]+|\d+)(?:\s*[-–—].*)?',t,re.I):
                sec=sec[:j];break
        grouped[a].append(sec); starts[a].append(start)
    result={}; local={}; excerpt={}; ambiguous=[]; duplicate=[]
    for a,variants in grouped.items():
        if len(variants)>1:
            duplicate.append(a)
            if any(v!=variants[0] for v in variants[1:]):
                chosen=pick_variant(variants,starts[a],rep_start)
                if chosen is None:
                    print(f"AVISO: artigo {a} de {document_id or 'documento'} repetido com textos diferentes e sem decisão possível pela republicação; descartado",file=sys.stderr)
                    ambiguous.append(a); continue
                variants=[chosen]
        sec=variants[0]
        if len(sec)<2 or all(re.fullmatch(r'[.\[\]\s;:()«»]+',x) for x in sec[1:]): continue
        # The local excerpt is a transcription, not a consolidated legal opinion.
        # Avoid claiming a full article when the source explicitly omits its text.
        if any(re.fullmatch(r'\s*(?:\d+\s*[-–—]\s*|[a-z]\)\s*)?\[\.\.\.\]\s*[.;:]?\s*',x,re.I) for x in sec[1:]):
            partial=True
        else: partial=False
        positions={a:0}; subs=collections.defaultdict(list); paragraph=None
        for j,line in enumerate(sec[1:],1):
            m=NUM.match(line)
            if m:
                paragraph=m[1];subs[a+"/"+paragraph].append((j,line));continue
            l=LETTER.match(line)
            if l and paragraph: subs[a+"/"+paragraph+"/"+l[1]].append((j,line))
        for k,ls in subs.items():
            if len(ls)==1 and not re.search(r'\[\.\.\.\]',ls[0][1]): positions[k]=ls[0][0]
        # Prefer the article title or the first distinctive operative passage.
        # A unique anchor may be inside the article but cannot point to another article.
        for t in sec[:8]:
            anchor=choose(t,full)
            if anchor:
                result[a]=anchor;break
        for k,j in positions.items():
            if k!=a:
                anchor=choose(sec[j],full)
                if anchor: result[k]=anchor
        if not partial:
            excerpt[a]={"lines":sec,"positions":positions}
            for k in positions:
                if k not in result: local[k]=True
    return result,{"headings":len(all_sections),"distinct_articles":len(grouped),"duplicate_article_numbers":sorted(duplicate),"ambiguous_articles":sorted(ambiguous),"scope":scope,"local_fragments":len(local)},local,excerpt
def source_urls():
    html=(ROOT/"index.html").read_text(encoding="utf-8")
    catalog=json.loads((OUT/"aml-pdm-parameter-rules.json").read_text(encoding="utf-8"))
    urls=set(RX_URL.findall(html))
    for r in catalog["rules"]:
        u=r.get("source","")
        if RX_URL.fullmatch(u): urls.add(u)
    return sorted(urls)
def needs_refresh(before):
    # Unknown bases (new branch, manual run, shallow history) require a full audit.
    if not re.fullmatch(r'[0-9a-f]{40}',before) or not int(before,16): return True
    try:
        def git(*args):
            return subprocess.check_output(['git',*args],cwd=ROOT,encoding='utf-8')
        changed=git('diff','--name-only',before,'HEAD').splitlines()
        if any(p in changed for p in ('legal.html','data/aml-pdm-parameter-rules.json',
               'scripts/build-legal-article-index.py','scripts/check-legal-coverage.mjs',
               '.github/workflows/legal-links.yml')): return True
        old=git('show',before+':index.html')
        return set(RX_URL.findall(old)) != set(RX_URL.findall((ROOT/'index.html').read_text(encoding='utf-8')))
    except (OSError,subprocess.CalledProcessError,UnicodeError):
        return True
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
    import requests
    i=urlparse(u).path.rstrip("/").split("/")[-1]
    try:
        r=requests.get(u,headers={"User-Agent":"Mozilla/5.0 (compatible; ConsultaDeSoloLegalAudit/1.0)"},timeout=(12,45))
        r.raise_for_status()
        if urlparse(r.url).hostname not in ("diariodarepublica.pt","www.diariodarepublica.pt"): raise ValueError("unexpected redirect")
        html=r.text; mode="http"
        try:
            idx,report,local,excerpt=index_document(html,i)
            needs_browser=not report["headings"]
        except ValueError:
            # The unrendered shell may not yet contain the republication.
            needs_browser=True
        if needs_browser:
            html=browser_html(u); mode="browser"; idx,report,local,excerpt=index_document(html,i)
        if not report["headings"]: raise ValueError("no article headings recognized after browser rendering")
        return i,idx,{"source":u,"status":"parsed","retrieval":mode,**report,"verified_fragments":len(idx),"source_sha256":hashlib.sha256(html.encode()).hexdigest()},local,excerpt
    except Exception as e:
        return i,{},{"source":u,"status":"failed","error":str(e)[:1400],"verified_fragments":0},{},{}
def selftest():
    html="""<html><body><p>Artigo 10.º</p><p>Condições urbanísticas específicas da zona de teste</p><p>1 - Requisito completamente singular da primeira parcela nesta simulação.</p><p>a) Condição singular para uma autorização na parcela de teste.</p><p>Artigo 11.º</p><p>Primeira redação do artigo repetido</p><p>Artigo 11.º</p><p>Segunda redação do artigo repetido</p></body></html>"""
    d,a,local,excerpt=index_document(html)
    assert "10" in d and "10/1" in d and "10/1/a" in d and "11" not in d and "11" in a["ambiguous_articles"], (d,a)
    # Amendment with "[...]" followed by the republication: keep the republished text.
    pad="".join(f"<p>Artigo {n}.º</p><p>Epígrafe {n}</p><p>1 - Texto do artigo {n} na republicação.</p>" for n in range(1,20))
    html2=("<html><body><p>Artigo 3.º</p><p>Epígrafe</p><p>1 - [...]</p><p>2 - Novo número.</p><p>Artigo 102.º</p><p>Alteração</p><p>[...]</p>"
           "<p>Republicação</p>"+pad+"<p>Artigo 102.º</p><p>Zonas inundáveis</p><p>1 - Texto republicado completo do artigo.</p></body></html>")
    d2,a2,l2,e2=index_document(html2,"selftest")
    assert "102" in e2 and e2["102"]["lines"][1]=="Zonas inundáveis" and "102" not in a2["ambiguous_articles"], a2
    print("Legal index self-test OK")
def main():
    if sys.argv[1:2]==['--needs-refresh']:
        print('refresh='+str(needs_refresh(sys.argv[2])).lower())
        return
    selftest()
    if "--self-test" in sys.argv: return
    urls=source_urls()
    idx={}; audit=[]; locals_by_doc={}; sections_dir=OUT/"legal-sections"; sections_dir.mkdir(exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        for i,entries,r,local,excerpt in pool.map(fetch,urls):
            if entries: idx[i]=entries
            if local and excerpt:
                locals_by_doc[i]=local
                (sections_dir/(i+".json")).write_text(json.dumps({"source":r["source"],"sha256":r["source_sha256"],"scope":r["scope"],"articles":excerpt},ensure_ascii=False,separators=(",",":"))+"\n")
            audit.append(r)
            print(r["status"],i,r["verified_fragments"],r.get("error",""),flush=True)
    (OUT/"legal-article-index.js").write_text("/* Generated only from unique passages in official DR documents. */\nconst LP_LEGAL_ARTICLE_INDEX = "+json.dumps(idx,ensure_ascii=False,sort_keys=True,separators=(",",":"))+";\n")
    (OUT/"legal-link-audit.json").write_text(json.dumps({"sources":len(urls),"parsed":sum(r["status"]=="parsed" for r in audit),"verified_fragments":sum(r["verified_fragments"] for r in audit),"local_fragments":sum(len(v) for v in locals_by_doc.values()),"documents":audit},ensure_ascii=False,indent=2)+"\n")
    (OUT/"legal-local-index.js").write_text("const LP_LEGAL_LOCAL_INDEX = "+json.dumps(locals_by_doc,sort_keys=True,separators=(",",":"))+";\n")
    if not idx: raise SystemExit("No documents indexed; do not publish an empty verification.")
if __name__=="__main__": main()
