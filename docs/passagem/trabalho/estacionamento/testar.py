#!/usr/bin/env python3
"""Testes de coerência da tabela: cobertura de bandas e casos da prova. python3 -I testar.py"""
import json,os,math,sys
D=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/estacionamento-aml.json'))
def lugares_fogo(slug,tip=None,area=None,tipo='coletiva',zona='D'):
    """lugares privados por fogo segundo a primeira banda aplicável (None se sem valor)."""
    for b in D['concelhos'][slug]['habitacao']:
        if b['habitacao'] not in (tipo,'todas'): continue
        ok=True
        t_ok=b['tipologias'] is None or tip is None or tip in b['tipologias']
        a_ok=True
        if (b['area_min_m2'] is not None or b['area_max_m2'] is not None) and area is not None:
            if b['area_min_m2'] is not None and area<b['area_min_m2']: a_ok=False
            if b['area_max_m2'] is not None and area>b['area_max_m2']: a_ok=False
        if b.get('combinacao_tipologia_area')=='ou':
            ok=(t_ok and tip is not None) or (a_ok and area is not None)
        else: ok=t_ok and a_ok
        if ok and ('em loteamento' in (b.get('condicao') or '') or 'loteamento urbano' in (b.get('condicao') or '')): continue
        if ok:
            v=b['privados']
            return v[zona] if isinstance(v,dict) else v
    return None
casos=[('setubal',dict(area=240,tipo='unifamiliar'),2),('setubal',dict(area=120,tipo='unifamiliar'),2),('seixal',dict(area=100),1.5),('seixal',dict(area=130),2.5),
 ('palmela',dict(),2),('vila-franca-de-xira',dict(area=100),2),('vila-franca-de-xira',dict(area=200),2.5),('vila-franca-de-xira',dict(area=350),3),
 ('odivelas',dict(tip='T2',area=90,tipo='multifamiliar'),1.5),('cascais',dict(tip='T2'),2),('cascais',dict(tip='T5'),4),('lisboa',dict(tip='T3',zona='A'),1.0),
 ('sesimbra',dict(),1.5),('moita',dict(tipo='unifamiliar',area=100),1),('loures',dict(tip='T2'),1.5),('sintra',dict(tip='T3',tipo='coletiva'),3),('amadora',dict(area=100,tip='T2'),2),('amadora',dict(area=200,tip='T3'),3),('amadora',dict(area=100,tip='T4'),3),('mafra',dict(area=120,tip='T4'),2),('lisboa',dict(tip='T2',area=160,zona='B'),1.25),('almada',dict(area=100,tip='T4'),2),('mafra',dict(tipo='unifamiliar',area=100),1),('almada',dict(area=120,tip='T2'),1),('montijo',dict(tip='T4'),2),('barreiro',dict(),1),('alcochete',dict(),1.25),('oeiras',dict(tipo='unifamiliar'),1)]
falhas=0
for s,k,e in casos:
    v=lugares_fogo(s,**k)
    if v!=e: print('FALHA',s,k,'obtido',v,'esperado',e); falhas+=1
# cada concelho tem artigo e fonte nas bandas
for s,c in D['concelhos'].items():
    for b in c['habitacao']:
        if not b.get('artigo'): print('sem artigo',s); falhas+=1
    if not c['habitacao']: print('sem habitação',s); falhas+=1
print('casos',len(casos),'falhas',falhas); sys.exit(1 if falhas else 0)
