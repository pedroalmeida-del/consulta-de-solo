"""Implementação de referência dos critérios «reunião na câmara» (v2, após auditoria de 17/12/2026)."""
import json,re,glob,sys,collections
S='/mnt/project-files/reuniao-camara/scripts/'
ART=json.load(open(S+'artigos.json'))
ORD={'nao':0,'recomendada':1,'sim':2}
REN_SEM_DGT={'alcochete','amadora','barreiro','montijo','sesimbra'}
UOPG_INDICATIVA={'alcochete'}   # art. 70.º: UOP = perímetros urbanos, só orientam planos
# Só estas marcas plano_obrigatorio podem dar «sim» (lidas à mão); as outras descem a «recomendada».
VALIDADOS_SIM={('alcochete','41'),('alcochete','42'),('alcochete','47'),('almada','107'),('almada','112'),('almada','124'),('almada','61'),('amadora','36'),('loures','61'),('odivelas','39'),('vila-franca-de-xira','111')}
CONDICAO_SUBZONA={('alcochete','41'):r'\bUE ?2\b',('alcochete','42'):r'\bUE ?3\b',('alcochete','47'):r'\bUI ?[12]\b',('vila-franca-de-xira','111'):r'uopg|unidade'}
INFORMATIVOS={('mafra','48')}   # «preferencialmente» PU/PP/UE: supletivo
FALSOS={('cascais','128'),('lisboa','36'),('vila-franca-de-xira','87'),('alcochete','40'),('odivelas','5'),('loures','191'),('moita','57'),('odivelas','22')}
SADO={'setubal','palmela','sesimbra'}   # parte ou todo na RH6 (Sado)
def arh(mun): return 'APA – ARH do Alentejo (bacia do Sado / POC Espichel-Odeceixe) ou ARH do Tejo e Oeste, conforme a bacia' if mun in SADO else 'APA – ARH do Tejo e Oeste'
def arts(lst):
  """Só números de artigo: seguidos de «.º» ou no início do elemento; ignora n.º, alíneas, quadros, portarias, anexos, UOPG."""
  out=[]
  for s in lst or []:
    s=str(s)
    s=re.sub(r'(n\.?\s?º|n\.os|quadro|portaria|decreto|\bdl\b|anexo|uopg|ficha|aviso|declaração|rcm)\s*[\w\-/\.]*(\s*(,|e|a)\s*\d+)*','',s,flags=re.I)
    s=re.sub(r'\d+\s*/\s*\d+','',s).strip()
    for m in re.finditer(r'(?:^|(?<=[\s(]))(\d+)\.?º(?:-([A-Z]))?(?:\s*(?:a|–)\s*(\d+)\.?º)?|^(\d+)\b',s):
      a=int(m.group(1) or m.group(4)); b=m.group(3)
      if b and int(b)>a: out+=[str(x) for x in range(a,int(b)+1)]
      else: out.append(str(a)+('-'+m.group(2).lower() if m.group(2) else ''))
  return out
def area(lst,excl=True):
  return sum(x.get('area_m2',0) for x in lst or [] if not (excl and re.search(r'exclus',str((x.get('atributos') or {}).get('tipologia','')),re.I)))
def tipo_classe(c):
  cl=c.get('classe','')
  if 'Rústico' in cl: return 'rustico'
  if 'Urbano' in cl: return 'urbano'
  return 'outro'   # estuário, plano de água, não classificado
def avaliar(mun,f,artigos,contexto=None):
  ctx=contexto or {}
  A=f.get('area_lote_m2') or 1
  mot=[];docs=[]
  def add(n,crit,txt,base,doc=None):
    mot.append({'nivel':n,'criterio':crit,'motivo':txt,'base':base})
    if doc: docs.append(doc)
  crus=f.get('crus',[])
  muns={c.get('municipio') for c in crus if c.get('municipio')}
  if len(muns)>1: add('sim','dois_municipios','O terreno fica em dois concelhos.','Competência de cada câmara')
  grupos=collections.defaultdict(float)
  for c in crus: grupos[(c.get('classe','').strip(),re.sub(r'\s+',' ',c.get('designacao','')).strip())]+=c['area_m2']
  parts=sorted(grupos.values(),reverse=True)
  if len(parts)>1:
    minor=sum(parts[1:])
    m=re.search(r'1\s*[:/]\s*(\d+)',str(crus[0].get('escala') or ''))
    esc=int(m.group(1)) if m else 10000
    tol=0.0002*esc
    perim=A**0.5   # comprimento típico de um limite que atravessa o terreno
    if minor/A>=0.05 and minor>=20 and minor>tol*perim:
      add('recomendada','duas_classes',f'O terreno tem {len(parts)} zonas ({round(minor)} m² fora da principal); confirmar a regra de cada parte.','Planta de ordenamento do PDM')
    else:
      add('nao','limite_classe',f'Pequena parte ({round(minor)} m²) noutra zona, dentro da imprecisão da planta 1:{esc} (±{tol:.0f} m).','Planta de ordenamento, escala')
  if any('urbanizável' in c.get('classe','').lower() and 'transit' in c.get('classe','').lower() and c['area_m2']/A>=0.05 for c in crus):
    add('recomendada','urbanizavel_transitorio','Solo urbanizável em regime transitório: confirmar se ainda pode ser programado ou se perdeu a classificação.','RJIGT (DL 80/2015), art. 199.º (a confirmar)',{'doc':'Informação sobre a programação/reclassificação','a_quem':'Câmara Municipal'})
  rus_a=sum(c['area_m2'] for c in crus if tipo_classe(c)=='rustico')
  out_a=sum(c['area_m2'] for c in crus if tipo_classe(c)=='outro')
  # solo urbano não edificável (espaços verdes/proteção) conta como «fora» para a REN/RAN/cheias:
  # a condicionante aí não muda a resposta, que já é «não edifica».
  verde_a=sum(c['area_m2'] for c in crus if tipo_classe(c)=='urbano' and re.search(r'verde|estrutura ecol',c.get('designacao','')+' '+c.get('categoria',''),re.I))
  urb_a=max(A-rus_a-out_a-verde_a,0)
  so_urb=urb_a>=0.95*A
  urb_ok=urb_a>=max(20,0.02*A)   # há solo urbano edificável com expressão
  rus=rus_a>0
  C=f.get('condicionantes',{})
  def frac(k): return area(C.get(k))/A
  def frac_urb(keys):
    if not urb_ok: return 0.0
    a=max(area(C.get(k)) for k in keys)
    return max(0.0,a-rus_a-out_a-verde_a)/urb_a
  for k,ent,base in [('REN (DGT/SRUP)','CCDR LVT','RJREN (DL 166/2008, redação atual), art. 20.º e anexo II'),('RAN (DGT/SRUP)','Entidade Regional da RAN LVT','RJRAN (DL 73/2009), arts. 22.º e 23.º')]:
    nome=k.split()[0]; fr=frac(k)
    if fr<0.02: continue
    fu=fr*A/urb_a if so_urb and urb_a else frac_urb([k])
    fmax=min(area(C.get(k)),urb_a)/urb_a if urb_ok else 0.0   # limite superior sem geometria por parte
    if urb_ok and fu>=0.95: add('sim','condicionante_total_urbano',f'{nome} em todo o solo urbano do terreno: confirmar com a câmara e a {ent} se há exclusão ou uso admitido.',base,{'doc':f'Delimitação {nome} e eventual exclusão','a_quem':'Câmara Municipal / '+ent})
    elif urb_ok and fu>=0.5: add('sim','condicionante_maioria',f'{nome} em pelo menos {round(fu*100)} % do solo urbano do terreno: só a câmara e a {ent} dizem o que resta edificável.',base,{'doc':f'Delimitação {nome} à escala do terreno','a_quem':'Câmara Municipal / '+ent})
    elif urb_ok and fu>=0.02: add('recomendada','condicionante_parcial',f'{nome} em parte do solo urbano ({round(fu*100)} %): implantar fora dela.',base,{'doc':f'Extrato da planta de condicionantes ({nome})','a_quem':'Câmara Municipal'})
    elif urb_ok and fmax>=0.02: add('recomendada','condicionante_por_localizar',f'{nome} ({round(fr*100)} % do terreno) pode tocar o solo urbano edificável: confirmar onde está.',base,{'doc':f'Extrato da planta de condicionantes ({nome})','a_quem':'Câmara Municipal'})
    else: add('nao','condicionante_rustico',f'{nome} ({round(fr*100)} % do terreno) fora do solo urbano edificável: só usos do regime, decididos pela {ent}.',base,{'doc':'Comunicação/parecer (só para uso admitido no regime)','a_quem':ent})
  if mun in REN_SEM_DGT and rus and not any('ren' in k.lower() and ':' in k and C[k] for k in C): add('recomendada','ren_por_confirmar','A REN deste concelho não está na base nacional; confirmar na planta de condicionantes da câmara.','Lacuna de dados (DGT sem REN vetorial)',{'doc':'Extrato da planta de condicionantes (REN)','a_quem':'Câmara Municipal / CCDR LVT'})
  CH=['Cheia 20 anos (APA)','Cheia 100 anos fluvial (APA)','Cheia 100 anos costeira (APA)']
  frc=max(frac(k) for k in CH)
  if frc>=0.02:
    fu=frc*A/urb_a if so_urb and urb_a else frac_urb(CH)
    fmax=min(max(area(C.get(k)) for k in CH),urb_a)/urb_a if urb_ok else 0.0
    if urb_ok and fu>=0.5: add('sim','zona_inundavel_maioria','Zona inundável em mais de metade do solo urbano edificável.','PGRI; regime do PDM para zonas inundáveis',{'doc':'Parecer/TURH','a_quem':arh(mun)})
    elif urb_ok and fmax>=0.02: add('recomendada','zona_inundavel',f'Zona inundável em {round(frc*100)} % do terreno, possivelmente no solo urbano edificável.','PGRI; regime do PDM para zonas inundáveis',{'doc':'Parecer/TURH','a_quem':arh(mun)})
    else: add('nao','zona_inundavel_sem_edificavel',f'Zona inundável em {round(frc*100)} % do terreno, sem solo urbano edificável.','PGRI',{'doc':'Parecer/TURH (só para uso admitido)','a_quem':arh(mun)})
  if frac('POC área (APA)')>=0.02: add('nao','poc','Área do Programa da Orla Costeira.','POC aplicável',{'doc':'Parecer','a_quem':arh(mun)})
  if max(frac('Área protegida (ICNF)'),frac('Áreas protegidas (SRUP)'))>=0.02: add('nao','area_protegida','Área protegida.','RJCNB (DL 142/2008) e programa da área protegida',{'doc':'Parecer','a_quem':'ICNF'})
  elif max(frac('ZEC/SIC (ICNF)'),frac('ZPE (ICNF)'),frac('ZEC (SRUP)'),frac('ZPE (SRUP)'))>=0.02: add('nao','rede_natura','Rede Natura 2000.','DL 140/99',{'doc':'Parecer','a_quem':'ICNF'})
  if frac('AUGI (DGT)')>=0.02:
    if ctx.get('augi_alvara_por_confirmar'): add('recomendada','augi_alvara_por_confirmar',ctx['augi_alvara_por_confirmar'],'Lei 91/95',{'doc':'Planta do alvará de reconversão e quadro dos lotes','a_quem':'Câmara Municipal'})
    elif ctx.get('augi_com_titulo'): add('nao','augi_com_titulo','AUGI com título de reconversão: os parâmetros vêm do alvará.','Lei 91/95',{'doc':'Alvará de reconversão e quadro do lote','a_quem':'Câmara Municipal'})
    else: add('sim','augi','Área urbana de génese ilegal sem título conhecido: a edificação depende da reconversão.','Lei 91/95 (AUGI)',{'doc':'Título de reconversão e quadro do lote','a_quem':'Câmara Municipal e comissão de administração'})
  if frac('Regime florestal (DGT)')>=0.02: add('nao','regime_florestal','Regime florestal.','Legislação do regime florestal',{'doc':'Parecer','a_quem':'ICNF'})
  if frac('Rede rodoviária nacional')>=0.02: add('nao','estrada','Servidão da estrada.','Lei 34/2015 (EERRN)',{'doc':'Parecer/autorização','a_quem':'Infraestruturas de Portugal (ou concessionária)'})
  if frac('Rede ferroviária')>=0.02: add('nao','ferrovia','Servidão ferroviária.','DL 276/2003',{'doc':'Parecer','a_quem':'Infraestruturas de Portugal'})
  if frac('Rede elétrica')>=0.02: add('nao','linha_eletrica','Linha elétrica.','Regulamento de Segurança de Linhas Elétricas de Alta Tensão',{'doc':'Distâncias de segurança','a_quem':'REN / E-REDES'})
  if frac('Defesa militar (zonas)')>=0.02: add('nao','militar','Servidão militar.','Decreto da servidão',{'doc':'Parecer','a_quem':'Ministério da Defesa Nacional'})
  aglom=any(re.search(r'aglomerado rural',c.get('designacao','')+' '+c.get('categoria',''),re.I) for c in crus)
  for x in C.get('Perigosidade de incêndio rural',[]):
    t=(x.get('atributos',{}).get('tipologia') or '').lower()
    if rus and not aglom and 'alta' in t and x['area_m2']/A>=0.02:
      add('nao','incendio','Perigosidade de incêndio alta/muito alta em solo rústico: nova edificação em regra proibida.','DL 82/2021 (SGIFR), art. 60.º (a confirmar)',{'doc':'Parecer (exceções do art. 60.º)','a_quem':'Câmara Municipal'}); break
  if rus and C.get('Perigosidade de incêndio rural') and not any((x.get('atributos',{}).get('tipologia') or '') for x in C['Perigosidade de incêndio rural']):
    add('nao','incendio_sem_classe','Perigosidade de incêndio sem classe na cópia nacional: confirmar a classe na carta municipal.','DL 82/2021',{'doc':'Carta de perigosidade de incêndio rural (classe)','a_quem':'Câmara Municipal'})
  if C.get('Árvores de interesse público'): add('nao','arvore','Árvore de interesse público.','Lei 53/2012',{'doc':'Parecer','a_quem':'ICNF'})
  infra_a=sum(s.get('area_m2',0) for s in f.get('subzonas',[]) if re.search(r'infraestrutura|EUE ?3',(s.get('rotulo') or '')+' '+(s.get('subzona') or ''),re.I))
  if so_urb and infra_a<0.5*A and any(re.search(r'equipamento|uso especial',c.get('designacao','')+' '+c.get('categoria',''),re.I) and c['area_m2']/A>=0.5 for c in crus):
    add('sim','equipamento','Categoria de equipamento: uso privado depende de decisão da câmara.','PDM (categoria de equipamentos)',{'doc':'Informação sobre o programa previsto','a_quem':'Câmara Municipal'})
  def eficaz(p):
    din=p.get('dinamica') or []
    ult=(din[0].get('condicao','') if din else '').upper()
    return (p.get('pontos_dentro_de_5') or 0)>0 and not p.get('erro') and not re.search(r'REVOGA|SUSPENS|CADUC',ult)
  PL=f.get('planos_snit') or []
  tem_plano=any(eficaz(p) for p in PL) or ctx.get('plano_eficaz',False)
  for p in PL:
    din=p.get('dinamica') or []
    if (p.get('pontos_dentro_de_5') or 0)>0 and din and re.search(r'SUSPENS|MEDIDAS PREVENTIVAS',din[0].get('condicao','').upper()):
      add('recomendada','suspensao_registada',f"{p.get('nome')}: última dinâmica no SNIT é «{din[0].get('condicao')}» ({din[0].get('data')}); confirmar se ainda vigora.",'RJIGT (suspensão/medidas preventivas)',{'doc':'Informação sobre a vigência da suspensão','a_quem':'Câmara Municipal'})
  fontes=list(f.get('subzonas',[]))+[{'camada':'uopg','rotulo':f"UOPG {u.get('uopg')} {u.get('nome','')}",'area_m2':u.get('area_m2',0)} for u in f.get('uopg') or []]
  for k,v in C.items():
    if re.search(r':(s?uopg|unop)$',k) and v: fontes.append({'camada':'uopg','rotulo':k.split(':')[1].upper(),'area_m2':area(v)})
  for s in fontes:
    cam=(s.get('camada','')+' '+(s.get('subzona') or '')+' '+s.get('rotulo','')).lower()
    if re.search(r'uopg|suopg|unop|unidade operativa|\buop\d?\b|unidade de execu',cam) and mun not in UOPG_INDICATIVA and s.get('area_m2',0)/A>=0.05 and not tem_plano:
      add('recomendada','uopg',f"Dentro de {s.get('rotulo') or s.get('subzona')}: confirmar termos de referência, plano ou unidade de execução.",'PDM (UOPG); RJIGT, execução por unidades de execução',{'doc':'Ficha/termos de referência da UOPG e estado do plano','a_quem':'Câmara Municipal'}); break
  for k,v in C.items():
    if re.search(r'reservas?-solo',k) and v and area(v)/A>=0.02:
      add('sim' if mun=='odivelas' else 'recomendada','reserva_solo',f'Reserva de solo ({round(area(v))} m²): operações precedidas de unidade de execução.','PDM de Odivelas, art. 39.º, n.º 4' if mun=='odivelas' else 'PDM (reservas de solo)',{'doc':'Delimitação da unidade de execução e termos do contrato','a_quem':'Câmara Municipal'})
  if ctx.get('medidas_preventivas_em_vigor'): add('sim','medidas_preventivas','Medidas preventivas ou suspensão de plano em vigor na área.','RJIGT (medidas preventivas e suspensão)',{'doc':'Aviso das medidas e informação sobre a pretensão','a_quem':'Câmara Municipal'})
  if ctx.get('divergencia_cartografica'): add('sim','divergencia_cartografica',ctx['divergencia_cartografica'],'Plantas oficiais divergentes',{'doc':'Planta de ordenamento à escala do terreno (certidão)','a_quem':'Câmara Municipal'})
  AI=ART.get(mun,{})
  for a in arts(artigos):
    if (mun,a) in FALSOS or (mun,a) in INFORMATIVOS: continue
    v=AI.get(a.lower())
    if not v: continue
    for x in v['motivos']:
      t=x['tipo']
      if t=='plano_obrigatorio':
        if tem_plano: continue
        cond=CONDICAO_SUBZONA.get((mun,a))
        subs=' '.join((s.get('subzona') or '')+' '+(s.get('rotulo') or '') for s in fontes)
        ok=(mun,a) in VALIDADOS_SIM and (not cond or re.search(cond,subs,re.I))
        n='sim' if ok else 'recomendada'
      elif t=='estudo': n='recomendada'
      elif t=='excecao': n='recomendada' if (rus and not so_urb) else 'nao'
      else: continue
      add(n,'pdm_'+t,x['excerto'][:160],f"PDM, art. {x['ref']}"+(' (marca automática por confirmar)' if t=='plano_obrigatorio' and n=='recomendada' else ''),{'doc':'Pedido de informação prévia (PIP)','a_quem':'Câmara Municipal'} if n=='sim' else None)
  nivel=max([m['nivel'] for m in mot] or ['nao'],key=ORD.get)
  seen=set();dd=[]
  for d in docs:
    k=(d['doc'],d['a_quem'])
    if k not in seen: seen.add(k); dd.append(d)
  return nivel,mot,dd
if __name__=='__main__':
  base='/mnt/project-files/prova/terrenos/'
  rows=[];cm=collections.Counter()
  for fb in sorted(glob.glob(base+'bruto/*.json')):
    mun=fb.split('/')[-1][:-5]; B=json.load(open(fb)); E=json.load(open(base+'esperado/'+mun+'.json'))
    El={l['id']:l for l in (E['lotes'] if isinstance(E,dict) else E)}
    for l in B['lotes']:
      e=El.get(l['id'])
      if not e or 'factos' not in l: continue
      n,mot,dd=avaliar(mun,l['factos'],(e.get('regras') or {}).get('artigos'))
      exp=str(e.get('reuniao_camara'))
      en='sim' if exp.startswith('sim') else 'recomendada' if exp.startswith('recomend') else 'nao' if exp.lower().startswith(('não','nao')) else '?'
      cm[(en,n)]+=1
      rows.append((l['id'],en,n,exp[:70],'; '.join(sorted({m['criterio'] for m in mot if m['nivel']==n}))))
  print(cm)
  for r in rows:
    if r[1]!=r[2]: print(*r,sep=' | ')
