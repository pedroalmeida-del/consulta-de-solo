"""Completa artigos em falta em data/legal-sections/<id>.json.
Os artigos em falta são os que o build-legal-article-index.py marca como ambíguos: aparecem
no texto da alteração (com [...]) e de novo na republicação. Aqui escolhe-se a versão da
republicação (primeira ocorrência depois do início da republicação, verificado à mão) e
rejeita-se qualquer versão com [...]. Uso: python3 -I completar.py <repo> <html-dir> <saida>"""
import sys,re,json,collections,importlib.util as u,pathlib,hashlib
repo,htmldir,out=map(pathlib.Path,sys.argv[1:4])
s=u.spec_from_file_location('b',repo/'scripts/build-legal-article-index.py');b=u.module_from_spec(s);s.loader.exec_module(b)
# índice da linha "Artigo 1.º" que abre a republicação (confirmado a olho no HTML do DR)
REP={'106-2024-898203689':384,'10087-2025-914926343':969,'9-2023-206417982':413,'19629-2022-202198163':629}
def secs(L):
    h=[]
    for i,t in enumerate(L):
        m=b.HEAD.match(t)
        if m and len(t)<40:
            k=b.key(m)
            if i+1<len(L) and re.fullmatch(r'-\s*([A-Z])',L[i+1]): k+='-'+L[i+1].strip('- ')  # "Artigo 60.º" + "-A"
            h.append((i,k))
    return h
def positions(a,sec):
    pos={a:0};subs=collections.defaultdict(list);par=None
    for j,line in enumerate(sec[1:],1):
        m=b.NUM.match(line)
        if m: par=m[1];subs[a+'/'+par].append(j);continue
        l=b.LETTER.match(line)
        if l and par: subs[a+'/'+par+'/'+l[1]].append(j)
    for k,v in subs.items():
        if len(v)==1: pos[k]=v[0]
    return pos
rel={}
for id,start in REP.items():
    L,_=b.blocks((htmldir/f'{id}.html').read_text(encoding='utf-8'))
    d=json.loads((repo/f'data/legal-sections/{id}.json').read_text(encoding='utf-8'))
    H=secs(L);added=[]
    for k,(i,a) in enumerate(H):
        if a in d['articles'] or i<start: continue
        end=H[k+1][0] if k+1<len(H) else len(L)
        sec=L[i:end]
        for j,t in enumerate(sec[1:],1):
            if re.fullmatch(r'(?:ANEXO|ANEXOS)\s+(?:[IVXLCDM]+|\d+)(?:\s*[-–—].*)?',t,re.I): sec=sec[:j];break
        if len(sec)<3 or any('[...]' in x for x in sec): continue
        if not re.match(r'\d+\s*[-–.]|[A-ZÁÉÍÓÚ(]',sec[2] if len(sec)>2 else ''): continue
        if a.split('-')[0].isdigit() and int(a.split('-')[0])>max(int(x.split('-')[0]) for x in d['articles']): continue
        sec[0]=f"Artigo {a.replace('-','.º-',1) if '-' in a else a+'.º'}"
        d['articles'][a]={'lines':sec,'positions':positions(a,sec)};added.append(a)
    d['articles']=dict(sorted(d['articles'].items(),key=lambda kv:(int(re.match(r'\d+',kv[0])[0]),kv[0])))
    (out/f'{id}.json').write_text(json.dumps(d,ensure_ascii=False,indent=1),encoding='utf-8')
    rel[id]=added
print(json.dumps(rel))
