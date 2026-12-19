import json,re,sys,glob,os,unicodedata,collections
# Pontua a resposta «Reunião na Câmara» (critério v2) das capturas da prova contra esperado-auditado.json.
# Uso: python3 -I pontuar.py dev=<capturas> lote1=<capturas> lote2=<capturas>   (LIST=1 lista os desvios)
def norm(s): return unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
esp={(e['conjunto'],e['id']):e for e in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'esperado-auditado.json')))}
L={'necessaria':'sim','recomendada':'recomendada','por confirmar':'confirmar','sem necessidade identificada':'nao','sim':'sim','nao e preciso':'nao'}
E={'necessaria':'sim','recomendada':'recomendada','por_confirmar':'confirmar','sem_necessidade':'nao'}
def score(conj,capdir):
    out=[]
    for f in sorted(glob.glob(capdir+'/*.json')):
        d=json.load(open(f));k=(conj,d['id'])
        if k not in esp: continue
        t=norm(d.get('ficha','')+' '+d.get('analise',''))
        m=re.search(r'reuniao na camara: (necessaria|recomendada|por confirmar|sem necessidade identificada|sim|nao e preciso)',t)
        a=L[m.group(1)] if m else None; e=E[esp[k]['nivel']]
        if a==e: r='certo'
        elif a is None: r='em_falta'
        elif {a,e} in ({'sim','recomendada'},{'confirmar','nao'},{'recomendada','confirmar'}): r='parcial'
        else: r='errado'
        out.append((d['id'],d['municipio'] if 'municipio' in d else '',e,a,r))
    return out
for conj,capdir in [a.split('=') for a in sys.argv[1:]]:
    o=score(conj,capdir);c=collections.Counter(x[4] for x in o)
    print(conj,len(o),dict(c),f"{100*c['certo']/max(len(o),1):.0f}% certo")
    cm=collections.Counter((x[2],x[3]) for x in o if x[4]!='certo');print('  esperado->app:',cm.most_common(8))
    if os.environ.get('LIST'):
        for x in o:
            if x[4]!='certo':print('   ',x)
