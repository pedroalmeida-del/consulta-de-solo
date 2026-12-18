import re,json,sys,subprocess,hashlib,os,csv,concurrent.futures as cf,requests,urllib3
urllib3.disable_warnings()
H=open('/home/user/consulta-de-solo/index.html',encoding='utf8').read()
UA={'User-Agent':'consulta-de-solo-doc-collector'}
pairs={}
for m in re.finditer(r'"([^"\n]{3,200})"\s*,\s*"(https?://[^"\s]+)"',H):
    pairs.setdefault(m.group(2),set()).add(m.group(1))
urls=set(re.findall(r'https?://[^\s"\'<>\\)`]+',H))
urls={u for u in urls if 'w3.org' not in u and not u.endswith(('=','/alvara_'))}
R=json.load(open('/home/user/consulta-de-solo/data/aml-pdm-parameter-rules.json'))
for x in R['rules']:
    urls.add(x['source']); pairs.setdefault(x['source'],set()).add(x['municipio']+' · '+x['title']+' · art. '+x['article'])
def base(u): return u.split('#')[0]
bases={}
for u in urls: bases.setdefault(base(u),set()).add(u)
def fetch(b):
    r={'base':b}
    try:
        resp=requests.get(b,headers=UA,timeout=40,stream=True,verify=True)
        r['status']=resp.status_code; r['ctype']=resp.headers.get('content-type','')
        r['final']=resp.url if resp.url!=b else ''
        if resp.status_code==200 and ('pdf' in r['ctype'].lower() or b.lower().split('?')[0].endswith('.pdf')):
            data=b'';
            for ch in resp.iter_content(1<<20):
                data+=ch
                if len(data)>80e6: break
            r['pdf']=data[:5]==b'%PDF-'; r['bytes']=len(data)
            if r['pdf']:
                p='/tmp/links/pdf/'+hashlib.md5(b.encode()).hexdigest()+'.pdf'; open(p,'wb').write(data); r['file']=p
        else:
            r['snippet']=resp.text[:300].replace('\n',' ') if resp.status_code==200 and 'text' in r['ctype'] else ''
        resp.close()
    except requests.exceptions.SSLError as e: r['status']='ssl_error'; r['err']=str(e)[:120]
    except Exception as e: r['status']='erro'; r['err']=type(e).__name__+' '+str(e)[:100]
    return r
with cf.ThreadPoolExecutor(8) as ex: res=list(ex.map(fetch,sorted(bases)))
json.dump({'res':res,'pairs':{k:sorted(v) for k,v in pairs.items()},'bases':{k:sorted(v) for k,v in bases.items()}},open('/tmp/links/raw.json','w'),ensure_ascii=False)
print(len(res))
