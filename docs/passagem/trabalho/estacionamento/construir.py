#!/usr/bin/env python3
"""Constrói estacionamento-aml.json a partir de regras/municipios/*.json (Opus/Fable, 17/12),
estacionamento-remissoes.json (Portaria 75/2024 e RUES de Sintra) e da estrutura manual da habitação.
Uso: python3 -I construir.py  -> escreve estacionamento-aml.json ao lado."""
import json, glob, re, os
P='/mnt/project-files/'
OUT=os.path.dirname(os.path.abspath(__file__))+'/'
src={}
for f in glob.glob(P+'regras/municipios/*.json'):
    d=json.load(open(f)); src[d['slug']]=d
rem=json.load(open(P+'documentacao/integracao/bloco4/estacionamento-remissoes.json'))
uopg=json.load(open(P+'prova/barreiro/barreiro-uopg-validadas.json'))['unidades']

def B(tipo,crit,lug,art,tip=None,amin=None,amax=None,pub=None,nota=None,por='fogo',cond=None):
    return {"habitacao":tipo,"criterio":crit,"tipologias":tip,"area_min_m2":amin,"area_max_m2":amax,
            "privados":lug,"por":por,"publico":pub or {"modo":"nao_fixado"},"condicao":cond,"artigo":art,"nota":nota}
INC=lambda v,u,t=None:{"modo":"incluido_no_total","valor":v,"unidade":u,"texto":t}
PCT=lambda v,cond=None:{"modo":"adicional_pct_do_total","valor":v,"condicao":cond}
FOGO=lambda v,cond=None:{"modo":"adicional_por_fogo","valor":v,"condicao":cond}
LOT="só em loteamento ou operação de impacte relevante/semelhante"
PORT=lambda: [
 B("unifamiliar","ac_fogo",1,"Portaria 75/2024, quadro I",amax=119.99,pub=PCT(20),nota="a.c. < 120 m²"),
 B("unifamiliar","ac_fogo",2,"Portaria 75/2024, quadro I",amin=120,amax=300,pub=PCT(20)),
 B("unifamiliar","ac_fogo",3,"Portaria 75/2024, quadro I",amin=300.01,pub=PCT(20)),
 B("coletiva","tipologia",1,"Portaria 75/2024, quadro I",tip=["T0","T1"],pub=PCT(20)),
 B("coletiva","tipologia",1.5,"Portaria 75/2024, quadro I",tip=["T2","T3"],pub=PCT(20)),
 B("coletiva","tipologia",2,"Portaria 75/2024, quadro I",tip=["T4","T5","T6"],pub=PCT(20)),
 B("coletiva","tipologia",3,"Portaria 75/2024, quadro I",tip=["T7+"],pub=PCT(20),nota="> T6"),
 B("coletiva","area_media_fogo",1,"Portaria 75/2024, quadro I",amax=89.99,pub=PCT(20),cond="sem indicação de tipologia"),
 B("coletiva","area_media_fogo",1.5,"Portaria 75/2024, quadro I",amin=90,amax=120,pub=PCT(20),cond="sem indicação de tipologia"),
 B("coletiva","area_media_fogo",2,"Portaria 75/2024, quadro I",amin=120.01,amax=300,pub=PCT(20),cond="sem indicação de tipologia"),
 B("coletiva","area_media_fogo",3,"Portaria 75/2024, quadro I",amin=300.01,pub=PCT(20),cond="sem indicação de tipologia"),
 B("social","fogo",1,"Portaria 75/2024, quadro I",pub=PCT(10),nota="habitação pública, custos controlados ou arrendamento acessível"),
]
H={}
H['alcochete']=[B("todas","abc_total",1.25,"63.º, n.º 2, al. a)",por="100 m² ABC",pub=INC(0.33,"fração","33 % do estacionamento afeto a habitação/indústria é público nas áreas não exclusivamente residenciais (63.º, n.º 6)"),nota="Não há escalões por tipologia: 1,25 lugares por 100 m² de ABC (arredondamento não fixado). RMUE: +1 lugar por unidade habitacional acrescida.")]
H['almada']=[B("coletiva","ac_fogo",1,"126.º, n.º 1",tip=["T0","T1","T2","T3"],amax=150,cond="fogo até 150 m² de área bruta e até T3"),
 B("coletiva","ac_fogo",2,"126.º, n.º 1",amin=150.01,cond="fogo com mais de 150 m² de área bruta ou T4+"),
 B("unifamiliar","ac_fogo",1,"126.º, n.º 2",amax=199.99),B("unifamiliar","ac_fogo",2,"126.º, n.º 2",amin=200),
 B("social","fogo",1.5,"135.º, n.º 2",pub=INC(1.5,"lugares/fogo","dispensa do estacionamento no lote: 1 residentes + 0,5 visitantes, públicos"),nota="habitação social ou de custos controlados em substituição do estacionamento no lote")]
H['amadora']=[B("coletiva","ac_fogo",2,"43.º (Declaração 85/2003, DR 2.ª série n.º 52, 03-03-2003)",tip=["T0","T1","T2","T3"],amax=150,cond="fogo com área bruta até 150 m² E tipologia < T4",pub=FOGO(2,"em loteamento: 2 lugares exteriores por fogo e/ou 120 m² de construção (52.º, n.º 1)"),nota="Alternativa «por fogo e/ou 120 m²» não resolvida no texto"),
 B("coletiva","ac_fogo",3,"43.º (Declaração 85/2003)",amin=150.01,tip=["T4","T5","T6","T7+"],cond="área bruta > 150 m² OU tipologia >= T4 (basta uma)",pub=FOGO(2,"em loteamento (52.º, n.º 1)")),
 B("unifamiliar","ac_fogo",2,"43.º (Declaração 85/2003)",amax=149.99,pub=FOGO(2,"em loteamento")),B("unifamiliar","ac_fogo",3,"43.º (Declaração 85/2003)",amin=150,pub=FOGO(2,"em loteamento")),
 B("social","fogo",3.5,"52.º, n.º 2 (Declaração 85/2003)",pub=INC(3.5,"lugares/fogo","2 residentes + 1,5 visitantes, públicos, em substituição do n.º 1"))]
H['barreiro']=[B("todas","fogo",1,"23.º, n.º 1",cond="UHC (área consolidada)"),
 B("todas","fogo",1,"24.º, n.º 1",cond="UHR (reconversão); + estacionamento público na reconversão (24.º, n.º 2: 1 lugar/30 m² de atividades económicas)"),
 B("todas","fogo",None,"25.º, n.º 1; Anexo I",cond="UZH (expansão): valor da ficha da UOPG (CESTH), ver uopg_barreiro",nota="CESTH de 1 a 2 lugares/fogo conforme a UOPG; CESTPU 1 lugar/30 m² de comércio/serviços")]
H['cascais']=[B("todas","tipologia",1,"122.º, n.º 9, Quadro 1",tip=["T0","T1"],pub=FOGO(1,LOT)),B("todas","tipologia",2,"122.º, n.º 9, Quadro 1",tip=["T2"],pub=FOGO(1,LOT)),
 B("todas","tipologia",3,"122.º, n.º 9, Quadro 1",tip=["T3","T4"],pub=FOGO(1,LOT)),B("todas","tipologia",4,"122.º, n.º 9, Quadro 1",tip=["T5","T6","T7+"],pub=FOGO(1,LOT),nota=">= T5"),]
H['lisboa']=[B("coletiva","tipologia",{"A":0.7,"B":0.9,"C":1.0,"D":1.0},"75.º, n.º 3, Anexo X",tip=["T0","T1","T2"],cond="fogo < T3",pub={"modo":"adicional_zonal","texto":"Anexo XI (art. 76.º), só em loteamento ou obras de impacte relevante: A 0–0,10 | B 0,25–0,40 | C e D 0,40–0,60 lugares por 100 m² de Sp (habitação)"},nota="Zona A–D da folha 7 (carta vetorial pendente: sem zona, mostrar o intervalo)"),
 B("coletiva","tipologia",{"A":1.0,"B":1.25,"C":1.35,"D":1.5},"75.º, n.º 3, Anexo X",tip=["T3","T4","T5","T6","T7+"],cond="fogo >= T3 ou Sp > 150 m²",pub={"modo":"adicional_zonal","texto":"idem Anexo XI"}),
 B("unifamiliar","ac_fogo",1,"75.º, n.º 3, Anexo X",amax=150,pub={"modo":"adicional_zonal","texto":"idem Anexo XI"},cond="Sp <= 150 m²"),
 B("unifamiliar","ac_fogo",2,"75.º, n.º 3, Anexo X",amin=150.01,pub={"modo":"adicional_zonal","texto":"idem Anexo XI"},cond="Sp > 150 m²")]
H['mafra']=[B("unifamiliar","ac_fogo",1,"111.º, n.º 1",amax=149.99,pub=PCT(20,LOT)),B("unifamiliar","ac_fogo",2,"111.º, n.º 1",amin=150,pub=PCT(20,LOT)),
 B("coletiva","ac_fogo",1,"111.º, n.º 1",amax=149.99,pub=PCT(20,LOT)),B("coletiva","ac_fogo",2,"111.º, n.º 1",amin=150,tip=["T4","T5","T6","T7+"],pub=PCT(20,LOT),cond="Ac hab. >= 150 m² ou T4+")]
H['moita']=[B("todas","fogo",1,"55.º, n.º 3",cond="edificação fora dos núcleos antigos e fora de loteamento ou operação de impacte semelhante",pub={"modo":"nao_previsto"}),
 ]+[dict(b,condicao=(b.get('condicao') or '')+(' ' if b.get('condicao') else '')+'em loteamento/impacte semelhante: Portaria (54.º-55.º)') for b in PORT()]
H['montijo']=[B("unifamiliar","fogo",1,"RMUE (Edital 242/2018), art. 77.º, n.º 1",cond="unifamiliar e bifamiliar"),B("coletiva","tipologia",1,"RMUE art. 77.º, n.º 2",tip=["T0","T1","T2","T3"]),
 B("coletiva","tipologia",2,"RMUE art. 77.º, n.º 2",tip=["T4","T5","T6","T7+"]),
 ]+[dict(b,condicao="loteamento urbano (PDM art. 85.º, n.os 1-6): remissão para a «Portaria 1182/92», substituída pela Portaria 216-B/2008 (redação 75/2024); leitura PROVISÓRIA",estado="provisorio",leituras_alternativas={"a_hibrida":"total = base; público 40 % incluído (privado = 0,6×base) — a que exige menos lugares","b_portaria_pura":"privado = base + 20 % público","c_total_1_2":"total = 1,2×base repartido 60/40"},publico=INC(0.40,"fração do total","art. 85.º, n.º 4 (quadro lido no DR 1997, p. 560): habitação 0,60 privado / 0,40 público; MOSTRAR O INTERVALO entre leituras")) for b in PORT()[:11]]
H['odivelas']=[B("unifamiliar","area_media_fogo",1,"51.º, n.º 3 e Anexo VII",amax=99.99,pub=PCT(20)),B("unifamiliar","area_media_fogo",2,"51.º, n.º 3 e Anexo VII",amin=100,amax=250,pub=PCT(20)),B("unifamiliar","area_media_fogo",3,"51.º, n.º 3 e Anexo VII",amin=250.01,pub=PCT(20)),
 B("multifamiliar","tipologia",1,"51.º, n.º 3 e Anexo VII",tip=["T0","T1"],amax=79.99,pub=PCT(20)),B("multifamiliar","tipologia",1.5,"51.º, n.º 3 e Anexo VII",tip=["T2"],amin=80,amax=100,pub=PCT(20)),
 B("multifamiliar","tipologia",2,"51.º, n.º 3 e Anexo VII",tip=["T3","T4"],amin=100.01,amax=120,pub=PCT(20)),B("multifamiliar","tipologia",2.5,"51.º, n.º 3 e Anexo VII",tip=["T5"],amin=120.01,amax=150,pub=PCT(20)),
 B("multifamiliar","tipologia",3,"51.º, n.º 3 e Anexo VII",tip=["T6","T7+"],amin=150.01,pub=PCT(20),cond="acima de T5 ou área média > 150 m²")]
H['oeiras']=[B("unifamiliar","abc_total",1,"68.º, n.º 2, al. a)",por="100 m² ABC",pub={"modo":"adicional_por_fogo","valor":0.5,"condicao":"suplemento de 50 % do número de fogos (n.º 5)"}),
 B("coletiva","abc_total",1.2,"68.º, n.º 2, al. b)",por="80 m² ABC habitação",pub=INC(0.40,"fração do total","40 % do total apurado, preferencialmente em via pública (n.º 3)"))]
H['palmela']=[B("todas","fogo",2,"51.º, n.º 1",pub=INC(0.5,"lugares públicos/fogo","0,5 público incluído nos 2"),nota="Só em solo urbano; bicicletas: 0,4 por 50 m² Ac (habitação plurifamiliar, no lote)")]
H['seixal']=[B("todas","ac_fogo",1.5,"71.º, n.º 1 (quadro)",amax=120,pub=INC(0.30,"fração do total","30 % da oferta é de uso público, incluído")),B("todas","ac_fogo",2.5,"71.º, n.º 1 (quadro)",amin=120.01,pub=INC(0.30,"fração do total","30 % incluído"))]
H['sesimbra']=[B("todas","fogo",1.5,"103.º, n.º 4, al. b)",cond="H3 (103.º), H4 (104.º, n.º 5), H9, H6 e H3 da Quinta do Conde (96.º), H6 da vila (81.º, n.º 2)",pub=INC(0.5,"lugares públicos/fogo","0,5 público incluído nos 1,5")),
 B("todas","fogo",1.5,"81.º, n.º 1, al. d)",cond="H5 Vila de Sesimbra, novas construções",pub=INC(0.33,"fração do total","um terço público «sempre que possível»")),
 B("todas","fogo",None,"sem artigo",cond="H1, H2, H0, U41, U61, transição, serviços: o PDM não fixa dotação (aplicar o regulamento municipal e a Portaria 75/2024 em loteamentos, por confirmar)")]
H['setubal']=[b for b in [B("unifamiliar","ac_fogo",1,"143.º, n.º 1",amax=119.99,pub=PCT(20)),B("unifamiliar","ac_fogo",2,"143.º, n.º 1",amin=120,amax=300,pub=PCT(20)),B("unifamiliar","ac_fogo",3,"143.º, n.º 1",amin=300.01,pub=PCT(20)),
 B("social","fogo",1,"143.º, n.º 1",pub=PCT(10),nota="custos controlados ou arrendamento acessível")]]+[dict(b,artigo="143.º, n.º 1") for b in PORT()[3:11]]
for b in H['setubal']:
    if b['publico'].get('valor')==20 and b['habitacao']=='coletiva': b['artigo']='143.º, n.º 1'
H['sintra']=[B("unifamiliar","tipologia",1,"RUES (Aviso 15347/2025/2), Anexo III",tip=["T0","T1"],amax=75,pub={"modo":"adicional_por_100m2","valor":0.2,"unidade":"lugar/500 m² Ac","condicao":LOT+" (art. 36.º, n.º 3)"},nota="mínimo sempre 1/fogo; arredondamento à unidade mais próxima, nunca < 1 (art. 14.º, n.º 3)"),
 B("unifamiliar","tipologia",2,"RUES Anexo III",tip=["T2"],amin=76,amax=150,pub={"modo":"adicional_por_100m2","valor":0.2,"unidade":"lugar/500 m² Ac","condicao":LOT}),
 B("unifamiliar","tipologia",3,"RUES Anexo III",tip=["T3","T4"],amin=151,amax=300,pub={"modo":"adicional_por_100m2","valor":0.2,"unidade":"lugar/500 m² Ac","condicao":LOT}),
 B("unifamiliar","tipologia",4,"RUES Anexo III",tip=["T5","T6","T7+"],amin=300.01,pub={"modo":"adicional_por_100m2","valor":0.2,"unidade":"lugar/500 m² Ac","condicao":LOT}),
 B("coletiva","tipologia",1,"RUES Anexo III",tip=["T0","T1"],pub={"modo":"adicional_por_100m2","valor":0.2,"unidade":"lugar/500 m² Ac","condicao":LOT}),B("coletiva","tipologia",2,"RUES Anexo III",tip=["T2"],pub={"modo":"adicional_por_100m2","valor":0.2,"unidade":"lugar/500 m² Ac","condicao":LOT}),
 B("coletiva","tipologia",3,"RUES Anexo III",tip=["T3","T4"],pub={"modo":"adicional_por_100m2","valor":0.2,"unidade":"lugar/500 m² Ac","condicao":LOT}),B("coletiva","tipologia",4,"RUES Anexo III",tip=["T5","T6","T7+"],pub={"modo":"adicional_por_100m2","valor":0.2,"unidade":"lugar/500 m² Ac","condicao":LOT}),
 B("coletiva","sem_tipologia",1,"RUES Anexo III",por="75 m² Ac (mín. 1/fogo)",cond="sem tipologia",pub={"modo":"adicional_por_100m2","valor":0.2,"unidade":"lugar/500 m² Ac","condicao":LOT})]
H['vila-franca-de-xira']=[B("coletiva","ac_fogo",2,"106.º, n.º 3 e Anexo I, quadro 8",amax=120,pub=PCT(20,LOT)),B("coletiva","ac_fogo",2.5,"quadro 8",amin=120.01,amax=300,pub=PCT(20,LOT)),B("coletiva","ac_fogo",3,"quadro 8",amin=300.01,pub=PCT(20,LOT)),
 B("unifamiliar","ac_fogo",2,"quadro 8",amax=300,pub=PCT(20),cond="2 lugares no interior do lote"),B("unifamiliar","ac_fogo",3,"quadro 8",amin=300.01,pub=PCT(20))]
H['loures']=PORT()
# zonas: sem carta (Lisboa) ou tabela dependente da zona CRUS (Cascais não)
meta={
 'alcochete':("PDM Alcochete (RCM 141/97, republicado) art. 63.º; RMUE (Aviso 1x)","por_confirmar"),
}
def uso_cat(u):
    u=u.lower()
    for k,v in (('edifício misto','comercio'),('residências para','equipamento'),('habita','habitacao'),('moradia','habitacao'),('residên','habitacao'),('apartamentos e aldeamentos','turismo'),('turis','turismo'),('hotel','turismo'),('hoteleir','turismo'),('aloj','turismo'),('campismo','turismo'),
      ('comércio','comercio'),('hipermerc','comercio'),('centros comerciais','comercio'),('grossist','comercio'),('conjuntos comerciais','comercio'),('restaura','comercio'),
      ('serviç','servicos'),('atividades centrais','servicos'),('ginás','servicos'),
      ('indústr','industria'),('armaz','industria'),('logíst','industria'),
      ('equip','equipamento'),('ensin','equipamento'),('escol','equipamento'),('saúde','equipamento'),('hospital','equipamento'),('espet','equipamento'),('culto','equipamento'),('religios','equipamento'),('museu','equipamento'),('residências para','equipamento')):
        if k in u: return v
    return 'outro'
def parse_por(por):
    if por is None: return None
    s=str(por).lower()
    m=re.search(r'(\d+(?:[.,]\d+)?)\s*m[²2]',s)
    if m: return {"n":float(m.group(1).replace(',','.')),"base":"m2"}
    for k,b in (('fogo','fogo'),('moradia','fogo'),('lote','lote'),('cama','cama'),('quarto','quarto'),('lugares sentados','lugar_sentado'),('sala','sala'),('consult','consultório'),('unidade de alojamento','ua'),('alojamento','ua'),(' ua','ua'),('campistas','campista'),('residentes','residente'),('veículo','veiculo')):
        if k in s:
            m=re.match(r'\s*(\d+(?:[.,]\d+)?)',s)
            return {"n":float(m.group(1).replace(',','.')) if m else 1.0,"base":b}
    return {"n":None,"base":"texto","texto":str(por)[:120]}
AREA_LUGAR={ # m² brutos por lugar de ligeiro: (superfície, estrutura, fonte) só onde o regulamento fixa
 'lisboa':(20,25,"75.º, n.º 2"),'alcochete':(20,25,"63.º"),'amadora':(20,25,"42.º"),'odivelas':(22,25,"Anexo (área mínima sem rampas)"),
 'seixal':(20,30,"70.º"),'cascais':(20,30,"122.º"),'almada':(20,25,"125.º")}
out={"versao":"2026-12-18","gerado_por":"Claude Sonnet 5.5, script construir.py","nota":"Fonte: regras/municipios/*.json (extraídas dos regulamentos), estacionamento-remissoes.json (Portaria 75/2024 e RUES Sintra) e Anexo I das UOPG do Barreiro. Auditoria Opus: ver NOTA-INTEGRACAO.md.","concelhos":{}}
for slug,d in sorted(src.items()):
    if slug=='sintra' or slug=='moita':
        pass
    rows=[]
    for x in d['estacionamento']:
        lug=x.get('lugares')
        num=lug if isinstance(lug,(int,float)) or isinstance(lug,dict) else None
        r={"uso":x.get('uso'),"uso_categoria":uso_cat(x.get('uso','')),"escalao":x.get('escalao') or None,
           "lugares":num,"por":parse_por(x.get('por')),"por_texto":x.get('por'),"tipo":x.get('tipo'),
           "publico_texto":x.get('publico_adicional') or None,"pesados":x.get('pesados') or None,"arredondamento":x.get('arredondamento') or None,
           "caves":x.get('caves') or None,"excecoes":x.get('excecoes') or None,"artigo":x.get('artigo'),"fonte":x.get('fonte'),
           "estado":"numerico" if num is not None else "sem_numero"}
        rows.append(r)
    rows=[r for r in rows if r['uso_categoria']!='habitacao' and not (r['uso'] or '').startswith('habita')]
    if slug in('moita','sintra'):
        rows=[r for r in rows if r['estado']=='numerico' or True]
    entry={"nome":d['municipio'],"regulamento":{"designacao":d['diploma_base'].get('designacao'),"data":d['diploma_base'].get('data'),"url":d['diploma_base'].get('url'),
           "alteracoes_posteriores":[a.get('designacao') for a in d.get('alteracoes_posteriores',[])][:6]},
      "habitacao":H.get(slug,[]),"outros_usos":rows,
      "area_por_lugar_m2":( {"superficie":AREA_LUGAR[slug][0],"estrutura":AREA_LUGAR[slug][1],"artigo":AREA_LUGAR[slug][2],"origem":"regulamento"} if slug in AREA_LUGAR else {"superficie":None,"estrutura":None,"origem":"não fixado: usar pressuposto do simulador"}),
      "arredondamento":next((x.get('arredondamento') for x in d['estacionamento'] if x.get('arredondamento')),None),
      "caves_texto":next((x.get('caves') for x in d['estacionamento'] if x.get('caves')),None)}
    if slug=='barreiro':
        entry['uopg_barreiro']=[{"id":u['id'],"nome":u.get('nome'),"CESTH_lugares_fogo":u['parametros'].get('CESTH_lugares_fogo'),"CESTPU":u['parametros'].get('CESTPU'),"fogos_max":u['parametros'].get('fogos_max'),"artigo":"Anexo I, "+u['id']} for u in uopg if u.get('parametros',{}).get('CESTH_lugares_fogo') is not None]
    out['concelhos'][slug]=entry
# Loures (sem ficheiro em regras): Portaria 75/2024 por remissão do RMEU
lo=[r for r in rem['registos'] if r['municipio']=='loures']
out['concelhos']['loures']={"nome":"Loures","regulamento":{"designacao":"RMEU Loures (19/2012) remete para a Portaria 216-B/2008 na redação da Portaria 75/2024 (por confirmar a redação exata da remissão)","url":lo[0]['url']},
 "habitacao":H['loures'],"outros_usos":[{"uso":r['uso'],"uso_categoria":uso_cat(r['uso']),"escalao":r['escalao'],"lugares":None,"por":None,"por_texto":r['privado'],"tipo":"privado","publico_texto":r['publico'],"artigo":"Portaria 75/2024, quadro I","fonte":r['fonte'],"estado":"texto_por_estruturar"} for r in lo if not r['uso'].startswith('habita')],
 "area_por_lugar_m2":{"superficie":None,"estrutura":None,"origem":"não fixado: usar pressuposto do simulador"},"arredondamento":"a Portaria não fixa"}
# Moita: acrescenta linhas da Portaria
mo=[r for r in rem['registos'] if r['municipio']=='moita' and not r['uso'].startswith('habita')]
out['concelhos']['moita']['outros_usos']+=[{"uso":r['uso'],"uso_categoria":uso_cat(r['uso']),"escalao":r['escalao'],"lugares":None,"por":None,"por_texto":r['privado'],"tipo":"privado","publico_texto":r['publico'],"artigo":"Portaria 75/2024, quadro I (por remissão, 54.º-55.º)","fonte":r['fonte'],"estado":"texto_por_estruturar"} for r in mo]
# Sintra: RUES
si=[r for r in rem['registos'] if r['municipio']=='sintra' and not r['uso'].startswith('habita')]
out['concelhos']['sintra']['outros_usos']=[{"uso":r['uso'],"uso_categoria":uso_cat(r['uso']),"escalao":r['escalao'],"lugares":None,"por":None,"por_texto":r['privado'],"tipo":"privado + uso livre","publico_texto":r['publico'],"artigo":"RUES, art. 39.º, Anexo III","fonte":r['fonte'],"estado":"texto_por_estruturar"} for r in si]
out['concelhos']['sintra']['regulamento']={"designacao":"RUES de Sintra, Aviso 15347/2025/2 (DR 2.ª série, 20-06-2025), art. 39.º e Anexo III; o PDM remete (art. 130.º)","url":"https://diariodarepublica.pt/dr/detalhe/aviso/15347-2025-921941998","nota":"Vigência: RUES 2025 revoga o regulamento de 2016. Falta confirmar alterações posteriores."}

def R(uso,cat,esc,lug,por_n,por_b,pub,art,pes=None,ambito="geral",priv=None,livre=None,ex=None,fonte=None):
    r={"uso":uso,"uso_categoria":cat,"escalao":esc,"lugares":lug,"por":{"n":por_n,"base":por_b} if lug is not None else None,"por_texto":None,"tipo":"privado","publico_texto":pub,"pesados":pes,"arredondamento":None,"caves":None,"excecoes":ex,"artigo":art,"fonte":fonte,"estado":"numerico","ambito":ambito}
    if priv is not None: r["privado_m2_por_lugar"]=priv; r["uso_livre_m2_por_lugar"]=livre; r["lugares"]=None; r["estado"]="numerico_dois_regimes"
    return r
def port_outros(pub_com,pub_serv,pub_ind,art,fonte):
    return [R("comércio","comercio","estabelecimento < 1000 m² a.c.",1,30,"m2",pub_com,art,None,fonte=fonte),
     R("comércio","comercio","estabelecimento 1000–2500 m² a.c.",1,25,"m2",pub_com,art,None,fonte=fonte),
     R("comércio","comercio","estabelecimento > 2500 m² a.c.",1,15,"m2",pub_com,art,"+1 pesado/200 m² a.c.",fonte=fonte),
     R("serviços","servicos","estabelecimento ≤ 500 m² a.c.",3,100,"m2",pub_serv,art,fonte=fonte),
     R("serviços","servicos","estabelecimento > 500 m² a.c.",5,100,"m2",pub_serv,art,fonte=fonte),
     R("indústria, logística e armazéns","industria","qualquer",1,75,"m2",pub_ind,art,"1 pesado/500 m² a.c. (mín. 1/lote, no lote)",fonte=fonte)]
FP="Portaria 75/2024, quadro I"
out['concelhos']['loures']['outros_usos']=port_outros("+ não fixado no quadro","+30 % do total","+20 % do total",FP,FP)
mo_old=[r for r in out['concelhos']['moita']['outros_usos'] if r['estado']=='numerico' and r['artigo'] and ('55.º, n.º 4' not in r['artigo'])]
out['concelhos']['moita']['outros_usos']=mo_old+port_outros("excluído expressamente (55.º, n.º 4)","excluído expressamente (55.º, n.º 4)","excluído expressamente (55.º, n.º 4)","55.º, n.º 4 → "+FP,FP)
for r in out["concelhos"]["moita"]["outros_usos"][-6:]:
    r["ambito"]="edificacao_isolada_exclusiva"; r["excecoes"]="Em loteamento (54.º, n.º 1) aplica-se a Portaria com o acréscimo público: +30 % serviços, +20 % indústria"
sf="RUES Sintra, Anexo III (Aviso 15347/2025/2)"
sin=[("comércio retalhista","comercio",[("Ac ≤ 500 m²",250,150),("Ac 501–999 m²",100,50),("Ac 1000–2000 m²",80,40),("Ac > 2000 m²",80,30)],"+público 1 lugar/500 m² Ac só acima de 2000 m² e só em loteamento/impacte relevante; pesado 1/2000 m² Ac (sem mínimo no escalão > 2000 m²) e zona de cargas e descargas"),
 ("serviços gerais","servicos",[("Ac ≤ 1000 m²",100,150),("Ac > 1000 m²",80,100)],"+público 1/500 m² Ac acima de 1000 m² só em loteamento/impacte relevante"),
 ("restauração, bebidas e recintos de diversão","comercio",[("Ac ≤ 250 m²",125,50),("Ac > 250 m²",50,20)],None),
 ("indústria, armazéns, logística (ligeiros)","industria",[("Ac ≤ 1000 m²",150,200),("Ac 1000–5000 m²",200,250),("Ac 5000–10000 m²",150,200),("Ac > 10000 m²",100,250)],"pesados por escalão (cargas e descargas ≤1000; 1 lugar 1000-5000; 1/2000 m² 5000-10000; 1/5000 >10000); ambiguidade nos limites de escalão do Anexo")]
rows=[R(u,c,e,None,None,None,p,"RUES, art. 39.º e Anexo III",priv=a,livre=b,ambito="geral",fonte=sf,ex="valores mínimos; Ac exclui a área de estacionamento (39.º, n.º 5); privado e uso livre são colunas distintas do Anexo — somam-se? por confirmar")
      for (u,c,es,p) in sin for (e,a,b) in es]
rows=[dict(r,tipo="privado + uso livre (m² de Ac por lugar)") for r in rows]
rest=[r for r in out['concelhos']['sintra']['outros_usos'] if r['uso'] not in [x[0] for x in sin] and not r['uso'].startswith('regras transversais')]
out['concelhos']['sintra']['outros_usos']=rows+rest+[R("regras transversais","outro","—",None,None,None,None,"RUES, arts. 33.º, 39.º, 41.º, 138.º",ex="Ac exclui estacionamento (39.º n.º 5); cumprimento a 300 m em zonas consolidadas, núcleos históricos e AUGI (n.º 8); compensação em numerário")]
for r in rest: r['estado']='texto_por_estruturar'
import re as _re
RUS=_re.compile(r'rústic|rural|florest|dispersa|campismo|quinta|agr[ií]cola|U41|solo rústico',_re.I)
for c in out['concelhos'].values():
    for r in c['outros_usos']:
        r.setdefault('ambito','rustico' if RUS.search((r.get('uso') or '')+' '+(r.get('escalao') or '')) else 'geral')
    for b in c['habitacao']: b.setdefault('estado','validar_auditoria')

# Amadora: Declaração 85/2003 (DR 2.ª série n.º 52, 03-03-2003; PDF em snit-mais.dgterritorio.gov.pt/SNIT/Diplomas/DECL 85_2003.pdf) — lida na integra
def _am(uso,esc,l,n,b,art,cat):
    return R(uso,cat,esc,l,n,b,None,art+" (Declaração 85/2003)",fonte="Declaração 85/2003 (2.ª série, n.º 52, 03-03-2003)")
out['concelhos']['amadora']['outros_usos']=[
 _am("comércio retalhista","superfície útil ≤ 500 m²",3.5,100,"m2","44.º, n.º 1","comercio"),
 _am("comércio retalhista","superfície útil > 500 e < 2500 m²",4,100,"m2","44.º, n.º 2","comercio"),
 dict(_am("comércio retalhista","área coberta > 2500 m²",4,100,"m2","44.º, n.º 3","comercio"),excecoes="mais estudo de tráfego obrigatório"),
 dict(_am("hipermercados","área bruta > 250 e ≤ 4000 m²",6,100,"m2","45.º, n.º 1","comercio"),pesados="2 pesados/500 m² ABC de armazenamento ou exposição",excecoes="por 100 m² de área de vendas; > 4000 m²: estudo específico, nunca inferior"),
 _am("serviços","superfície ≤ 500 m²",3,100,"m2","46.º, n.º 1","servicos"),
 _am("serviços","superfície > 500 m²",3.5,100,"m2","46.º, n.º 2","servicos"),
 _am("indústria e armazéns","lote ≤ 3000 m²",2,200,"m2","47.º, n.º 1","industria"),
 _am("indústria e armazéns","lote > 3000 m²",2,100,"m2","47.º, n.º 2","industria"),
 _am("salas de espetáculo","—",3,25,"lugar_sentado","48.º","equipamento"),
 _am("turismo (estabelecimentos hoteleiros)","—",3,5,"quarto","49.º, n.º 1","turismo"),
 dict(_am("equipamento coletivo","—",None,None,None,"50.º","equipamento"),estado="sem_numero",excecoes="caso a caso")]
for r in out['concelhos']['amadora']['outros_usos']:
    if r['lugares'] is None and r['estado']=='numerico': r['estado']='sem_numero'
# Bandas «área OU tipologia»: regra explícita para o motor (banda_e = ambas as condições; banda_ou = basta uma)
def _comb(slug,idx,mode,tip=None,amin=None,amax=None):
    b=out['concelhos'][slug]['habitacao'][idx]; b['combinacao_tipologia_area']=mode
    if tip is not None: b['tipologias']=tip
    if amin is not None: b['area_min_m2']=amin
    if amax is not None: b['area_max_m2']=amax
T4=["T4","T5","T6","T7+"]; T03=["T0","T1","T2","T3"]
_comb('almada',0,'e'); _comb('almada',1,'ou',T4,150.01)
_comb('amadora',0,'e'); _comb('amadora',1,'ou',T4,150.01)
_comb('mafra',2,'e',T03,None,149.99); _comb('mafra',3,'ou',T4,150)
_comb('lisboa',0,'e',["T0","T1","T2"],None,150); _comb('lisboa',1,'ou',["T3","T4","T5","T6","T7+"],150.01)

ps=json.load(open(OUT+'pressupostos-simulador.json')) if os.path.exists(OUT+'pressupostos-simulador.json') else None
out['pressupostos_simulador']=ps
json.dump(out,open(OUT+'estacionamento-aml.json','w'),ensure_ascii=False,indent=1)
print({k:(len(v['habitacao']),len(v['outros_usos'])) for k,v in out['concelhos'].items()})
