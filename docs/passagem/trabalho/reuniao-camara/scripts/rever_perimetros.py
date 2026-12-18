"""Revisão manual dos esperados automáticos dos 18 perímetros (Claude Opus 5.5, 17/12/2026).
Guarda o esperado original em esperado_automatico_original e regista cada alteração em revisao[]."""
import json,glob,copy,re,sys
sys.path.insert(0,'/mnt/project-files/reuniao-camara/scripts')
from avaliar import avaliar
D='/mnt/project-files/prova/motor/perimetros/'
NAO_COND=re.compile(r'(prof-lvt|sistema-urbano|plantas-localizacao|perimetros-urbanos|uso-solo|:uopg|:suopg|uopg-classif|planos-pormenor|planos-urbanizacao|:ran$|incendio-rural|montijo:sig-26[56]|montijo:pdm-66|seixal:SARUP|odivelas:ren-)')
DUP={'ZPE (SRUP)':'ZPE (ICNF)','ZEC (SRUP)':'ZEC/SIC (ICNF)','Áreas protegidas (SRUP)':'Área protegida (ICNF)'}
def cond_limpa(F,A,extra):
  out=[];alt=[]
  for k,v in F['condicionantes'].items():
    if not v: continue
    a=sum(x.get('area_m2',0) for x in v)
    if NAO_COND.search(k): alt.append(f'retirado «{k}» (não é condicionante ou foi traduzido abaixo)'); continue
    if k in DUP and F['condicionantes'].get(DUP[k]): alt.append(f'retirado «{k}» (duplica {DUP[k]})'); continue
    if k=='Servidão aeronáutica':
      tip={(x.get('atributos') or {}).get('tipologia','') for x in v}
      out.append(f'Servidão aeronáutica: todo o terreno ({", ".join(sorted(t for t in tip if t)) or "zona de servidão"}; só limita alturas, parecer ANAC se exceder)')
      if a>A: alt.append(f'servidão aeronáutica: área {round(a)} m² > terreno (camadas sobrepostas) → «todo o terreno»')
      continue
    if k=='Perigosidade de incêndio rural':
      tip=sorted({(x.get('atributos') or {}).get('tipologia') or 's/ classe' for x in v})
      out.append(f'Perigosidade de incêndio rural ({"/".join(tip)}): só restringe fora do solo urbano (DL 82/2021, art. 60.º)'); continue
    if k.startswith('REN'):
      exc=sum(x.get('area_m2',0) for x in v if 'exclus' in str((x.get('atributos') or {}).get('tipologia','')).lower())
      if exc:
        a-=exc; alt.append(f'REN: retiradas «Áreas de exclusão» ({round(exc)} m²), que não são REN')
        out.append(f'{k}: {round(a)} m² (mais {round(exc)} m² excluídos da REN)'); continue
    if a>A*1.001: alt.append(f'«{k}»: {round(a)} m² > terreno (geometrias sobrepostas) → limitado a {round(A)} m²'); a=A
    out.append(f'{k}: {round(a)} m²')
  return out+extra,alt
OV={}  # correções por concelho: dict com chaves opcionais
OV['alcochete']=dict(regras=['24.º (Espaço natural II)','36.º-A e 36.º-B (UAE1, alteração de 2024)'],
  regras_nota='Retirado «27.º, n.os 4 e 5» (copiado de outro lote); UAE1 tem regime próprio desde o Aviso 15747/2024 e a habitação nova é interdita.',
  estacionamento=dict(resposta='Parte UAE1 (atividades económicas, habitação interdita): art. 63.º, n.º 3 — indústria 0,75 lugares/100 m²; comércio 2 a 6,5/100 m² e serviços 3 a 5/100 m² conforme a área. Confirmar se o regime UAE (2024) fixa dotação própria. Parte Natural II: não aplicável.',artigos=['63.º, n.º 3']),
  planos='Nenhum PP/PU no SNIT, mas o perímetro está na UOP4 (Passil) e foi publicado o PP do Passil (Aviso 26638/2026/2): confirmar se abrange o terreno.')
OV['almada']=dict(estacionamento=dict(resposta='Parte urbana é turística prevista não programada: a dotação de habitação não se aplica; regra de estacionamento para empreendimentos turísticos por confirmar no PDM. Parte rústica: não aplicável.',artigos=[]),
  extra_cond=[], regras=['99.º a 102.º (turismo previsto não programado)','104.º e seguintes (verde de proteção e enquadramento — confirmar)'],
  regras_nota='Artigos acrescentados a partir do lote almada-06 (mesma designação turística); o artigo do verde de proteção não foi confirmado.')
OV['barreiro']=dict(regras=['10.º, n.os 3, 6, 7 e 8','Anexo I, ficha n.º 12 (UOPG Quimiparque)','12.º e 13.º (espaços industriais, transitório até ao PU)'],
  regras_nota='Retirada «ficha UOPG 131» (não corresponde). 54 % do perímetro está na UOPG 12 Quimiparque (categoria IR, indústria, 0 fogos; georreferência «provável»), o que diverge da CRUS (habitação consolidada).',
  classe_nota='Divergência: CRUS dá «Habitação em área consolidada»; a planta da UOPG 12 dá indústria (IR). Confirmar na planta de ordenamento.',
  estacionamento=dict(resposta='Depende da classe a confirmar: habitação em área consolidada, art. 23.º (não 24.º, que é para áreas de reconversão); se prevalecer a UOPG 12 (indústria), art. 29.º.',artigos=['23.º','29.º']),
  extra_cond=['APL (jurisdição portuária, ficha da UOPG 12): a confirmar'],
  ctx={'divergencia_cartografica':'A CRUS dá habitação consolidada e a ficha da UOPG 12 (Quimiparque) dá indústria; confirmar a planta de ordenamento.'})
OV['lisboa']=dict(capacidade=dict(determinavel='sim',resposta='0 fogos: nenhuma parte edificável para habitação (estuário; espaço verde de recreio e produção em REN, dentro do PP6).',calculo='—'),planos='PP6 Parque Tejo (Portaria 1130-C/99, eficaz) e PU da Zona de Intervenção da Expo (eficaz; revisões posteriores a confirmar no SNIT) cobrem todo o perímetro: aplicar o PP no que regular (confirmar a norma do PDM sobre planos em vigor).',
  regras=['Regulamento do PP6 Parque Tejo (Portaria 1130-C/99)','PDM 41.º e 42.º (supletivo)'],regras_nota='Retiradas as menções genéricas «regime de (espaços de) uso especial» (não são artigos).',
  estacionamento=dict(resposta='Parte urbana é espaço verde de recreio e produção, dentro do PP6: dotação de habitação não se aplica; seguir o PP6 para outros usos.',artigos=[]),
)
OV['loures']=dict(planos='Nenhum PP/PU. UOPG E Oriental e SUOPG 15 Camarate cobrem todo o perímetro (programação estratégica): confirmar termos de referência.',
  extra_cond=['RAN (planta municipal): 3150 m², coincide com a DGT'])
OV['mafra']=dict(estacionamento=dict(resposta='Parte urbana (áreas a estruturar, núcleo urbano de nível I): mínimos de uso privado do quadro do art. 111.º, n.º 1 (quadro não transcrito no repositório); +20 % público em loteamento ou impacte relevante (n.º 2).',artigos=['111.º, n.os 1 e 2']),
  regras=['48.º, n.º 2, a) (áreas a estruturar, nível I)','37.º a 39.º (espaços naturais e paisagísticos)'],regras_nota='Mantidos 48.º e 37.º a 39.º; retirados 15.º, 46.º, 54.º e 55.º copiados de outros lotes (confirmar 15.º a 17.º se houver valores naturais).',
  capacidade_nota='Parte urbana (2958 m², nível I, até PU/PP/UE): IU 0,50 → até 1479 m² e 50 fogos/ha → 14 fogos, 4 pisos, 15,5 m, se a REN (1052 m²) não incidir nesta parte. Parte rústica: não edifica para habitação.')
OV['montijo']=dict(extra_cond=['REN (planta municipal do Montijo, SIG 266): 298 m²','Domínio público hídrico (planta municipal): 26 m²'],
  condicoes_nota='A DGT não tem REN do Montijo; a planta municipal dá 298 m² de REN e 26 m² de domínio hídrico que o esperado automático omitia.')
OV['odivelas']=dict(ctx={'augi_alvara_por_confirmar':'AUGI Bairro Casal Novo: a camada municipal refere o alvará n.º 10/05 e uma área remanescente; confirmar se o terreno está em lote do alvará.'},extra_cond=['AUGI Bairro Casal Novo, alvará n.º 10/05 citado na camada municipal da REN (exclusão C25 em vigor); lotes ou remanescente por confirmar'],
  loteamentos=dict(resposta='Parte urbana na AUGI Bairro Casal Novo; a camada municipal da REN refere o alvará n.º 10/05 e uma área remanescente (por confirmar se o terreno está em lote).',pedir='Pedir à Câmara de Odivelas o alvará n.º 10/05 com aditamentos e quadro dos lotes.'),
  regras=['18.º (espaços florestais)','25.º (espaços centrais)'],regras_nota='Artigos identificados pelo título; confirmar números e alíneas.')
OV['oeiras']=dict(regras=['27.º','30.º','31.º','35.º','40.º','41.º','57.º','65.º','66.º','71.º'],regras_nota='Retirado «PP Empresarial de Paço de Arcos» (o perímetro não está em PP) e alíneas soltas copiadas de outros lotes.')
OV['palmela']=dict(regras=['56.º','61.º','62.º','68.º','70.º','71.º','84.º, n.º 3','86.º','93.º','96.º','97.º'],regras_nota='Retirados «PP dos Bacelos, art. 11.º, n.º 6», «PDM 163.º, n.º 1, c)» e «160.º, n.º 2, c)» (específicos de lotes em PP ou alvarás antigos).')
OV['seixal']=dict(regras=['41.º a 45.º (espaços residencial e verde)','52.º e 53.º (uso especial — equipamentos)','Anexo I, UOPG 33 Pinhal das Freiras'],regras_nota='Corrigida a UOPG: o perímetro está na UOPG 33 (Pinhal das Freiras), não na 66.',
  extra_cond=['Zona de servidão de estrada do Plano Rodoviário (SARUP municipal)','Faixas de gestão de combustível (SARUP municipal)'],
  estacionamento=dict(resposta='Parte EUE 3 (infraestrutura, ≈2900 m², coincide com a A33 e o nó de Belverde): sem uso privado. Habitação só na parte residencial residual (≈140–190 m²): 1,5 lugares/fogo até 120 m², 2,5 acima, 30 % públicos.',artigos=['71.º']),
  capacidade_nota='Sem uso privado na parte EUE 3 (infraestrutura viária) nem na parte verde; a parte residencial (≈140–190 m²) é residual e está na servidão da estrada.')
OV['setubal']=dict(regras=['105.º','113.º, n.os 3 e 5','123.º','126.º','95.º (outros espaços agrícolas — confirmar)'],regras_nota='Retirados «PP Vale Florete I» e «PU Entrada Norte» (o perímetro não está nesses planos).')
OV['moita']=dict(capacidade=dict(determinavel='sim',resposta='0 fogos: nenhuma parte edificável para habitação (área não qualificada e espaços verdes, com REN e cheia em todo o terreno).',calculo='—'),estacionamento=dict(resposta='Partes urbanas são espaços verdes (recreio/lazer e proteção à rede hídrica) e área não qualificada: dotação de habitação não se aplica.',artigos=[]),
  classe_nota='A parcela de 23 m² (proteção à rede hídrica) é residual, dentro da imprecisão da planta.')
OV['amadora']=dict(regras_nota='«57.º a 74.º (unidade operativa)» mantido mas por confirmar: não há camada de unidades operativas para verificar se o perímetro está numa.')
OV['cascais']=dict(capacidade_nota='A REN (2708 m²) coincide com a parte rústica; a parte urbana (1491 m²) é área excluída da REN e segue as regras do espaço habitacional singular e turístico (área protegida e POC acrescem).')
OV['sintra']=dict(estacionamento_nota='Vigência RUES 2025 vs regulamento municipal anterior por confirmar (ver motor, grupo Sintra).')
rel=[]
for f in sorted(glob.glob(D+'*.json')):
  d=json.load(open(f)); m=d['municipio']; F=d['factos']; A=F['area_lote_m2']
  d.pop('revisao',None)
  if 'esperado_automatico_original' not in d: d['esperado_automatico_original']=copy.deepcopy(d['esperado'])
  e=copy.deepcopy(d['esperado_automatico_original']); o=OV.get(m,{}); rev=[]
  c,alt=cond_limpa(F,A,o.get('extra_cond',[])); e['condicionantes']['resposta']=c; rev+=alt
  if o.get('extra_cond'): rev.append('acrescentado: '+'; '.join(o['extra_cond']))
  if o.get('condicoes_nota'): rev.append(o['condicoes_nota'])
  if o.get('regras'): e['regras']['artigos']=o['regras']; rev.append('regras: '+o.get('regras_nota','artigos revistos'))
  elif o.get('regras_nota'): rev.append('regras: '+o['regras_nota'])
  if o.get('planos'): e['planos']['resposta']=o['planos']; rev.append('planos: '+o['planos'])
  if o.get('estacionamento'): e['estacionamento']=o['estacionamento']; rev.append('estacionamento: '+o['estacionamento']['resposta'][:120])
  if o.get('estacionamento_nota'): e['estacionamento']['nota']=o['estacionamento_nota']
  if o.get('loteamentos'): e['loteamentos']=o['loteamentos']; rev.append('loteamentos: '+o['loteamentos']['resposta'])
  if o.get('classe_nota'): e['classe']['nota']=o['classe_nota']; rev.append('classe: '+o['classe_nota'])
  if o.get('capacidade'): e['capacidade']=o['capacidade']; rev.append('capacidade: '+o['capacidade']['resposta'])
  if o.get('capacidade_nota'): e['capacidade']['partes']=o['capacidade_nota']; rev.append('capacidade: '+o['capacidade_nota'])
  # reunião pelos critérios do JSON de regras
  arts=e['regras'].get('artigos',[])
  n,mot,docs=avaliar(m,F,arts,o.get('ctx'))
  crit=sorted({x['criterio'] for x in mot if x['nivel']==n})
  NOME={'duas_classes':'duas zonas','ren_por_confirmar':'REN por confirmar','pdm_estudo':'estudo de conjunto','pdm_excecao':'exceção do PDM','uopg':'UOPG','condicionante_maioria':'REN/RAN na maior parte do solo urbano','condicionante_total_urbano':'REN em todo o solo urbano','zona_inundavel_maioria':'zona inundável','zona_inundavel':'zona inundável parcial','zona_inundavel_sem_edificavel':'zona inundável','augi_alvara_por_confirmar':'AUGI com alvará por confirmar','condicionante_por_localizar':'REN/RAN por localizar','suspensao_registada':'suspensão registada no SNIT','urbanizavel_transitorio':'urbanizável em regime transitório','reserva_solo':'reserva de solo','augi':'AUGI','divergencia_cartografica':'divergência CRUS/UOPG 12','equipamento':'categoria de equipamento','condicionante_parcial':'condicionante parcial'}
  novo=o.get('reuniao') or {'sim':'sim','recomendada':'recomendada','nao':'não'}[n]+(f' ({", ".join(NOME.get(c,c) for c in crit)})' if crit else '')
  if novo!=e.get('reuniao_camara'): rev.append(f'reunião: «{e.get("reuniao_camara")}» → «{novo}»')
  e['reuniao_camara']=novo; e['documentos_pedir']=docs
  e['validacao']='classe, condicionantes, regras, planos, loteamentos, capacidade e estacionamento revistos à mão (Claude Opus 5.5, 17/12/2026, 2 auditorias); artigos marcados «confirmar» não lidos por inteiro'
  e['reuniao_origem']='gerada pelo motor scripts/avaliar.py v2 (não é teste independente do motor; validar contra os lotes escritos à mão)'
  d['esperado']=e; d['revisao']=rev
  json.dump(d,open(f,'w'),ensure_ascii=False,indent=1)
  rel.append((d['id'],rev))
with open('/mnt/project-files/reuniao-camara/REVISAO-PERIMETROS.md','w') as w:
  w.write('# Revisão manual dos esperados dos 18 perímetros (17/12/2026)\n\nO esperado automático original ficou em `esperado_automatico_original` de cada ficheiro; as alterações estão em `revisao`.\n\n')
  for i,r in rel:
    w.write(f'## {i}\n'+''.join(f'- {x}\n' for x in r)+'\n')
print(sum(len(r) for _,r in rel))
