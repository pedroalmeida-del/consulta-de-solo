"""Motor da prova final · passo 2: compara a ficha da app (capturas) com a resposta esperada.
Uso: python3 -I comparar.py <pasta-recolha> [--esperado ../terrenos/esperado] [--perimetros ./perimetros]
Saída em <pasta-recolha>/relatorio/: resultados.csv (uma linha por caso e pergunta), por-concelho.csv,
por-pergunta.csv, RELATORIO.md. Estados: certo, errado, em_falta, fonte_indisponivel, a_rever, sem_criterio.
- errado: a ficha diz outra coisa (valor, artigo, classe) ou dá número onde o esperado é «não».
- em_falta: a ficha não traz o que era esperado e não diz que a fonte falhou.
- fonte_indisponivel: faltou, mas a ficha assinala falha/cobertura por confirmar sobre esse tema.
- a_rever: a regra automática não decide (ex.: possível falso positivo); fica para leitura humana.
Heurísticas por texto: servem para triagem; todo o «errado» e «a_rever» deve ser confirmado a olho antes de ser corrigido."""
import json, sys, os, re, csv, glob, unicodedata, collections

pasta = sys.argv[1]
opt = lambda n, d: sys.argv[sys.argv.index('--' + n) + 1] if '--' + n in sys.argv else d
here = os.path.dirname(os.path.abspath(__file__))
esp_dir = opt('esperado', os.path.join(here, '../terrenos/esperado'))
per_dir = opt('perimetros', os.path.join(here, 'perimetros'))

def em_intervalo(n, texto):
    """Artigo dentro de um intervalo escrito na ficha: «38.º–45.º», «74.º a 79.º», «59.º a 62.º»."""
    for a, b in re.findall(r'(?<![\d,])(\d{1,3})\.º(?:-[A-Z])?\s*(?:–|-|a|até)\s*(?:ao?\s*)?(\d{1,3})\.º', texto):
        if int(a) < n < int(b) and int(b) - int(a) <= 12: return True
    return False

def norm(s):
    s = unicodedata.normalize('NFD', str(s).lower())
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn')

# famílias de condicionantes: nome -> regex (sobre texto normalizado)
FAM = {
 'aeronautica': r'aeronaut|aeroporto|base aerea|aerodromo|desobstrucao',
 'REN': r'\bren\b|reserva ecologica',
 'RAN': r'\bran\b|reserva agricola',
 'cheias': r'cheia|inundav|inundacao|pgri|zona ameacada',
 'natura': r'natura|\bzec\b|\bzpe\b|\bsic\b',
 'area_protegida': r'area protegida|parque natural|reserva natural|paisagem protegida|icnf|\bpnsc\b|\bpnap\b|\bpnsac\b',
 'rodoviaria': r'rodovi|estrada|rede viaria|\bep\b|\ben ?\d|\bic ?\d|\bip ?\d|\ba ?\d{1,2}\b|\bem ?\d|\bcm ?\d',
 'ferroviaria': r'ferrovi|caminho de ferro|linha de ',
 'eletrica': r'eletric|alta tensao|\bmat\b|muito alta tensao|linha aerea',
 'gas': r'gasoduto|gas natural|\bgas\b',
 'defesa': r'militar|defesa nacional|paiol|quartel',
 'patrimonio': r'patrimonio|classificad|\bzep\b|monumento|interesse (publico|municipal|nacional)',
 'incendio': r'incendio|perigosidade|\bsgifr\b|defesa da floresta',
 'augi': r'\baugi\b',
 'uopg': r'uopg|\bunop\b|unidade operativa',
 'poc': r'\bpoc\b|orla costeira|dominio hidrico|\bdph\b|leito|margem|zona costeira',
 'florestal': r'regime florestal|sobreiro|azinheira|montado',
 'preventivas': r'medidas preventivas|suspensao',
 'ruido': r'ruido',
 'abastecimento': r'captacao|abastecimento|albufeira',
 'pedreiras': r'pedreira|recursos geologicos|massas minerais',
 'seveso': r'seveso',
 'estrutura_ecologica': r'estrutura ecologica|estrutura verde',
}
FALHA = re.compile(r'por confirmar|falh|indispon|nao (foi possivel|conseguiu|respondeu)|cobertura|sem resposta|exige autenticacao|nao determinad')

def familias(txt):
    n = norm(txt)
    return [k for k, rx in FAM.items() if re.search(rx, n)]

def linhas(txt): return [l.strip() for l in txt.split('\n') if l.strip()]

def incidencias(ficha):
    """Cabeçalhos «<tema> · <área> m² (x%)» da secção Condicionantes da ficha."""
    out = []
    for l in linhas(ficha):
        m = re.match(r'^(.{3,90}?) · [\d\.\s]+,?\d* m² \(', l)
        if m: out.append(m.group(1))
    return out

def estado_falta(fams, linhas_n):
    """Se alguma linha de falha/cobertura fala do tema, é fonte indisponível, senão em falta."""
    for l in linhas_n:
        if FALHA.search(l) and any(re.search(FAM[f], l) for f in fams): return True
    return False

def numeros(txt):
    """Valores com unidade (m², fogos, lugares) de um texto PT, sem separador de milhares."""
    t = re.sub(r'(?<=\d)[\s\u00a0](?=\d{3}\b)', '', txt)
    return {m.group(1) for m in re.finditer(r'(\d+(?:,\d+)?)\s*(?:m²|m2|fogos|lugares)', t)}

def ficha_numeros(txt):
    t = re.sub(r'(?<=\d)[\s\u00a0\.](?=\d{3}\b)', '', txt)
    return set(re.findall(r'\d+(?:,\d+)?', t))

def perto(n, fn):
    """O esperado calcula sobre a área nominal (1200 m²) e a ficha sobre a área medida (1198,92 m²): aceita 0,3 % de diferença em valores de 100 ou mais."""
    if n in fn: return True
    try: v = float(n.replace(',', '.'))
    except ValueError: return False
    if v < 100: return False
    for x in fn:
        try:
            if abs(float(x.replace(',', '.')) - v) <= v * 0.003: return True
        except ValueError: pass
    return False

def avalia(e, cap):
    F = cap.get('ficha') or ''
    A = cap.get('analise') or ''
    R = A + '\n' + F
    Rn = norm(R)
    ln = [norm(l) for l in linhas(R)]
    res = {}
    # 1. classe
    exp = e['classe']['resposta']
    exp_c = re.sub(r'\([^)]*\)', '', exp)
    exp_c = re.split(r' · (?:UOPG|PU |PP |AUGI|dentro do|parte do)|; |, segundo|, dentro', exp_c)[0]
    cls = 'urbanizavel' if 'urbanizavel' in norm(exp_c) else ('rustico' if 'rustico' in norm(exp_c) else ('urbano' if 'urbano' in norm(exp_c) else ''))
    AC = cap.get('analise_completa') or A
    ms = re.findall(r'^(?:\d+[\d,]*%\s·\s)?(Solo (?:urbano|rústico|urbanizável)[^\n]*)', A, re.M | re.I) or re.findall(r'^(?:\d+[\d,]*%\s·\s)?(Solo (?:urbano|rústico|urbanizável)[^\n]*)', AC, re.M | re.I) or re.findall(r'Solo · cartografia\t(.+)', F)
    obtido = ' || '.join(x.strip() for x in ms)
    if not obtido:
        res['classe'] = ('em_falta', 'sem classe do solo na ficha')
    else:
        on = norm(obtido)
        ok_cls = (not cls) or (cls in on) or (cls == 'urbanizavel' and 'urbano' in on)
        if 'rustico' in norm(exp_c) and 'urbano' in norm(exp_c): ok_cls = 'urbano' in on and 'rustico' in on
        toks = [t for t in re.findall(r'[a-z0-9]{5,}', norm(exp_c.split('·', 1)[-1])) if not re.fullmatch(r'\d+', t)]
        toks = [t for t in toks if t not in ('espaco', 'solo', 'urbano', 'rustico', 'categoria', 'consolidado')]
        hit = sum(1 for t in toks if t[:6] in on)
        ok_des = (not toks) or hit / len(toks) >= 0.5
        cods = [c for c in re.findall(r'\b(?:UC|UR|UAE|UE|UEQ|ER|EH|UHC|UH|H|C|P|I|N)\s?\d{1,2}\b', exp_c)]
        sem_cod = [c for c in cods if norm(c).replace(' ', '') not in norm(R).replace(' ', '')]
        est_c = 'certo' if ok_cls and ok_des else 'errado'
        if est_c == 'certo' and sem_cod: est_c = 'a_rever'
        res['classe'] = (est_c, f'esperado «{exp[:90]}» · ficha «{obtido[:90]}»' + (f' · subzona esperada {", ".join(sem_cod)} não aparece' if sem_cod else ''))
    # 2. regras (artigos)
    arts = e['regras'].get('artigos') or []
    nums = []
    for a in arts: nums += re.findall(r'(\d+)\.º(?:-([A-Z]))?', a)
    nums = [n + ('-' + s if s else '') for n, s in nums]
    if not nums:
        res['regras'] = ('sem_criterio', 'esperado sem artigo numerado')
    else:
        falt = []
        for n in dict.fromkeys(nums):
            base = n.split('-')[0]
            if '-' not in n and em_intervalo(int(base), R): continue
            if not re.search(r'(?<![\d,])' + re.escape(base) + r'\.º' + (('-' + n.split('-')[1]) if '-' in n else ''), R) and not re.search(r'art(?:igos?|s?\.)[^\n]{0,60}?(?<![\d,])' + re.escape(base) + r'\b', R):
                falt.append(n)
        res['regras'] = ('certo' if not falt else 'em_falta', 'artigos esperados ' + ', '.join(dict.fromkeys(nums)) + ('; faltam ' + ', '.join(falt) if falt else ''))
    # 3. condicionantes
    itens = e['condicionantes'].get('resposta') or []
    notas = []
    fal, rev = [], []
    for it in itens:
        fs = familias(it)
        if not fs: rev.append(it[:60]); continue
        if any(re.search(FAM[f], Rn) for f in fs): continue
        (fal.append((it[:70], fs)))
    inc = incidencias(F)
    sem = e['condicionantes'].get('sem_incidencia_verificada') or []
    fp = []
    for s in sem:
        fs = familias(s)
        for h in inc:
            if any(re.search(FAM[f], norm(h)) for f in fs): fp.append(f'{s} ↔ «{h[:50]}»')
    linhas_dup = [k for k, v in collections.Counter(l for l in linhas(F) if len(l) > 50).items() if v > 1]
    est = []
    if fal:
        indis = [x for x in fal if estado_falta(x[1], ln)]
        if len(indis) == len(fal): est = ['fonte_indisponivel']
        else: est = ['em_falta']
        notas.append('faltam: ' + '; '.join(x[0] for x in fal))
    if fp: est.append('a_rever'); notas.append('possível falso positivo: ' + '; '.join(fp))
    if rev: notas.append('sem família automática (ler): ' + '; '.join(rev))
    if linhas_dup: est.append('a_rever'); notas.append(f'{len(linhas_dup)} frases repetidas na ficha')
    prior = ['em_falta', 'fonte_indisponivel', 'a_rever']
    s = next((p for p in prior if p in est), 'certo' if (itens and not rev) or not itens else 'a_rever')
    if not itens and not fp: s = 'certo'
    res['condicionantes'] = (s, ' | '.join(notas) or 'todas as esperadas presentes')
    # 4. planos
    pr = e['planos'].get('resposta') or ''
    if re.match(r'\W*(nenhum|não há|sem )', pr, re.I):
        bad = re.search(r'(plano de (pormenor|urbaniza[cç][aã]o)|\b(PP|PU)\b)[^\n.]{0,60}(incide|abrange|no terreno)', R)
        res['planos'] = ('a_rever' if bad else 'certo', 'esperado nenhum PP/PU' + ('; ficha menciona plano: «' + bad.group(0)[:80] + '»' if bad else ''))
    else:
        toks = [t for t in re.findall(r'[A-Za-zÀ-ÿ0-9]{4,}', pr) if t[0].isupper() and norm(t) not in ('plano', 'pormenor', 'urbanizacao', 'nenhum', 'solo', 'municipal', 'camara', 'snit', 'vigor', 'dgt', 'unidade', 'execucao')]
        toks = toks[:6]
        hit = [t for t in toks if norm(t) in Rn]
        if not toks: res['planos'] = ('sem_criterio', pr[:90])
        elif len(hit) >= max(1, len(toks) // 2): res['planos'] = ('certo', 'plano esperado: ' + pr[:90])
        else: res['planos'] = ('fonte_indisponivel' if estado_falta(['uopg'], ln) or any(FALHA.search(l) and 'plano' in l for l in ln) else 'em_falta', 'plano esperado «' + pr[:100] + '» não aparece')
    # 5. loteamentos
    lt = e['loteamentos']; lr = lt.get('resposta') or ''
    ped = lt.get('pedir') or ''
    ids = re.findall(r'\d+/\d{2,4}', lr)
    if re.match(r'\W*(n[aã]o aplic|—)\W*$', lr.strip(), re.I) or not lr.strip():
        res['loteamentos'] = ('sem_criterio', 'esperado não aplicável')
    elif ids:
        falt = [i for i in ids if i not in R]
        res['loteamentos'] = ('certo' if not falt else 'em_falta', 'alvarás esperados ' + ', '.join(ids) + ('; faltam ' + ', '.join(falt) if falt else ''))
    elif re.search(r'alvara|loteament|certidao', Rn):
        ok_ped = (not ped.strip('— ')) or 'camara' in Rn
        res['loteamentos'] = ('certo' if ok_ped else 'em_falta', 'ficha fala de alvará/loteamento; pedir: ' + ped[:70])
    else:
        res['loteamentos'] = ('em_falta', 'a ficha não menciona loteamentos/alvarás; esperado: ' + (lr[:60] or '—'))
    # 6. capacidade
    c = e['capacidade']; det = c.get('determinavel')
    scen = re.search(r'Constru[cç][aã]o pelo [ií]ndice|Fogos pela densidade|Teto pela regra do PDM|Implantação (?:máxima|recomendada) \(|Área de construção — art\.|Capacidade m[aá]xima\s*[:\t]\s*\d|Área de constru[cç][aã]o máxima\s*\t', R)
    nd = re.search(r'Capacidade m[aá]xima n[aã]o determinada|Sem teto pela regra', R)
    # 18/12/2026: o quadro «zona a zona» sem soma (falta a resposta de alguma zona) não é um número de capacidade do terreno:
    # é a resposta pedida («mostrar cada parte com a sua regra»). Só conta como cenário se houver outro número de cenário.
    if det == 'nao' and scen and 'zona a zona' in R and re.search(r'falta a resposta de \d+ zona', R):
        outros = re.search(r'Constru[cç][aã]o pelo [ií]ndice|Fogos pela densidade|Implantação (?:máxima|recomendada) \(|Área de construção — art\.|Capacidade m[aá]xima\s*[:\t]\s*\d|Área de constru[cç][aã]o máxima\s*\t', R)
        if not outros: scen = None
    if det == 'nao':
        res['capacidade'] = ('errado' if scen else 'certo', 'esperado não determinável; ' + ('a ficha mostra números de cenário/capacidade' if scen else 'ficha sem número' + (' e diz «não determinada»' if nd else '')))
    elif det == 'sim':
        nn = numeros(c.get('resposta', ''))
        fn = ficha_numeros(R)
        falt = [n for n in nn if not perto(n, fn)]
        if nd and not scen: res['capacidade'] = ('em_falta', 'esperado determinável (' + c.get('resposta', '')[:70] + ') e a ficha diz «não determinada»')
        elif falt: res['capacidade'] = ('errado' if scen else 'em_falta', 'valores esperados não encontrados: ' + ', '.join(sorted(falt)[:6]))
        else: res['capacidade'] = ('certo', 'valores esperados presentes')
    else:
        pend = re.search(r'Por confirmar|condicion|depende|se (for|existir)', R, re.I)
        # 18/12/2026: «0 m² · salvo …» é uma resposta condicional completa (proibição com a exceção que a levanta)
        salvo = re.search(r'Construção nova pela regra\s*\t?\s*0 m²[^\n]*salvo', R)
        restr = re.search(r'0 m²|\bzero\b|n[aã]o (é )?permit|interdit|proib|s[oó] (se )?admit|n[aã]o admit|\bs[oó] se\b', c.get('resposta', ''), re.I)
        # 18/12/2026: esperado sem número e «depende da envolvente»: certo se a ficha disser que a regra não fixa índice e depende dos vizinhos
        env_e = not numeros(c.get('resposta', '')) and re.search(r'depende|envolvente|vizinh', c.get('resposta', ''), re.I)
        env_f = re.search(r'a construção depende dos edifícios vizinhos', R)
        if env_e and env_f and not scen:
            res['capacidade'] = ('certo', 'condicional sem número; a ficha diz que depende dos edifícios vizinhos')
        elif salvo and not scen and restr:
            nn = numeros(c.get('resposta', '')); fn = ficha_numeros(R); falt = [n for n in nn if not perto(n, fn)]
            res['capacidade'] = ('certo' if not falt else 'a_rever', 'condicional; a ficha dá 0 m² pela regra com a exceção' + ('; valores esperados em falta: ' + ', '.join(sorted(falt)[:6]) if falt else ''))
        elif scen:
            nn = numeros(c.get('resposta', '')); fn = ficha_numeros(R); falt = [n for n in nn if not perto(n, fn)]
            res['capacidade'] = ('certo' if not falt and pend else ('a_rever' if falt else 'em_falta'), 'condicional; ' + ('valores esperados em falta: ' + ', '.join(sorted(falt)[:6]) if falt else 'mostra cenário') + ('' if pend else '; sem aviso do que falta'))
        else:
            res['capacidade'] = ('em_falta' if not nd else 'a_rever', 'esperado condicional («' + c.get('resposta', '')[:70] + '»); a ficha ' + ('diz «não determinada»' if nd else 'não mostra cenário'))
    # 7. estacionamento
    es = e['estacionamento']; er = es.get('resposta') or ''
    tem = re.search(r'Estacionamento', R)
    if re.match(r'\W*n[aã]o aplic', er, re.I): res['estacionamento'] = ('sem_criterio', 'esperado não aplicável')
    else:
        arts = re.findall(r'(\d+)\.º', ' '.join(es.get('artigos') or []))
        rat = re.findall(r'\d+,\d+', er)
        falt = [a for a in dict.fromkeys(arts) if not re.search(r'(?<![\d,])' + a + r'\.º', R) and not em_intervalo(int(a), R)] + [r for r in dict.fromkeys(rat) if r not in R]
        if not tem: res['estacionamento'] = ('em_falta', 'sem secção de estacionamento')
        else: res['estacionamento'] = ('certo' if not falt else 'errado', 'esperado ' + er[:70] + ('; não aparece: ' + ', '.join(falt) if falt else ''))
    # reunião
    ru = str(e.get('reuniao_camara', ''))
    # A ficha passou a responder por nível (17/12/2026): compara-se o nível, não a simples menção.
    mm = re.search(r'reuniao na camara: (sim|recomendada|nao e preciso|por confirmar)', Rn)
    tem_r = {'sim': 'sim', 'recomendada': 'recomendada', 'nao e preciso': 'nao', 'por confirmar': 'confirmar'}.get(mm.group(1)) if mm else None
    esp_r = 'sim' if norm(ru).startswith('sim') else 'recomendada' if norm(ru).startswith('recomend') else 'nao' if norm(ru).startswith('nao') else None
    if esp_r is None: res['reuniao'] = ('sem_criterio', 'sem resposta esperada')
    elif tem_r is None: res['reuniao'] = ('em_falta', 'esperado: ' + ru[:50] + '; a ficha não responde à pergunta da reunião')
    elif tem_r == esp_r: res['reuniao'] = ('certo', 'esperado: ' + ru[:50])
    elif tem_r == 'confirmar' or {tem_r, esp_r} == {'sim', 'recomendada'}: res['reuniao'] = ('a_rever', 'esperado: ' + ru[:50] + '; ficha: ' + tem_r)
    else: res['reuniao'] = ('errado', 'esperado: ' + ru[:50] + '; ficha: ' + tem_r)
    return res

# carregar esperado (lotes + perímetros)
esp = {}
for f in glob.glob(os.path.join(esp_dir, '*.json')):
    d = json.load(open(f, encoding='utf8'))
    for l in d['lotes']:
        if 'classe' in l: esp[l['id']] = (d['municipio'], l)
if os.path.isdir(per_dir):
    for f in glob.glob(os.path.join(per_dir, '*.json')):
        d = json.load(open(f, encoding='utf8'))
        if 'esperado' in d: esp[d['id']] = (d['municipio'], d['esperado'])

linhas_csv = []
for f in sorted(glob.glob(os.path.join(pasta, 'capturas', '*.json'))):
    cap = json.load(open(f, encoding='utf8'))
    if cap['id'] not in esp: continue
    mun, e = esp[cap['id']]
    if cap.get('erro') and not cap.get('ficha'):
        for q in ['classe', 'regras', 'condicionantes', 'planos', 'loteamentos', 'capacidade', 'estacionamento', 'reuniao']:
            linhas_csv.append([mun, cap['id'], cap.get('origem', ''), q, 'fonte_indisponivel', 'a app não produziu ficha: ' + cap['erro'][:120]])
        continue
    for q, (s, d) in avalia(e, cap).items():
        linhas_csv.append([mun, cap['id'], cap.get('origem', ''), q, s, d])

rel = os.path.join(pasta, 'relatorio'); os.makedirs(rel, exist_ok=True)
with open(os.path.join(rel, 'resultados.csv'), 'w', newline='', encoding='utf8') as fh:
    w = csv.writer(fh); w.writerow(['concelho', 'caso', 'origem', 'pergunta', 'estado', 'detalhe']); w.writerows(linhas_csv)
ESTADOS = ['certo', 'errado', 'em_falta', 'fonte_indisponivel', 'a_rever', 'sem_criterio']
def tabela(chave):
    t = collections.defaultdict(collections.Counter)
    for r in linhas_csv: t[chave(r)][r[4]] += 1
    return t
pc, pp = tabela(lambda r: r[0]), tabela(lambda r: r[3])
for nome, t in [('por-concelho.csv', pc), ('por-pergunta.csv', pp)]:
    with open(os.path.join(rel, nome), 'w', newline='', encoding='utf8') as fh:
        w = csv.writer(fh); w.writerow(['chave'] + ESTADOS + ['total', '%certo'])
        for k in sorted(t):
            tot = sum(t[k].values()); w.writerow([k] + [t[k][s] for s in ESTADOS] + [tot, round(100 * t[k]['certo'] / max(1, tot))])
def md(t, tit):
    o = [f'### {tit}', '', '| ' + ' | '.join(['chave'] + ESTADOS + ['% certo']) + ' |', '|' + '---|' * (len(ESTADOS) + 2)]
    for k in sorted(t):
        tot = sum(t[k].values()); o.append('| ' + ' | '.join([k] + [str(t[k][s]) for s in ESTADOS] + [str(round(100 * t[k]['certo'] / max(1, tot)))]) + ' |')
    return '\n'.join(o)
casos = len({r[1] for r in linhas_csv})
txt = [f'# Relatório da prova · {casos} casos · {len(linhas_csv)} respostas', '', 'Estados: ' + ', '.join(ESTADOS) + '. Heurísticas por texto; confirmar «errado» e «a_rever» a olho.', '', md(pp, 'Por pergunta'), '', md(pc, 'Por concelho'), '', '### Casos com «errado»', '']
for r in linhas_csv:
    if r[4] == 'errado': txt.append(f'- {r[1]} · {r[3]} · {r[5]}')
open(os.path.join(rel, 'RELATORIO.md'), 'w', encoding='utf8').write('\n'.join(txt) + '\n')
print('\n'.join(txt[:30]))
