import json,re,subprocess,collections
d=json.load(open('raw.json')); res={r['base']:r for r in d['res']}
cache={}
def pages(f):
    if f not in cache:
        o=subprocess.run(['pdfinfo',f],capture_output=True,text=True).stdout
        m=re.search(r'Pages:\s+(\d+)',o); cache[f]=int(m.group(1)) if m else 0
    return cache[f]
def text(f,p):
    return subprocess.run(['pdftotext','-f',str(p),'-l',str(p),'-layout',f,'-'],capture_output=True,text=True).stdout
out=[]
for u,labels in d['pairs'].items():
    b=u.split('#')[0]; r=res.get(b)
    if not r or not r.get('file'): continue
    m=re.search(r'#page=(\d+)',u); pg=int(m.group(1)) if m else None
    n=pages(r['file']); lab=' | '.join(labels)
    row={'url':u,'label':lab,'pages':n,'page':pg,'estado':'','nota':''}
    if pg and pg>n: row['estado']='PAGINA_INEXISTENTE'; row['nota']=f'PDF tem {n} págs'
    else:
        # expected numbers: articles
        arts=set()
        for m in re.finditer(r'arts?\.?s?\.?\s*((?:\d+\.?º(?:-[A-Z])?(?:\s*(?:,|e|a)\s*)?)+)',lab):
            arts|=set(re.findall(r'(\d+)\.?º(?:-[A-Z])?',m.group(1)))
        nums=set(re.findall(r'(?:Aviso|alvará|Alvará|Portaria|RCM)\s*(?:n\.º\s*)?(\d+)',lab))
        if pg:
            win=''.join(text(r['file'],p) for p in range(max(1,pg-1),min(n,pg+1)+1))
            hit=[a for a in arts if re.search(r'(?:Artigo|ARTIGO|Art\.?º?)\s*'+a+r'\.?\s*º',win) or re.search(r'\b'+a+r'\.º',win)]
            row['estado']='OK_PAGINA' if (not arts or hit) else 'REVER_ARTIGO'
            row['nota']=f'artigos pedidos {sorted(arts,key=int)} encontrados {sorted(hit,key=int)} em págs {pg-1}-{pg+1}' if arts else 'sem artigo na etiqueta'
        else:
            row['estado']='OK_PDF'
    out.append(row)
json.dump(out,open('pdfres.json','w'),ensure_ascii=False)
print(collections.Counter(r['estado'] for r in out))
for r in out:
    if r['estado'] in('PAGINA_INEXISTENTE','REVER_ARTIGO'): print(r['estado'],r['url'][-70:],'|',r['label'][:80],'|',r['nota'])
