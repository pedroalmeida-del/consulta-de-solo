import json,re,collections
exec(open('/mnt/project-files/reuniao-camara/scripts/scan.py').read().split('CAT={')[0])
exec(open('/mnt/project-files/reuniao-camara/scripts/newP.txt').read())
ORD={'nao':0,'recomendada':1,'sim':2}
def load(i):
  for src in [f'/mnt/project-files/prova/legal-sections/{i}.json',f'/home/user/consulta-de-solo/data/legal-sections/{i}.json']:
    try: return json.load(open(src)),src
    except: pass
  return None,None
OUT={}
for m,ids in MAP.items():
  A={}
  for i in reversed(ids):
    d,src=load(i)
    if not d: continue
    for a,v in d['articles'].items():
      L=v['lines']; tit=L[1] if len(L)>1 else ''
      if re.search(r'defini|conceitos|siglas|abreviat|identifica|âmbito|objeto|objectivo|composição|vigência|revogaç',tit,re.I): 
        A.pop(a.lower(),None); continue
      mot=[];nivel='nao'
      for j,line in enumerate(L[2:],2):
        for k,(rx,lv) in P.items():
          if re.search(rx,line,re.I) and not (k=='envolvente' and re.search(r'confinante com (a |uma )?(via|arruamento)',line,re.I)):
            mm=re.match(r'(\d+)\s*[-–]',line)
            ref=a+'.º'+(f', n.º {mm.group(1)}' if mm else '')
            if any(x['tipo']==k and x['ref']==ref for x in mot): continue
            mm2=re.search(rx,line,re.I); ini=max(line.rfind('. ',0,mm2.start()),line.rfind('; ',0,mm2.start()))
            exc=line[ini+2:] if ini>40 else line
            if mm2.start()-(ini+2 if ini>40 else 0)>150: exc='… '+line[max(0,mm2.start()-90):]
            mot.append({'tipo':k,'ref':ref,'excerto':exc[:240]})
            if ORD[lv]>ORD[nivel]: nivel=lv
      if mot: A[a.lower()]={'diploma':i,'titulo':tit[:90],'nivel':nivel,'motivos':mot}
      else: A.pop(a.lower(),None)
  OUT[m]=A
json.dump(OUT,open('/mnt/project-files/reuniao-camara/scripts/artigos.json','w'),ensure_ascii=False)
print({m:(len(A),collections.Counter(v['nivel'] for v in A.values())['sim'],collections.Counter(v['nivel'] for v in A.values())['recomendada']) for m,A in OUT.items()})
