#!/usr/bin/env python3
"""Gera data/palmela-lotes-parametros.json (compacto) a partir de palmela-lotes-parametros.json.
Uso: python3 scripts/build-palmela-lotes-parametros.py ORIGEM.json [DESTINO.json]
Só lotes ligados a um polígono do mapa (objectid e id_lote). Campo não lido = omitido (nunca 0).
Booleanos alterado/porConfirmar só aparecem quando verdadeiros. Sem 'trecho' nem 'cadeia'."""
import json, sys, os
src = sys.argv[1]
dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'palmela-lotes-parametros.json')
MAP = [('alvara','alvara'),('lote','lote'),('area','area_lote_alvara'),('abc','area_construcao'),('impl','implantacao'),
       ('pisos','pisos_acima'),('cave','cave'),('fogos','fogos'),('estac','lugares_estac'),('uso','uso'),
       ('estado','estado_final'),('vigencia','vigencia')]
ESTADO = {}  # estado_final tal como na origem
lotes = {}
for l in json.load(open(src, encoding='utf-8')):
    if l.get('objectid') is None or not l.get('id_lote'):
        continue
    o = {}
    for k, s in MAP:
        v = l.get(s)
        if v is None or v == '':
            continue
        o[k] = v
    if l.get('alterado'): o['alterado'] = True
    if l.get('alteracao_por_confirmar'): o['porConfirmar'] = True
    lotes[l['id_lote']] = o
out = {
 'fonte': 'Geoportal da Câmara Municipal de Palmela: alvarás de loteamento digitalizados (camada «Lotes com alvará»), texto lido por OCR (tesseract «por») e regras; alterações de 8 alvarás lidas por modelo.',
 'data': '2026-12-17',
 'metodo': 'Ligação ao polígono por id_lote = n_processo_n_lote. area = área do lote pelo alvará (m²); abc = área de construção; impl = implantação; estac = lugares do alvará (não substitui a regra do PDM). Campo não lido omitido (nunca 0). alterado/porConfirmar só presentes quando verdadeiros. Gerado por scripts/build-palmela-lotes-parametros.py.',
 'avisos': [
  'Auditorias (46 e 40 lotes): 1.ª, 19 de 46 com erro ou omissão antes das correções; 2.ª, 15 totalmente certos, 17 só com omissões e 8 com valor errado (12 valores), todos alterações não aplicadas. Nos lotes lidos só do alvará base nenhum dígito errado, só omissões. Auditorias curtas às alterações lidas (32 lotes): 0 valores errados.',
  '«conferido» garante a área do lote (alvará = polígono ±5 %), não a completude: cerca de 11 % dos lotes têm algum campo em falta.',
  'Valores de lotes com vigencia diferente de «sem alterações publicadas no geoportal», «alteração lida e aplicada» ou «alvará base; todas as alterações do alvará foram lidas e nenhuma refere este lote» têm de ser confirmados no alvará em vigor (inclui «valores do alvará base; ... por aplicar», «quadro anexo não lido» e valores marcados [duvidosa]).',
  'estado «OCR duvidoso»: mostrar «confirmar no alvará». O campo uso após alteração é indicativo.',
  'Lotes sem quadro no alvará (anos 60-80, parâmetros só na planta de síntese) e lotes sem polígono não constam; aplica-se o PDM (art. 160.º n.º 2 c)).'],
 'lotes': lotes}
with open(dst, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
print(len(lotes), 'lotes ->', dst)
