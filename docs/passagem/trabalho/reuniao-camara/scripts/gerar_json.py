import json,re,collections,subprocess,sys
sys.path.insert(0,'/mnt/project-files/reuniao-camara/scripts')
from avaliar import FALSOS,VALIDADOS_SIM
sys.path.insert(0,'/mnt/project-files/reuniao-camara/scripts')
ART=json.load(open('/mnt/project-files/reuniao-camara/scripts/artigos.json'))
POR=json.load(open('/mnt/project-files/reuniao-camara/scripts/porregra.json'))
MAP_SRC={}
exec(open('/mnt/project-files/reuniao-camara/scripts/scan.py').read().split('CAT={')[0])
NIV={'excecao':'recomendada_se_rustico','envolvente':'informativo','estudo':'recomendada','plano_obrigatorio':'sim','plano_supletivo':'informativo','parecer':'documento'}
arts={}
for m,A in ART.items():
  arts[m]={'diplomas':['https://diariodarepublica.pt/dr/detalhe/'+i for i in MAP[m]],'artigos':{}}
  for a,v in sorted(A.items(),key=lambda x:(int(re.match(r'\d+',x[0]).group()),x[0])):
    if (m,a) in FALSOS: continue
    mot=[{'tipo':x['tipo'],'efeito':('sim' if (m,a) in VALIDADOS_SIM else 'recomendada (marca automática por confirmar)') if x['tipo']=='plano_obrigatorio' else NIV[x['tipo']],'ref':x['ref'],'excerto':x['excerto'][:200]} for x in v['motivos']]
    arts[m]['artigos'][a]={'diploma':v['diploma'],'titulo':v['titulo'],'motivos':mot}
regras={}
for k,v in POR.items():
  mot=[x for x in v['motivos'] if x['tipo'] in ('excecao','estudo','plano_obrigatorio','envolvente')]
  if not mot: continue
  m0=k.split('/')[0]
  mot=[x for x in mot if (m0,re.match(r'\d+',x['artigo']).group() if re.match(r'\d+',x['artigo'] or '') else '') not in FALSOS]
  if not mot: continue
  def ef(x):
    a0=re.match(r'\d+',x['artigo'] or ''); a0=a0.group() if a0 else ''
    if x['tipo']=='plano_obrigatorio': return 'sim' if (m0,a0) in VALIDADOS_SIM else 'recomendada'
    return {'estudo':'recomendada','excecao':'recomendada_se_rustico','envolvente':'informativo'}[x['tipo']]
  niv='sim' if any(ef(x)=='sim' for x in mot) else 'recomendada' if any(ef(x)=='recomendada' for x in mot) else 'depende (exceção só em solo rústico; envolvente informativa)'
  regras[k]={'artigo':v['artigo'],'nivel':niv,'motivos':[{'tipo':x['tipo'],'efeito':ef(x),'artigo':x['artigo'],'excerto':x['excerto'][:200]} for x in mot]}
D={
 'version':'2026-12-17-reuniao-camara',
 'purpose':'Critérios objetivos para a resposta «É preciso reunião na câmara?» (sim / recomendada / não) e «que documentos pedir e a quem», calculados com os factos que a app já obtém. Instrumento de pré-viabilidade: não substitui o pedido de informação prévia nem o parecer das entidades.',
 'status':'proposta por auditar; marcas de artigo automáticas (regex) por rever, exceto as listadas em validatedArticles',
 'author':'Claude Opus 5.5 (thread «Definir quando é preciso reunião na câmara»), 17/12/2026',
 'notes':['Plano eficaz no terreno = pontos_dentro_de_5 > 0, sem erro e última dinâmica sem revogação/suspensão/caducidade.','UOPG lida de subzonas, de uopg (Barreiro) e das camadas municipais *:uopg/*:suopg.','Equipamento: excluir quando a subzona municipal for infraestrutura (ex.: Seixal EUE 3), não pelo nome da categoria da CRUS.','Artigos validados com condição: alcochete 41.º só UE2, 42.º só UE3, 47.º só UI1/UI2; VFX 111.º só dentro de UOPG; mafra 48.º informativo (preferencialmente PU/PP/UE).'],
 'principle':'Reunião «sim» quando a ficha não consegue responder ao que se pode construir por uma dúvida que só a câmara esclarece (plano ou unidade de execução obrigatórios, medidas preventivas, divergência ou limite de classe com regras diferentes, condicionante restritiva na maior parte do solo urbano, AUGI, dois concelhos, alvará sem parâmetros, categoria de equipamento). «Recomendada» quando há resposta mas depende de apreciação da câmara (exceções do PDM em solo rústico, estudo de conjunto, UOPG, REN por confirmar, terreno em duas classes). «Não» quando as regras dão resposta fixa, mesmo que seja 0. Pareceres de entidades (IP, ICNF, APA, ANAC, linhas, militar) não obrigam a reunião: entram em «documentos a pedir».',
 'legalBasis':[
  {'id':'rjue-pip','texto':'Pedido de informação prévia (PIP): via formal para obter da câmara a viabilidade antes do projeto; aplica-se a todas as operações urbanísticas; natureza informativa reforçada.','fonte':'RJUE (DL 555/99), arts. 14.º a 17.º, na redação do DL 108/2026','verificacao':'secundária (Ordem dos Arquitectos, maio 2026). Data de entrada em vigor por confirmar no DR: fontes secundárias dão 03/08/2026 ou 01/10/2026 (adiamento pelo DL 155-B/2026). Não mostrar data na ficha até confirmar.','url':'https://ordemdosarquitectos.org/backend/uploads/Alteracoes_RJUE_Sumario_Executivo_20260529_9b631a0621.pdf'},
  {'id':'rjue-consultas','texto':'Consultas externas ligadas ao uso devem, em regra, ser obtidas previamente pelo interessado; as ligadas à localização são pedidas pela câmara com o processo instruído.','fonte':'RJUE, art. 13.º e seguintes, redação do DL 108/2026','verificacao':'secundária (mesmo resumo)'},
  {'id':'rjue-comunicacao-previa','texto':'A comunicação prévia aplica-se, entre outros casos, a operações em área de PP, loteamento ou unidade de execução com os parâmetros que o DL 108/2026 define, e em zona urbana consolidada; fora desses casos há licenciamento, onde a câmara aprecia. Uso interno: não mostrar na ficha sem confirmar a lista atual do art. 4.º.','fonte':'RJUE, art. 4.º (redações do DL 10/2024 e DL 108/2026)','verificacao':'secundária; confirmar no texto consolidado'},
  {'id':'rjigt-medidas-preventivas','texto':'Medidas preventivas e suspensão de planos limitam ou sujeitam a parecer as operações na área.','fonte':'RJIGT (DL 80/2015), art. 126.º (suspensão) e arts. 134.º e seguintes (medidas preventivas)','verificacao':'números de artigo de memória; confirmar no DR'},
  {'id':'rjigt-execucao','texto':'Unidades de execução e programação: a execução sistemática do plano faz-se por unidades de execução delimitadas pela câmara.','fonte':'RJIGT, artigos sobre programação e unidades de execução (146.º a 148.º, a confirmar no DR)','verificacao':'confirmar no DR'},
  {'id':'augi','texto':'Em AUGI, a edificação depende do processo de reconversão (alvará ou plano de reconversão).','fonte':'Lei 91/95'},
  {'id':'rjren','texto':'REN: só usos compatíveis do anexo II; alguns isentos, outros sujeitos a comunicação prévia à CCDR (confirmar na redação atual).','fonte':'DL 166/2008 (redação do DL 124/2019 e DL 11/2023), art. 20.º e anexo II','verificacao':'confirmar regime de cada uso na redação atual'},
  {'id':'rjran','texto':'RAN: utilizações não agrícolas só com parecer prévio da entidade regional da RAN.','fonte':'DL 73/2009, arts. 22.º e 23.º'},
  {'id':'sgifr','texto':'Nas áreas prioritárias de prevenção e segurança (perigosidade alta e muito alta) em solo rústico, exceto aglomerados rurais: nova edificação em regra proibida, com exceções.','fonte':'DL 82/2021, art. 60.º','verificacao':'fonte secundária; confirmar redação atual e entidade que se pronuncia nas exceções'}],
 'levels':{'sim':{'rotulo':'Sim','texto':'Marque atendimento técnico na câmara antes de comprar ou projetar e, se avançar, peça informação prévia (PIP).'},
   'recomendada':{'rotulo':'Recomendada','texto':'A resposta depende de apreciação da câmara: confirme num atendimento técnico ou com um PIP.'},
   'nao':{'rotulo':'Não é preciso','texto':'As regras aplicáveis dão uma resposta fixa. Basta pedir a planta de localização e os documentos indicados.'}},
 'subtractions':'Antes de qualquer soma de REN: retirar elementos com tipologia «Áreas de exclusão» (camada DGT). Classes «Espaços não classificados» (estuário, planos de água) não contam como urbano nem rústico.',
 'combination':'nível final = o mais alto dos critérios disparados; mostrar no máximo 3 motivos (sim antes de recomendada) e uma lista de documentos sem repetir entidade+documento. Falha de fonte não sobe o nível: mantém «por confirmar» da própria fonte.',
 'criteria':[
  {'id':'dois_municipios','nivel':'sim','quando':'partes do terreno em municípios diferentes','motivo':'O terreno fica em dois concelhos.','documentos':[['Planta de localização de cada concelho','Câmaras Municipais']]},
  {'id':'medidas_preventivas','nivel':'sim','quando':'interseção com área de medidas preventivas, normas provisórias ou suspensão de plano em vigor à data (app: lista de medidas preventivas/suspensões com prazo)','motivo':'Há medidas preventivas ou suspensão de plano na área.','base':'rjigt-medidas-preventivas','documentos':[['Aviso das medidas e informação sobre a pretensão','Câmara Municipal']],'exemplos':['Loures, Aviso 26073/2026/2 (até ~16/10/2027)','Almada 2024: prorrogação não confirmada — não presumir']},
  {'id':'plano_obrigatorio','nivel':'sim','quando':'um artigo aplicável tem motivo plano_obrigatorio lido à mão (validatedArticles) e não há PP/PU/UE eficaz; marcas automáticas não lidas dão só «recomendada»','motivo':'O PDM exige plano de pormenor, unidade de execução ou contrato antes de edificar.','base':'rjigt-execucao','documentos':[['Informação sobre plano ou unidade de execução em curso','Câmara Municipal']]},
  {'id':'divergencia_cartografica','nivel':'sim','quando':'CRUS e planta municipal/ficha de UOPG dão classes ou categorias diferentes no terreno','motivo':'As plantas oficiais não coincidem neste terreno.','documentos':[['Planta de ordenamento à escala do terreno (certidão)','Câmara Municipal']]},
  {'id':'subcategoria_desconhecida','nivel':'sim','quando':'a regra depende de subespaço, nível de aglomerado ou zona que a app não tem (ex.: Sesimbra H1–H6, Montijo P/C/R, Mafra nível de núcleo sem camada)','motivo':'Falta saber a subcategoria que fixa os parâmetros.','documentos':[['Extrato da planta de ordenamento com subcategoria','Câmara Municipal']]},
  {'id':'condicionante_maioria','nivel':'sim','quando':'REN ou RAN (sem as «Áreas de exclusão» da camada DGT) cobre ≥ 50 % do solo urbano edificável do terreno; o solo rústico, as classes não urbanas (estuário, planos de água) e os espaços verdes urbanos ficam de fora; sem geometria por parte, conta só o excedente que não cabe nessas partes; exige solo urbano edificável ≥ max(20 m², 2 %)','motivo':'A condicionante cobre a maior parte do solo urbano.','base':'rjren','documentos':[['Delimitação à escala do terreno','Câmara Municipal / CCDR LVT ou entidade regional da RAN']]},
  {'id':'condicionante_total_urbano','nivel':'sim','quando':'REN ou RAN ≥ 95 % do solo urbano edificável do terreno','motivo':'REN/RAN em todo o terreno urbano: confirmar exclusão ou uso admitido.','base':'rjren'},
  {'id':'zona_inundavel_maioria','nivel':'sim','quando':'máximo das cheias 20/100 anos ≥ 50 % do solo urbano edificável (mesma regra da REN)','motivo':'Zona inundável em mais de metade do solo urbano.','documentos':[['Parecer/TURH','APA: ARH do Tejo e Oeste ou ARH do Alentejo (bacia do Sado: Setúbal, parte de Palmela e Sesimbra) conforme a bacia']]},
  {'id':'augi','nivel':'sim','quando':'interseção ≥ 2 % com AUGI sem título de reconversão conhecido','motivo':'Área urbana de génese ilegal sem título.','base':'augi','documentos':[['Título de reconversão e quadro do lote','Câmara Municipal e comissão de administração']]},
  {'id':'augi_com_titulo','nivel':'nao','quando':'AUGI com alvará/título de reconversão identificado (ex.: Odivelas, Casal Novo, alvará 10/05)','motivo':'Os parâmetros vêm do alvará de reconversão.','documentos':[['Alvará de reconversão e quadro do lote','Câmara Municipal']]},
  {'id':'alvara_sem_parametros','nivel':'sim','quando':'terreno dentro de alvará identificado sem quadro de parâmetros, ou lote não identificado no alvará','motivo':'O alvará não dá os parâmetros do lote.','documentos':[['Alvará, aditamentos e planta de síntese','Câmara Municipal (arquivo de obras)']]},
  {'id':'equipamento','nivel':'sim','quando':'terreno só urbano com ≥ 50 % em categoria de equipamento/uso especial, exceto infraestruturas (viárias, redes), que dão resposta fixa «sem uso privado»','motivo':'Categoria de equipamento: uso privado depende da câmara.','documentos':[['Informação sobre o programa previsto','Câmara Municipal']]},
  {'id':'duas_classes','nivel':'recomendada','quando':'partes agrupadas por classe+designação; a soma das menores ≥ 5 % do terreno, ≥ 20 m² e maior do que tolerância × √área (tolerância = 0,2 mm × escala da planta)','motivo':'O terreno tem duas zonas com regras diferentes.','documentos':[['Planta de ordenamento à escala do terreno','Câmara Municipal']]},
  {'id':'limite_classe','nivel':'nao','quando':'parte menor < 5 % ou < 20 m² (dentro da tolerância 0,2 mm × escala da planta)','motivo':'Pequena sobreposição dentro da imprecisão da planta: mostrar só como aviso.'},
  {'id':'ponto_no_limite','nivel':'nao','quando':'consulta de ponto a menos da tolerância de um limite de classe','motivo':'Pedir ao utilizador que desenhe o terreno (não é motivo de reunião).'},
  {'id':'uopg','nivel':'recomendada','quando':'terreno ≥ 5 % dentro de UOPG/SUOPG/UNOP sem PP/PU eficaz (exceto UOP indicativas de Alcochete, art. 70.º); sobe a «sim» se o artigo da UOPG tiver plano_obrigatorio','motivo':'Dentro de unidade operativa: confirmar termos de referência e programação.','documentos':[['Ficha ou termos de referência da UOPG e estado do plano','Câmara Municipal']]},
  {'id':'pdm_excecao','nivel':'recomendada','quando':'artigo aplicável com motivo excecao e terreno em solo rústico (em solo urbano fica informativo)','motivo':'O uso pretendido depende de uma exceção que a câmara aprecia.'},
  {'id':'pdm_estudo','nivel':'recomendada','quando':'artigo aplicável exige estudo de conjunto/enquadramento/projeto de conjunto','motivo':'O PDM pede um estudo de conjunto aprovado pela câmara.'},
  {'id':'capacidade_pela_envolvente','nivel':'recomendada','quando':'a única regra de altura/índice é a envolvente (regra com campo envolvente) e o utilizador não indicou os pisos do confinante','motivo':'A altura depende da leitura da envolvente.'},
  {'id':'ren_por_confirmar','nivel':'recomendada','quando':'concelho sem REN vetorial na DGT (Alcochete, Amadora, Barreiro, Montijo, Sesimbra) e terreno com solo rústico, sem camada municipal de REN','motivo':'A REN não está na base nacional.','documentos':[['Extrato da planta de condicionantes (REN)','Câmara Municipal / CCDR LVT']]},
  {'id':'condicionante_parcial','nivel':'recomendada','quando':'REN/RAN entre 2 % e 50 % do solo urbano edificável','motivo':'Condicionante em parte do terreno: implantar fora dela.'},
  {'id':'zona_inundavel','nivel':'recomendada','quando':'cheia 20/100 anos ≥ 2 %','motivo':'Zona inundável numa parte do terreno.','documentos':[['Parecer/TURH','APA – ARH do Tejo e Oeste']]},
  {'id':'estacionamento_excecao','nivel':'recomendada','quando':'a dotação exigida não cabe no terreno ou depende de dispensa/compensação da câmara','motivo':'A dispensa de estacionamento depende da câmara.'},
  {'id':'condicionante_rustico','nivel':'nao','quando':'REN/RAN só fora do solo urbano edificável','motivo':'Não edificável salvo usos do regime; decide a entidade, não a câmara.'},
  {'id':'condicionante_por_localizar','nivel':'recomendada','quando':'sem geometria por parte, a REN/RAN ou a cheia pode tocar o solo urbano edificável (limite superior ≥ 2 %) mas o mínimo garantido fica abaixo do limiar; com geometria, decidir pela interseção real','motivo':'Confirmar onde fica a condicionante.'},
  {'id':'zona_inundavel_sem_edificavel','nivel':'nao','quando':'cheia sem solo urbano edificável no terreno','motivo':'Documento para a APA só se houver uso admitido.'},
  {'id':'reserva_solo','nivel':'sim (Odivelas, art. 39.º, n.º 4, lido); recomendada noutros concelhos','quando':'camada municipal de reservas de solo ≥ 2 % do terreno','motivo':'Operações precedidas de unidade de execução.'},
  {'id':'augi_alvara_por_confirmar','nivel':'recomendada','quando':'AUGI com alvará referido mas sem prova de que o terreno está em lote (ex.: Odivelas, Casal Novo, 10/05 com remanescente)','motivo':'Confirmar se o terreno está em lote do alvará.'},
  {'id':'suspensao_registada','nivel':'recomendada','quando':'plano que abrange o terreno tem como última dinâmica no SNIT uma suspensão ou medidas preventivas (sem prazo verificado)','motivo':'Confirmar se a suspensão ainda vigora; sobe a «sim» (medidas_preventivas) se o prazo estiver confirmado.'},
  {'id':'urbanizavel_transitorio','nivel':'recomendada','quando':'CRUS «solo urbano (urbanizável – transitório)» ≥ 5 % do terreno','motivo':'Efeito do regime transitório do RJIGT (art. 199.º, a confirmar) por esclarecer com a câmara.'},
  {'id':'incendio_sem_classe','nivel':'nao','quando':'solo rústico com perigosidade de incêndio sem classe na cópia nacional','motivo':'Pedir a classe na carta municipal (aviso, não reunião).'},
  {'id':'parecer_entidade','nivel':'nao','quando':'servidão rodoviária/ferroviária, linha elétrica, aeronáutica (só altura), militar, área protegida, Rede Natura, regime florestal, POC, árvore classificada, património (ZEP), perigosidade de incêndio','motivo':'Não obriga a reunião; o parecer entra nos documentos a pedir.'}],
 'documents':{
  'Câmara Municipal':['Planta de localização e extrato das plantas de ordenamento e condicionantes','Certidão de alvará, aditamentos e planta de síntese','Termos de referência da UOPG/unidade de execução','Informação prévia (PIP)'],
  'Conservatória do Registo Predial':['Certidão permanente do prédio (área, confrontações, ónus)'],
  'Serviço de Finanças (AT)':['Caderneta predial'],
  'CCDR LVT':['REN: comunicação prévia ou autorização (anexo II do RJREN)'],
  'Entidade Regional da RAN (LVT)':['Parecer prévio para uso não agrícola'],
  'APA – ARH do Tejo e Oeste':['Título de utilização dos recursos hídricos / parecer em zona inundável, margem ou POC Alcobaça-Cabo Espichel'],
  'APA – ARH do Alentejo':['Idem na bacia do Sado (Setúbal, parte de Palmela e Sesimbra) e no POC Espichel-Odeceixe'],
  'ICNF':['Parecer em área protegida, Rede Natura, regime florestal, sobreiro/azinheira, árvore de interesse público'],
  'Património Cultural, I.P.':['Parecer em zona de proteção de imóvel classificado ou em vias de classificação'],
  'Infraestruturas de Portugal (ou concessionária)':['Parecer/autorização na zona de servidão de estrada ou ferrovia'],
  'ANAC':['Parecer se a altura exceder a superfície de desobstrução'],
  'REN – Redes Energéticas Nacionais / E-REDES':['Distâncias de segurança a linhas elétricas'],
  'Ministério da Defesa Nacional':['Parecer em servidão militar'],
  'APSS / APL':['Parecer em área de jurisdição portuária']},
 'articles':arts,
 'pdmRules':regras,
 'validatedArticles':{'nota':'Lidos à mão: só estas marcas plano_obrigatorio dão «sim» (lista também em scripts/avaliar.py, VALIDADOS_SIM). Os excertos começam na frase que fez disparar a marca.','lista':['almada 61.º (centro terciário da Charneca: precedido de PP)','alcochete 41.º n.º1 (UE2) e 42.º n.º1 (UE3): só estas subzonas, não todo o UE','alcochete 47.º n.º2 (UI1/UI2)','almada 107.º, 112.º n.º1, 124.º n.º2','amadora 36.º','loures 61.º n.º3','odivelas 39.º n.º4 (reservas de solo)','vila-franca-de-xira 111.º (por UOPG)','mafra 48.º n.º1-2 (preferencialmente PU/PP/UE: supletivo, não obrigatório)']},
 'knownFalsePositives':['loures 191.º n.º4 (perequação)','moita 57.º (perequação)','odivelas 22.º n.º3 (estudo de enquadramento é elemento instrutório: informativo)','almada 124.º n.º2 marca excecao (delegação no operador)','cascais 128.º n.º3 (perequação, não condiciona o lote)','lisboa 36.º (drenagem)','vila-franca-de-xira 87.º (sucatas)','alcochete 40.º e) (10 % de comércio salvo justificação: informativo)','odivelas 5.º n.º3'],
}
json.dump(D,open('/mnt/project-files/reuniao-camara/aml-reuniao-camara-rules.json','w'),ensure_ascii=False,indent=1)
print(len(json.dumps(D)), sum(len(v['artigos']) for v in arts.values()), len(regras))
