#!/usr/bin/env python3
"""Aplica as alterações lidas por modelo (out_B*.json) aos lotes extraídos. Uso: aplicar_alteracoes.py LOTES.json ALT_DIR SAIDA.json"""
import json, sys, glob, collections
rows = json.load(open(sys.argv[1])); alt = sys.argv[2]; outp = sys.argv[3]
ev = collections.defaultdict(list)
for f in sorted(glob.glob(alt + '/out_' + (sys.argv[4] if len(sys.argv) > 4 else 'B') + '*.json')):
    d = json.load(open(f))
    for doc in d['documentos']:
        a = doc.get('alvara') or d.get('alvara')
        if not a and doc['doc'].startswith('alvara_'): a = doc['doc'].split('_')[1]
        ev[a].append(doc)
idx = {(r['alvara'], str(r['lote'])): r for r in rows}
CAMPOS = ('area_construcao', 'implantacao', 'pisos_acima', 'cave', 'lugares_estac', 'fogos', 'uso')
tocados = collections.Counter(); novos = 0
for a, docs in ev.items():
    docs.sort(key=lambda x: (x['data'], x['doc']))
    visto = set()
    for doc in docs:
        for L in doc['lotes']:
            k = (a, str(L['lote'])); r = idx.get(k)
            if not r: novos += 1; continue
            antes = {c: r[c] for c in CAMPOS}; antes['area_lote'] = r['area_lote_alvara']
            novo = {}
            if L.get('area_lote') is not None: r['area_lote_alvara'] = float(L['area_lote']); novo['area_lote'] = L['area_lote']
            for c in CAMPOS:
                if L.get(c) is not None: r[c] = L[c]; novo[c] = L[c]
            for ex in ('area_construcao_habitacao', 'area_construcao_anexos', 'area_construcao_comercio_servicos'):
                if L.get(ex) is not None: r[ex] = L[ex]; novo[ex] = L[ex]
            if L.get('suprimido'): r['suprimido'] = True
            if L.get('duvidoso'): r['alteracao_duvidosa'] = True
            r['alterado'] = True
            r['cadeia'].append({'doc': doc['doc'], 'data': doc['data'], 'tipo': 'lido-por-modelo', 'antes': antes, **novo, 'nota': L.get('nota')})
            visto.add(k)
    for k in visto: tocados[a] += 1
    for r in rows:
        if r['alvara'] == a:
            if (a, str(r['lote'])) in visto:
                r['vigencia'] = 'alteração(ões) lida(s) e aplicada(s) (leitura por modelo; confirmar valores marcados)' + (' [duvidosa]' if r.get('alteracao_duvidosa') else '')
                r['alteracao_por_confirmar'] = bool(r.get('alteracao_duvidosa'))
                if r.get('area_construcao') is None and r.get('area_construcao_habitacao') is not None: r['nota_construcao'] = 'só áreas parciais (habitação/anexos) indicadas nas alterações'
            elif a not in ('237', '252'):
                r['vigencia'] = 'alvará base; todas as alterações do alvará foram lidas e nenhuma refere este lote'
                r['alteracao_por_confirmar'] = False
            else:
                r['vigencia'] = 'valores do alvará base; alterações com quadro anexo não lido: confirmar versão em vigor'
    # reavaliar estado com a área final
    for r in rows:
        if r['alvara'] == a and r['area_lote_mapa'] and r['area_lote_alvara']:
            ok = abs(r['area_lote_alvara'] - r['area_lote_mapa']) <= 0.05 * r['area_lote_mapa']
            r['estado'] = ('conferido' if r['area_construcao'] is not None or r['fogos'] is not None else 'conferido (área; sem construção)') if ok else 'OCR duvidoso'
            r['estado_final'] = {'conferido': 'conferido', 'conferido (área; sem construção)': 'conferido (só área do lote)', 'OCR duvidoso': 'OCR duvidoso'}[r['estado']]
            r['parametros_completos'] = r['area_construcao'] is not None and r['fogos'] is not None
json.dump(rows, open(outp, 'w'), ensure_ascii=False)
print('lotes alterados por alvará:', dict(tocados), '| entradas sem lote no mapa/extraído:', novos)
print(collections.Counter(r['estado_final'] for r in rows))
print(collections.Counter(r['vigencia'][:40] for r in rows if r['id_lote']))
