import json,re
R=json.load(open('fichas-reextraidas.json'))
D=json.load(open('/mnt/project-files/regras/municipios/barreiro.json'))['uopg']
def num(x):
    x=x.strip()
    if x in('–','-','—',''): return None
    try: return float(x.replace(',','.')) if ',' in x else int(x)
    except: return x
def grab(g,pat,conv=lambda s: float(s.replace(',','.'))):
    m=re.search(pat,g); return conv(m.group(1)) if m else None
out=[]
for r,d in zip(R,D):
    g=r['gestao'];q=r['quadro']
    quadro={k:dict(zip(['1981','1991','limite'],[num(v) for v in (q.get(k) or [])][:3])) for k in ['fogos','hab','fha','habha'] if q.get(k)}
    P={'ib':grab(g,r'\bib\b[^:]*:\s*([\d,]+)'),'p_pct':grab(g,r'\bp\s*\(percentagem de solo edificado\)\s*:\s*([\d,]+)'),
       'Db_fogos_ha':grab(g,r'\bDb\b[^—]*—\s*([\d,]+)\s*F/ha'),'Dlq_fogos_ha':grab(g,r'\bDlq\b[^—]*—\s*([\d,]+)\s*F/ha'),
       'fogos_max':grab(g,r'\bF\s*\(número de fogos\)\s*:\s*([\d.]+)',lambda s:int(s.replace('.',''))),
       'habitantes_max':grab(g,r'\bP\s*\(número de habitantes\)\s*:\s*([\d.]+)',lambda s:int(s.replace('.',''))),
       'Sb_ha':grab(g,r'\bSb\b[^:]*:\s*([\d,]+)\s*ha'),'Slq_ha':grab(g,r'\bSlq\b[^:]*:\s*([\d,]+)\s*ha'),
       'Sl_ha':grab(g,r'\bSl\b \(superfície loteável\)[^—:]*[—:]\s*([\d,]+)\s*ha'),'pL_pct':grab(g,r'\bpL\b[^—:]*[—:]\s*([\d,]+)\s*%'),
       'Ceq_m2_fogo':grab(g,r'\bCeq\b[^:]*:\s*([\d,]+)'),'Ccom_m2_fogo':grab(g,r'\bCcom\b[^:]*:\s*([\d,]+)'),
       'COF_m2_fogo':grab(g,r'\bCOF\b[^:]*:\s*([\d,]+)'),'Catv_m2_fogo':grab(g,r'\bCatv\b[^:]*:\s*([\d,]+)'),
       'CESTH_lugares_fogo':grab(g,r'\bCESTH\b \(capitação[^)]*\)\s*:\s*([\d,]+)'),'CESTPU':grab(g,r'CESTPU[^:]*:\s*([^(;]+?)\s*\(',str)}
    P={k:v for k,v in P.items() if v is not None}
    pisos=[s.strip() for s in re.split(r';|\.\s',g) if re.search(r'pisos|cércea',s,re.I)]
    sub=[]
    nm=grab(g,r'número máximo de fogos:?\s*([\d.]+)',lambda s:int(s.replace('.','')))
    if nm: sub.append({'texto':'número máximo de fogos na parte da unidade fora da área com características gerais de ocupação','fogos_max':nm})
    if r['n']==155: sub.append({'texto':'parcela do loteamento já iniciado (edifícios de cinco pisos)','Db_fogos_ha':70,'pisos_max':6})
    if r['n']==59: P['comercio_pisos_terreos_m2_fogo']=8.0
    gestao_tipo=[]
    if re.search(r'plano de pormenor',g,re.I): gestao_tipo.append('plano de pormenor')
    if re.search(r'plano de urbanização',g,re.I): gestao_tipo.append('plano de urbanização (referido)')
    if re.search(r'loteamento|alvará',g,re.I): gestao_tipo.append('loteamento/alvará (referido)')
    nome=d['nome']
    out.append({'id':d['id'],'ordem_publicacao':r['n'],'nome':nome,'freguesia':d['freguesia'],'categoria':d['categoria'],
      'area_total_ha':r['area_ha'],'uso_dominante':d['uso_dominante'],'usos_compativeis':d['usos_compativeis'],
      'quadro':quadro,'parametros':P,'subareas':sub,'alturas_texto':pisos,'gestao':gestao_tipo,'condicionamentos':d['condicionamentos'],
      'texto_gestao':g,'artigo':'Art. 8.º, n.os 4 e 5; Anexo I, ficha n.º %d por ordem de publicação'%r['n']})
json.dump({'municipio':'barreiro','fonte':'Deliberação n.º 1648/2024, DR 2.ª série n.º 248 de 23-12-2024, Anexo I, pp. 45–159','pdf':'https://files.diariodarepublica.pt/2s/2024/12/248000000/0033300491.pdf',
 'validacao':'Valores numéricos conferidos por duas extrações independentes (rascunho de 2026-12-16 e reextração de 2026-12-17) e revisão à mão das 8 divergências e das fichas com subáreas (14, 15, 155). Numeração por ordem de publicação; confirmar na Planta de Identificação das UOPG.',
 'automaticCapacity':False,'motivo_sem_calculo':'Não há geometria pública das 177 UOPG; a CRUS do Barreiro tem 109 polígonos e não traz o código da unidade.',
 'unidades':out},open('barreiro-uopg-validadas.json','w'),ensure_ascii=False,indent=1)
print(len(out))
