#!/usr/bin/env python3
"""Liga os lotes extraídos aos polígonos do mapa (n_processo + n_lote) e valida.
Uso: validar.py PARSE.json REPO_DIR SAIDA_DIR"""
import json, glob, re, sys, os, collections
P, REPO, OUT = sys.argv[1:4]
d = json.load(open(P))
sig = json.load(open(f'{REPO}/data/palmela-loteamentos-sig.json'))['records']
def normproc(s):
    s = s or ''; m = re.match(r'L-0*(\d+)/(\d+)', s.strip()); return f'L-{int(m.group(1))}/{m.group(2)}' if m else s
alv2proc = collections.defaultdict(set)
for r in sig:
    if r['numalvara']: alv2proc[re.match(r'\d+', r['numalvara']).group(0)].add(normproc(r['nprocesso']))
polys = {}
for f in glob.glob(f'{REPO}/data/cartografia/palmela/gestao-urbanistica-3/calc/*.geojson'):
    for ft in json.load(open(f))['features']:
        p = ft['properties']; k = (normproc(p['n_processo']), (p['n_lote'] or '').strip().upper())
        polys[k] = p
byproc = collections.Counter(k[0] for k in polys)
rows = []; resumo = {}
for alv, A in d.items():
    procs = alv2proc.get(alv.lstrip('0') and alv, set()) or alv2proc.get(alv, set())
    alvlots = A['lotes']
    st = collections.Counter()
    soma = 0
    for lote, L in alvlots.items():
        pol = None
        for pr in procs:
            if (pr, lote) in polys: pol = (pr, polys[(pr, lote)]); break
        if L.get('area_lote') is None:
            continue
        soma += L['area_lote']
        a_map = pol[1]['st_area(shape)'] if pol else None
        completo = L.get('area_construcao') is not None or L.get('fogos') is not None
        if not pol: estado = 'sem polígono'
        elif abs(L['area_lote'] - a_map) <= 0.05 * a_map and completo: estado = 'conferido'
        elif abs(L['area_lote'] - a_map) <= 0.05 * a_map: estado = 'conferido (área; sem construção)'
        else: estado = 'OCR duvidoso'
        if L.get('alterado') and estado == 'conferido': estado = 'conferido'  # cadeia registada
        st[estado] += 1
        rows.append({'alvara': alv, 'processo': pol[0] if pol else (sorted(procs)[0] if procs else None), 'lote': lote,
                     'id_lote': pol[1]['id_lote'] if pol else None, 'objectid': pol[1]['objectid'] if pol else None,
                     'area_lote_alvara': L['area_lote'], 'area_lote_mapa': round(a_map, 1) if a_map else None,
                     'area_construcao': L.get('area_construcao'), 'implantacao': L.get('implantacao'),
                     'pisos_acima': L.get('pisos_acima'), 'cave': L.get('cave'), 'fogos': L.get('fogos'),
                     'lugares_estac': L.get('lugares_estac'), 'uso': L.get('uso'), 'estado': estado,
                     'alterado': bool(L.get('alterado')), 'alteracao_por_confirmar': bool(L.get('alteracao_por_confirmar')), 'cadeia': L['cadeia'], 'trecho': L.get('trecho')})
    nalt = sum(1 for x in A['documentos'] if x['doc'] != f'alvara_{alv}' and not re.search(r'escrt|rect|TITULO|protocolo', x['doc']))
    for r_ in rows:
        if r_['alvara'] == alv and 'vigencia' not in r_:
            r_['alvara_n_alteracoes'] = nalt
            r_['vigencia'] = ('sem alterações publicadas no geoportal' if nalt == 0 else 'alteração lida e aplicada' if r_['alterado'] and not r_['alteracao_por_confirmar'] else 'valores do alvará base; o alvará tem %d alteração(ões) por aplicar: confirmar versão em vigor' % nalt)
    nmap = sum(byproc[p] for p in procs)
    tot = A['totais_base'].get('area_lotes')
    resumo[alv] = {'processos': sorted(procs), 'lotes_extraidos': sum(st.values()), 'poligonos_no_mapa': nmap, 'estados': dict(st),
                   'soma_area_lotes': round(soma, 1), 'total_alvara_area_lotes': tot,
                   'soma_vs_total_ok': (abs(soma - tot) <= 0.05 * tot) if tot else None, 'documentos': A['documentos']}
os.makedirs(OUT, exist_ok=True)
json.dump(rows, open(f'{OUT}/palmela-lotes-parametros.json', 'w'), ensure_ascii=False)
json.dump(resumo, open(f'{OUT}/palmela-lotes-resumo-por-alvara.json', 'w'), ensure_ascii=False, indent=1)
tot = collections.Counter(r['estado'] for r in rows)
print(len(rows), 'lotes extraídos;', dict(tot), '; polígonos no mapa', len(polys))
com = sum(1 for r in rows if r['id_lote'])
print('ligados a polígono', com)
