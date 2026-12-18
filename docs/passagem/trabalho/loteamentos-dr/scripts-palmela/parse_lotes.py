#!/usr/bin/env python3
"""Lê o OCR dos alvarás de Palmela e extrai parâmetros por lote (alvará base + alterações/aditamentos).
Uso: parse_lotes.py OCR_DIR SAIDA.json"""
import re, sys, os, json, glob
NUM = r'(\d{1,3}(?:[.\s]\d{3})+(?:,\d+)?|\d+(?:,\d+)?)'
def num(s):
    s = s.strip().replace(' ', '')
    if re.fullmatch(r'\d{1,3}(\.\d{3})+(,\d+)?', s): s = s.replace('.', '')
    s = s.replace(',', '.')
    try: return float(s)
    except: return None
M2 = r'm\s?[2²?ºêmaoe]?\b'
HDR = re.compile(r'(?<![a-zà-ú])[Ll]?ote\s*(?:n\s*[º°o\.,]*\s*)?([A-Za-z]\s?-\s?\d{1,3}|\d{1,4})(?:\s?-?\s?([A-Za-z])\b)?\s*[,;:\-–]?\s*(?:sit[oa]s?\s[^;]{0,140}?,\s*)?(?:com\s+)?(?:a\s+)?(?:[áa]rea\s+(?:de|te|da|do)\s+)', re.S)
def norm(t):
    t = t.replace('\f', '\n')
    t = re.sub(r'[|“”"‘’~_]+', ' ', t)
    t = re.sub(r'-{2,}|—+|–+|·+|\.{3,}|={2,}', ' ', t)
    return re.sub(r'\s+', ' ', t)
def chunk_fields(c):
    f = {}
    m = re.match(r'\s*' + NUM, c)
    # a área de X m2 (já consumida pelo cabeçalho)
    if m: f['area_lote'] = num(m.group(1))
    m = re.search(r'(?:[áa]rea\s+(?:total\s+|bruta\s+)*de\s+constru[çc][ãa]o(?:\s+para\s+habita[çc][ãa]o)?|superf[íi]cie\s+total\s+de\s+pavimentos|\bSTP(?:\s+n[ãa]o\s+superior\s+a)?|[áa]rea\s+de\s+pavimentos)\s*(?:m[áa]xima\s*)?(?:total\s*)?(?:de\s*|igual a\s*|:\s*)?' + NUM, c, re.I)
    if m: f['area_construcao'] = num(m.group(1))
    if 'area_construcao' not in f:
        m = re.search(r'e\s+de\s+constru[çc][ãa]o\s*(?:de\s*)?' + NUM, c, re.I)
        if m: f['area_construcao'] = num(m.group(1))
    m = re.search(r'(?:[áa]rea\s+de\s+ocupa[çc][ãa]o|implanta[çc][ãa]o)\s*(?:de\s*|:\s*)?' + NUM, c, re.I) if 'implantacao' not in f else None
    if m: f['implantacao'] = num(m.group(1))
    m = re.search(NUM + r'\s*(?:m\s?\S{0,2})?\s*de\s+[áa]rea\s+de\s+implanta', c, re.I)
    if m and 'implantacao' not in f: f['implantacao'] = num(m.group(1))
    m = re.search(r'[áa]rea\s+(?:total\s+)?de\s+implanta[çc][ãa]o\s*(?:de\s*|:\s*)?' + NUM, c, re.I)
    if m: f['implantacao'] = num(m.group(1))
    m = re.search(r'(\d{1,2})\s+pisos?', c, re.I) or re.search(r'(?:r[ée]s[- ]do[- ]ch[ãa]o|rch)\s*\+\s*(\d)', c, re.I)
    if m: f['pisos_acima'] = int(m.group(1)) + (1 if 'rch' in m.group(0).lower() or 'chão' in m.group(0).lower() else 0)
    elif re.search(r'rés[- ]do[- ]chão|rc\b', c, re.I): f['pisos_acima'] = 1
    if re.search(r'\bcave\b|abaixo\s+da\s+cota\s+de\s+soleira', c, re.I): f['cave'] = True
    m = re.search(r'(\d{1,3})\s+fogos?', c, re.I)
    if m: f['fogos'] = int(m.group(1))
    elif re.search(r'(?:um|1)\s+fogo\b', c, re.I): f['fogos'] = 1
    elif re.search(r'moradia|habita[çc][ãa]o\s+unifamiliar', c, re.I): f['fogos'] = 1
    m = re.search(r'(\d{1,3})\s+lugares', c, re.I)
    if m: f['lugares_estac'] = int(m.group(1))
    usos = []
    if re.search(r'habita[çc][ãa]o\s+colectiva|habita[çc][õo]es\s+colectivas|multifamiliar|bloco', c, re.I): usos.append('habitação colectiva')
    if re.search(r'unifamiliar|moradia', c, re.I): usos.append('habitação unifamiliar')
    if re.search(r'com[ée]rcio', c, re.I): usos.append('comércio')
    if re.search(r'servi[çc]os|escrit[óo]rios|terci[áa]ri', c, re.I): usos.append('serviços')
    if re.search(r'ind[úu]stri|armaz[ée]m', c, re.I): usos.append('indústria/armazém')
    if re.search(r'equipamento', c, re.I): usos.append('equipamento')
    if usos: f['uso'] = usos
    elif re.search(r'habita[çc][ãa]o\s+tur[íi]stica', c, re.I): f['uso'] = ['habitação turística']
    elif re.search(r'habita[çc][ãa]o', c, re.I): f['uso'] = ['habitação (tipo não especificado)']
    for k, lo in (('area_lote', 20), ('area_construcao', 10), ('implantacao', 10)):
        if f.get(k) is not None and f[k] < lo:
            f.setdefault('avisos', []).append(f'{k} implausível ({f[k]}) descartado'); f[k] = None
    return f
def parse_doc(text):
    t = norm(text)
    hs = list(HDR.finditer(t))
    out = {}
    for i, h in enumerate(hs):
        end = hs[i+1].start() if i+1 < len(hs) else len(t)
        c = t[h.end():min(end, h.end()+500)]
        # corta no fim do lote (ponto e vírgula + novo item)
        lote = re.sub(r'\s','',h.group(1)) + (h.group(2) or '')
        f = chunk_fields(c)
        if f.get('area_lote') is None and not f.get('avisos'): continue
        f['trecho'] = (t[h.start():h.end()] + c)[:260]
        out.setdefault(lote.upper(), f)
    return out, t
RNG = re.compile(r'[Ll]otes?\s*(?:n\S{0,3}\s*)?(\d{1,4})(?:\s*(a|e)\s*(\d{1,4}))?\s*[-–=:]\s*' + NUM + r'\s*m', re.S)
def parse_faixas(t):
    out = {}
    for m in RNG.finditer(t):
        a = num(m.group(4))
        if a is None or not 20 <= a <= 100000: continue
        lo = int(m.group(1)); hi = int(m.group(3)) if m.group(3) else lo
        ks = range(lo, hi + 1) if (m.group(2) == 'a' and 0 <= hi - lo <= 300) else ([lo] + ([hi] if m.group(3) else []))
        for k in ks: out.setdefault(str(k), {'area_lote': a, 'trecho': m.group(0)[:120], 'formato': 'faixas'})
    return out
def totals(t):
    r = {}
    m = re.search(r'[Nn][úu]mero de lotes\s*(?:a criar|a constituir|criados)?\s*=?\s*(\d{1,4})', t)
    if m: r['n_lotes'] = int(m.group(1))
    m = re.search(r'[áa]rea total dos lotes[^=\d]{0,40}=?\s*' + NUM, t, re.I)
    if m: r['area_lotes'] = num(m.group(1))
    return r
def mencionados(t):
    out = set()
    for m in re.finditer(r'[Ll]otes?\s+(?:n\S{0,3}\s*)?((?:\d{1,4}[A-Z]?(?:\s*(?:,|a|e|à)\s*)?)+)', t):
        parts = re.findall(r'\d{1,4}[A-Z]?|\ba\b|à', m.group(1))
        i = 0
        while i < len(parts):
            if i + 2 < len(parts) and parts[i+1] in ('a', 'à') and parts[i].isdigit() and parts[i+2].isdigit():
                a, b = int(parts[i]), int(parts[i+2])
                if 0 < b - a <= 400: out.update(str(x) for x in range(a, b + 1))
                i += 3
            else:
                if parts[i] not in ('a', 'à'): out.add(parts[i])
                i += 1
    return out
def order_key(name):
    m = re.search(r'_(alt|adt)(\d+)', name)
    return (int(m.group(2)), 0 if m and m.group(1) == 'alt' else 1) if m else (-1, 0)
# alterações em narrativa: "lote(s) ... n.º X ... passa(m) a ter ... (área de construção) de Y"
ALT = re.compile(r'[Ll]otes?\s+(?:designados?\s+)?(?:pel[oa]s?\s+)?n\s*[º°o\.]*\s*(\d{1,4})(?:[^.;]|(?<=º)\.|(?<=\d)\.(?=\d)){0,500}?passa(?:m)?\s+a\s+ter(?:[^.;]|(?<=º)\.|(?<=\d)\.(?=\d)){0,200}', re.S)
def parse_alt(t):
    res = {}
    for m in ALT.finditer(t):
        seg = m.group(0)
        f = {}
        a = re.search(r'[áa]rea\s+(?:total\s+)?de\s+constru[çc][ãa]o\s+de\s*' + NUM, seg[seg.find('passa'):], re.I)
        if a: f['area_construcao'] = num(a.group(1))
        tail = seg[seg.find('passa'):]
        a = re.search(r'(?<!constru[çc][ãa]o )(?<!pavimentos )\b[áa]rea\s+de\s*' + NUM + r'\s*' + M2, re.sub(r'[áa]rea\s+(?:total\s+)?de\s+constru[çc][ãa]o\s+de', 'AC', tail), re.I)
        if a: f['area_lote'] = num(a.group(1))
        a = re.search(r'(\d{1,3})\s+fogos', seg[seg.find('passa'):], re.I)
        if a: f['fogos'] = int(a.group(1))
        a = re.search(r'(\d{1,2})\s+pisos', seg[seg.find('passa'):], re.I)
        if a: f['pisos_acima'] = int(a.group(1))
        res[m.group(1)] = {**f, 'trecho': seg[:220]}
    return res
HB = re.compile(r'(?:[Ll]ote\s*n?\s*[º°o\.]*\s*|olote\s*)(\d{1,4}[A-Z]?)\s*(?:,\s*descrito[^;]{0,160}?\d{3,}/\d+\s*,|[:;]\s)', re.S)
def parse_alt2(t):
    res = {}
    hs = list(HB.finditer(t))
    for i, h in enumerate(hs):
        seg = t[h.end(): min(hs[i+1].start() if i+1 < len(hs) else len(t), h.end() + 900)]
        f = {}
        m = re.search(r'de\s+pisos[^,;]{0,60}?de\s+(\d)\s+para\s+(\d)', seg)
        if m: f['pisos_acima'] = int(m.group(2))
        m = re.search(r'de\s+fogos\s+de\s+(\d+)\s+para\s+(\d+)', seg) or re.search(r'[Nn][úu]mero\s+de\s+fogos\s*[,:=]?\s*(\d{1,3})\b', seg)
        if m: f['fogos'] = int(m.group(m.lastindex))
        m = re.search(r'[áa]rea\s+do\s+lote\s+de\s*' + NUM + r'[^,;]{0,8}?\s+para\s*' + NUM, seg) or re.search(r'[Áá]rea\s*do\s*lote\s+passa\s+para\s*' + NUM, seg)
        if m: f['area_lote'] = num(m.group(m.lastindex))
        m = re.search(r'implanta[çc][ãa]o\s+de\s*' + NUM + r'[^,;]{0,8}?\s+para\s*' + NUM, seg) or re.search(r'implanta[çc][ãa]o\s*do\s*lote\s*' + NUM, seg)
        if m: f['implantacao'] = num(m.group(m.lastindex))
        m = re.search(r'constru[çc][ãa]o\s+de\s*' + NUM + r'[^,;]{0,8}?\s+para\s*' + NUM, seg) or re.search(r'(?:superf[íi]cie\s*total\s*de\s*pavimentos|[áa]rea\s*bruta\s*de\s*constru[çc][ãa]o\s*total(?:\s*\(abct\))?)\s*' + NUM, seg, re.I)
        if m: f['area_construcao'] = num(m.group(m.lastindex))
        m = re.search(r'lugares\s+de\s+estacionamento\s+em\s+cave\s*[,:=]?\s*(\d{1,3})\b', seg)
        if m: f['lugares_estac'] = int(m.group(1))
        if f and (len(f) >= 2 or 'para' in seg[:200]):
            res[h.group(1)] = {**f, 'trecho': (h.group(0) + seg)[:240]}
    return res
def main(ocr, outp):
    res = {}
    for d in sorted(glob.glob(ocr + '/*')):
        alv = os.path.basename(d)
        docs = sorted(glob.glob(d + '/alvara_*.txt'), key=lambda p: order_key(os.path.basename(p)))
        if not docs: continue
        A = {'alvara': alv, 'lotes': {}, 'documentos': [], 'totais_base': {}}
        for p in docs:
            nm = os.path.basename(p)[:-4]
            txt = open(p, errors='replace').read()
            lots, t = parse_doc(txt)
            if nm == f'alvara_{alv}' and len(lots) < 3: lots = parse_faixas(t) or lots
            doc = {'doc': nm, 'chars': len(t), 'lotes_com_quadro': len(lots)}
            if nm == f'alvara_{alv}':
                A['totais_base'] = totals(t)
                for k, v in lots.items(): A['lotes'][k] = {**v, 'cadeia': [{'doc': nm, 'tipo': 'base', **{kk: vv for kk, vv in v.items() if kk != 'trecho'}}]}
            else:
                for k, v in lots.items():  # alteração que repete o quadro do lote
                    L = A['lotes'].setdefault(k, {'cadeia': []})
                    prev = {kk: vv for kk, vv in L.items() if kk not in ('trecho', 'cadeia')}
                    L.update({kk: vv for kk, vv in v.items()})
                    L['cadeia'].append({'doc': nm, 'tipo': 'quadro-repetido', 'antes': prev, **{kk: vv for kk, vv in v.items() if kk != 'trecho'}})
                    L['alterado'] = True
                altp = parse_alt(t); altp.update(parse_alt2(t))
                for k, v in altp.items():
                    L = A['lotes'].setdefault(k, {'cadeia': []})
                    prev = {kk: vv for kk, vv in L.items() if kk not in ('trecho', 'cadeia')}
                    upd = {kk: vv for kk, vv in v.items() if kk != 'trecho'}
                    L.update(upd)
                    L['cadeia'].append({'doc': nm, 'tipo': 'passa-a-ter', 'antes': prev, **upd, 'trecho': v['trecho']})
                    L['alterado'] = True
                for k in mencionados(t):
                    if k in A['lotes'] and not any(c['doc'] == nm for c in A['lotes'][k]['cadeia']):
                        A['lotes'][k]['cadeia'].append({'doc': nm, 'tipo': 'mencionado-sem-valores', 'nota': 'lote citado na alteração; valores por confirmar no original'})
                        A['lotes'][k]['alteracao_por_confirmar'] = True
            A['documentos'].append(doc)
        res[alv] = A
    json.dump(res, open(outp, 'w'), ensure_ascii=False, indent=1)
    n = sum(len(a['lotes']) for a in res.values())
    print(len(res), 'alvarás;', n, 'lotes')
if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
