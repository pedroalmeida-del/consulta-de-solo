"""Re-extração independente das 177 fichas do Anexo I do PDM do Barreiro (Deliberação 1648/2024, pp. 45-159)
e comparação com o rascunho regras/municipios/barreiro.json. Uso: python3 -I reextrair_fichas.py anexo-layout.txt"""
import re,json,sys
txt=open(sys.argv[1],encoding='utf8').read()
lines=[l for l in txt.split('\n') if not re.match(r'^\s*(2\.ª série|N\.º 248|23-12-2024|Deliberação n\.º 1648/2024|\d+/159)\s*$',l)]
t='\n'.join(lines)
t=t[t.index('ANEXO I'):]
end=t.find('ANEXO II'); t=t if end<0 else t[:end]
parts=re.split(r'\n\s*Freguesia:\s*',t)[1:]
num=lambda s: float(s.replace(' ','').replace('.','').replace(',','.')) if s else None
def n2(s):
    s=s.strip().replace(' ','')
    return float(s.replace(',','.'))
fichas=[]
for i,p in enumerate(parts,1):
    flat=re.sub(r'\s+',' ',p)
    f={'n':i}
    m=re.match(r'([^.]+?)\.?\s*Classe e categoria:\s*([A-Z]+)\.?\s*Designação:\s*(.+?)\.\s',flat)
    if m: f['freguesia'],f['categoria'],f['nome']=m.group(1).strip(),m.group(2),m.group(3).strip()
    m=re.search(r'Área total:\s*([\d.,\s]+?)\s*ha',flat); f['area_ha']=n2(m.group(1)) if m else None
    tab={}
    for row,key in [(r'\nFogos\s+([^\n]*)','fogos'),(r'\nHabitantes\s+([^\n]*)','hab'),(r'\nF/ha\s+([^\n]*)','fha'),(r'\nHab\./ha\s+([^\n]*)','habha')]:
        m=re.search(row,p)
        if m: tab[key]=[x.replace(' ','') for x in re.split(r'\s{2,}',m.group(1).strip())]
    f['quadro']=tab
    m=re.search(r'Tipo e parâmetros de gestão:\s*(.*)$',flat); g=m.group(1) if m else ''
    f['gestao']=g
    P={}
    pats={'ib':r'\bib\b[^:]*:\s*([\d,]+)','p_pct':r'\bp\s*\(percentagem[^:]*:\s*([\d,]+)','Db':r'\bDb\b[^—:-]*[—:-]+\s*([\d,]+)\s*F/ha','Dlq':r'\bDlq\b[^—:-]*[—:-]+\s*([\d,]+)\s*F/ha',
          'F':r'\bF\s*\(número de fogos\)\s*:\s*([\d.]+)','Sb':r'\bSb\b[^:]*:\s*([\d,]+)\s*ha','Slq':r'\bSlq\b[^:]*:\s*([\d,]+)\s*ha','Ceq':r'\bCeq\b[^:]*:\s*([\d,]+)','Ccom':r'\bCcom\b[^:]*:\s*([\d,]+)',
          'COF':r'\bCOF\b[^:]*:\s*([\d,]+)','CESTH':r'\bCESTH\b[^:]*:\s*([\d,]+)','nmax':r'número máximo de fogos:?\s*([\d.]+)'}
    for k,r in pats.items():
        v=[x for x in re.findall(r,g)]
        if v: P[k]=[n2(x.replace('.','')) if k in('F','nmax') else n2(x) for x in v]
    f['param']=P
    f['conjuntos']=max([len(v) for k,v in P.items() if k in('ib','Db','F','p_pct')]+[0])
    fichas.append(f)
json.dump(fichas,open('fichas-reextraidas.json','w'),ensure_ascii=False,indent=1)
print(len(fichas),'fichas')
