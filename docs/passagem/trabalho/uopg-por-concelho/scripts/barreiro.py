"""Converte prova/barreiro/barreiro-uopg-validadas.json (177 fichas já validadas) para o esquema uopg-regras."""
import json
src=json.load(open('/mnt/project-files/prova/barreiro/barreiro-uopg-validadas.json'))
U=[]
for x in src['unidades']:
    p=x['parametros']; ref=x['artigo']; ges=x['gestao']
    pp='plano de pormenor' in ges
    lote=any('loteamento' in g for g in ges)
    ced=[]
    if p.get('Ceq_m2_fogo') is not None: ced.append({'tipo':'equipamentos','valor':f"{p['Ceq_m2_fogo']} m²/fogo",'condicao':'','ref':ref})
    if p.get('COF_m2_fogo') is not None: ced.append({'tipo':'outros fins','valor':f"{p['COF_m2_fogo']} m²/fogo",'condicao':'','ref':ref})
    fogos=[{'valor':p['fogos_max'],'condicao':'máximo da unidade (quadro da ficha)','ref':ref}] if p.get('fogos_max') is not None else []
    fogos+= [{'valor':s['fogos_max'],'condicao':s['texto'],'ref':ref} for s in x['subareas'] if s.get('fogos_max')]
    if not fogos and x['quadro'].get('fogos',{}).get('limite') is not None:
        fogos=[{'valor':x['quadro']['fogos']['limite'],'condicao':'limite do quadro de fogos','ref':ref}]
    nivel='recomendada' if (pp or not p) else 'nao'
    import re as _re
    _N={'um':1,'dois':2,'três':3,'tres':3,'quatro':4,'cinco':5,'seis':6,'sete':7,'oito':8,'nove':9,'dez':10}
    pisos=[{'valor':(int(m.group(1)) if m.group(1).isdigit() else _N[m.group(1).lower()]),'condicao':t[:160],'ref':ref} for t in x['alturas_texto']+[x.get('texto_gestao') or ''] for m in _re.finditer(r'(\d+|um|dois|três|tres|quatro|cinco|seis|sete|oito|nove|dez)\s+pisos',t,_re.I)]
    q=x['quadro']; dens=[]
    if q.get('fha',{}).get('limite') is not None: dens.append({'valor':f"{q['fha']['limite']} fogos/ha (limite do quadro)",'condicao':'','ref':ref})
    if q.get('habha',{}).get('limite') is not None: dens.append({'valor':f"{q['habha']['limite']} hab./ha (limite do quadro)",'condicao':'','ref':ref})
    outros_extra=[]
    if p.get('p_pct') is not None: outros_extra.append({'texto':f"percentagem de ocupação máxima {p['p_pct']} %",'ref':ref})
    if p.get('habitantes_max') is not None: outros_extra.append({'texto':f"habitantes máx. {p['habitantes_max']}",'ref':ref})
    if p.get('Ccom_m2_fogo') is not None: outros_extra.append({'texto':f"área de comércio/serviços {p['Ccom_m2_fogo']} m²/fogo (parâmetro da ficha, não é cedência)",'ref':ref})
    U.append({'id':x['id'],'nome':x['nome'],'tipo':'UOPG','pai':None,'ref':ref,
      'execucao':{'instrumento':(['PP'] if pp else [])+(['loteamento'] if lote else []) or ['livre'],'obrigatorio_antes_de_edificar':None,
                  'operacoes_tratadas_como_loteamento':None,'sistema':None,'ref':ref},
      'limiares_area':[],
      'parametros':{'indice':[{'valor':p['ib'],'tipo':'edificabilidade bruto','base':'UOPG','condicao':'','ref':ref}] if p.get('ib') is not None else [],
         'altura_m':[],'pisos':pisos,'fogos_max':fogos,
         'densidade':dens+([{'valor':f"{p['Db_fogos_ha']} fogos/ha bruta; {p.get('Dlq_fogos_ha')} líquida",'condicao':'','ref':ref}] if p.get('Db_fogos_ha') is not None else []),
         'area_construcao_max_m2':[],'afastamentos':[],'lote_minimo_m2':[],
         'outros':outros_extra+[{'texto':t,'ref':ref} for t in x['alturas_texto']]+([{'texto':f"estacionamento habitação {p['CESTH_lugares_fogo']} lug./fogo; público {p.get('CESTPU')}",'ref':ref}] if p.get('CESTH_lugares_fogo') else [])},
      'usos':{'dominante':x.get('uso_dominante',''),'admitidos':[x.get('usos_compativeis','')] if x.get('usos_compativeis') else [],'interditos':[],'habitacao_custos_controlados':'','ref':ref},
      'cedencias':ced,'alternativas_cedencia':[],'encargos':[],'estudos_obrigatorios':[],
      'planos_ou_titulos':[{'o_que':g,'ref':ref} for g in ges if 'referido' in g],
      'reuniao_camara':{'nivel':nivel,'motivo':'A ficha da UOPG designa gestão por plano de pormenor (instrumento previsto; ver no SNIT se já está em vigor).' if pp else ('Parâmetros fixos na ficha da UOPG.' if p else ('Ficha sem índices; limite de fogos do quadro.' if fogos else 'Ficha sem parâmetros numéricos: regras da categoria.')),
                        'criterio':'uopg' if pp else ('' if p else 'uopg')},
      'documentos_a_pedir':[['Estado do plano de pormenor da UOPG','Câmara Municipal']] if pp else [],
      'citacoes':[{'ref':ref,'texto':x['texto_gestao'][:250]}] if x.get('texto_gestao') else [],
      'confianca':'media','notas':('Condicionamentos: '+x['condicionamentos']+'. ' if x.get('condicionamentos') else '')+'Convertido por script das fichas validadas; «gestão através de PP» designa o instrumento, não proíbe licenciar antes (auditoria 17/12/2026).'})
out={'municipio':'barreiro','fonte':{'diploma':'Deliberação 1648/2024 (republicação), Anexo I','url':src['pdf'],'onde':'Anexo I, 177 fichas'},
     'regras_comuns':[{'regra':'Gestão por UOPG com fichas do Anexo I','ref':'art. 8.º, n.os 4 e 5','citacao':''}],
     'unidades':U,'lacunas':['Sem geometria oficial das UOPG; mapa georreferenciado pelo projeto em prova/barreiro/barreiro-uopg.geojson (10 por resolver).','Conversão mecânica: auditar o sentido de «gestão através de PP» (obrigatório vs preferencial).']}
json.dump(out,open('/mnt/project-files/uopg-regras/barreiro.json','w'),ensure_ascii=False,indent=1)
import collections;print(len(U),collections.Counter(u['reuniao_camara']['nivel'] for u in U))
