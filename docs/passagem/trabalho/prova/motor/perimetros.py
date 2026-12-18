"""Gera um perímetro por concelho que atravessa duas ou mais classes/categorias do CRUS (e, se houver, condicionantes).
Uso: python3 -I perimetros.py <slug> [<slug> ...]   (sem argumentos: os 18)
Saída: ./perimetros/<slug>.json {id, municipio, geometry (WGS84), factos, esperado}.
Método: CRUS da DGT por quadrículas (offset>=1000 dá 429) -> pares de polígonos vizinhos com classe/designação diferentes
-> retângulo 70x60 m centrado no limite comum -> factos reproduzíveis (terrenos/scripts/factos.py: CRUS, REN, RAN, APA, ICNF, SRUP, SNIT)
-> escolhe o candidato com mais temas distintos. A resposta esperada é montada a partir desses factos e dos artigos já
validados à mão nos lotes de ../terrenos/esperado com a mesma designação; leva «validacao: automatica» até alguém a ler."""
import json, os, sys, re, unicodedata, urllib.parse, warnings
warnings.filterwarnings('ignore')
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(here, '../terrenos/scripts'))
from factos import factos, get, area_m2
from shapely.geometry import shape, mapping, box, Point
from shapely.ops import transform, unary_union
import pyproj
to3763 = pyproj.Transformer.from_crs(4326, 3763, always_xy=True).transform
to4326 = pyproj.Transformer.from_crs(3763, 4326, always_xy=True).transform
SLUGS = ['alcochete', 'almada', 'amadora', 'barreiro', 'cascais', 'lisboa', 'loures', 'mafra', 'moita', 'montijo', 'odivelas', 'oeiras', 'palmela', 'seixal', 'sesimbra', 'setubal', 'sintra', 'vila-franca-de-xira']
norm = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')
OGC = 'https://ogcapi.dgterritorio.gov.pt/collections/crus/items'

def crus_do_concelho(slug):
    """CRUS do concelho por quadrículas à volta dos lotes de referência (±0.09°)."""
    d = json.load(open(os.path.join(here, '../terrenos/bruto', slug + '.json')))
    cs = [l['centro'] for l in d['lotes'] if l.get('centro')]
    x0, x1 = min(c[0] for c in cs) - .09, max(c[0] for c in cs) + .09
    y0, y1 = min(c[1] for c in cs) - .09, max(c[1] for c in cs) + .09
    out = {}
    x = x0
    while x < x1:
        y = y0
        while y < y1:
            q = urllib.parse.urlencode({'bbox': f'{x},{y},{x + .03},{y + .03}', 'limit': 900, 'f': 'json'})
            for f in get(OGC + '?' + q)['features']:
                if norm(slug.replace('-', ' ')) == norm(f['properties'].get('municipio', '')): out[f['properties']['fid']] = f
            y += .03
        x += .03
    return list(out.values())

def candidatos(feats, n=4):
    P = [(f['properties'], transform(to3763, shape(f['geometry']).buffer(0))) for f in feats]
    P = [(p, g) for p, g in P if g.area > 4000]
    chave = lambda p: (p['classe_2021'], p['designacao_no_plano'].split(' - ')[0].strip())
    cand = []
    for i, (p, g) in enumerate(P):
        for q, h in P[i + 1:]:
            if chave(p) == chave(q) or g.distance(h) > 0.5: continue
            com = g.boundary.intersection(h.buffer(0.5))
            if com.is_empty or com.length < 40: continue
            m = com.centroid if com.geom_type == 'LineString' else max(getattr(com, 'geoms', [com]), key=lambda z: z.length).centroid
            r = box(m.x - 35, m.y - 30, m.x + 35, m.y + 30)
            a, b = r.intersection(g).area / r.area, r.intersection(h).area / r.area
            if min(a, b) < .2: continue
            rustico = (p['classe_2021'] != q['classe_2021'])
            cand.append((rustico, com.length, r))
    cand.sort(key=lambda c: (-c[0], -c[1]))
    esc = []
    for rus, L, r in cand:
        if all(r.centroid.distance(e.centroid) > 800 for e in esc): esc.append(r)
        if len(esc) >= n: break
    return esc

def pontua(F):
    temas = set()
    for k, v in (F.get('condicionantes') or {}).items():
        if isinstance(v, list) and v: temas.add(k.split(':')[0])
    return len(F['crus']) * 2 + len(temas)

def esperado(slug, F, g):
    esp = {}
    ep = os.path.join(here, '../terrenos/esperado', slug + '.json')
    lotes = json.load(open(ep, encoding='utf8'))['lotes'] if os.path.exists(ep) else []
    partes, arts = [], []
    for c in sorted(F['crus'], key=lambda c: -c['area_m2']):
        partes.append(f"{c['area_m2']:.0f} m² {c['classe'].lower()} · {c['designacao']} (CRUS fid {c['fid']}, {c['data']})")
        for l in lotes:
            if 'classe' in l and norm(c['designacao'].split(' - ')[0])[:25] in norm(l['classe']['resposta']): arts += l['regras'].get('artigos') or []
    conds = []
    for k, v in (F.get('condicionantes') or {}).items():
        if isinstance(v, list) and v:
            conds.append(f"{k}: {sum(h.get('area_m2', 0) for h in v):.0f} m²" if any('area_m2' in h for h in v) else f'{k}: a ≤150 m')
    pl = [p for p in (F.get('planos_snit') or []) if isinstance(p, dict) and p.get('pontos_dentro_de_5', 0) >= 3] if isinstance(F.get('planos_snit'), list) else []
    est = next((l['estacionamento'] for l in lotes if 'estacionamento' in l and l['estacionamento'].get('artigos')), {'resposta': 'Não aplicável.', 'artigos': []})
    return {
        'validacao': 'automatica (factos CRUS/REN/RAN/APA/ICNF/SRUP/SNIT reproduzíveis; artigos copiados dos lotes validados à mão com a mesma designação) — falta leitura humana',
        'classe': {'resposta': ' / '.join(partes), 'fonte': 'CRUS DGT (OGC), interseção calculada em PT-TM06'},
        'regras': {'resposta': 'Regras de cada zona separadamente; não aplicar um único índice ao perímetro.', 'artigos': list(dict.fromkeys(arts))},
        'condicionantes': {'resposta': conds, 'sem_incidencia_verificada': []},
        'planos': {'resposta': ('; '.join(p['nome'] for p in pl) if pl else 'Nenhum PP/PU.'), 'fonte': 'SNIT (GetFeatureInfo em 5 pontos)'},
        'loteamentos': {'resposta': '—', 'pedir': '—'},
        'capacidade': {'determinavel': 'nao', 'resposta': 'Não somar nem aplicar um índice ao perímetro: mostrar cada parte com a sua regra.', 'calculo': '—'},
        'estacionamento': est,
        'reuniao_camara': 'recomendada (perímetro sobre limite de classe/categoria)',
    }

for slug in (sys.argv[1:] or SLUGS):
    out = os.path.join(here, 'perimetros', slug + '.json')
    if os.path.exists(out): continue
    os.makedirs('/tmp/w/crus', exist_ok=True)
    feats = crus_do_concelho(slug)
    json.dump({'features': feats}, open(f'/tmp/w/crus/{slug}.json', 'w'))
    melhor = None
    for r in candidatos(feats):
        g = transform(to4326, r)
        try: F = factos(slug, g)
        except Exception as e: print(slug, 'factos falhou', str(e)[:80]); continue
        sc = pontua(F)
        print(slug, round(g.centroid.x, 4), round(g.centroid.y, 4), 'pontos', sc, flush=True)
        if melhor is None or sc > melhor[0]: melhor = (sc, g, F)
    if not melhor: print(slug, 'SEM candidato'); continue
    sc, g, F = melhor
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump({'id': slug + '-perimetro', 'municipio': slug, 'geometry': mapping(g), 'factos': F, 'esperado': esperado(slug, F, g)}, open(out, 'w'), ensure_ascii=False, indent=1)
    print(slug, 'ok', sc, flush=True)
