#!/usr/bin/env python3
"""Extrai os artigos alterados pela Declaração 131/2025/2 (Seixal) do PDF oficial e
consolida o art. 30.º com o texto do Aviso 2388/2015 que está no repositório.
Uso: python3 -I seixal_131_2025.py <pdf> <repo/data/legal-sections> <pasta de saída>"""
import sys, re, json, hashlib, subprocess, pathlib
pdf, repo, out = sys.argv[1], pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
raw = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True, check=True).stdout
sha = hashlib.sha256(open(pdf, 'rb').read()).hexdigest()
lixo = re.compile(r'^(Declaração n\.º 131/2025/2|2\.ª série|N\.º 170|04-09-2025|\d+/16|PARTE H)$')
linhas = [l.strip() for l in raw.splitlines()]
linhas = [l for l in linhas if l and not lixo.match(l)]
# juntar linhas partidas: uma linha nova começa por número, alínea, «Artigo», «UOPG», título em maiúsculas
novo = re.compile(r'^(«?Artigo \d|\d+ — |[a-z]\) |[ivx]+\) |UOPG \d|ANEXO|SECÇÃO|CAPÍTULO|Termos de Referência|\[\.\.\.\]|Execução$)')
par = []
for l in linhas:
    if par and not novo.match(l) and not re.search(r'[.;:»\]]$', par[-1]) and not re.match(r'^«?Artigo \d+\.º(-[A-Z])?$', par[-1]) and not par[-1].isupper():
        par[-1] = (par[-1][:-1] if par[-1].endswith('-') and not par[-1].endswith(' -') else par[-1] + ' ') + l
    else:
        par.append(l)
arts, cur = {}, None
fim = next(i for i, l in enumerate(par) if l.startswith('ANEXO I'))
for l in par[:fim]:
    m = re.match(r'^«?Artigo (\d+)\.º(-[A-Z])?$', l)
    if m:
        cur = m.group(1) + (m.group(2) or '')
        if cur in arts:  # arts. 1.º a 3.º do próprio ato já lidos; aqui só interessam os do regulamento
            cur = 'ato-' + cur
        arts[cur] = [l.lstrip('«')]
    elif cur:
        arts[cur].append(l)
def pos(k, ls):
    p = {k: 0}
    for i, l in enumerate(ls):
        m = re.match(r'^(\d+) — ', l)
        if m: p.setdefault(f'{k}/{m.group(1)}', i)
    return p
doc = {'source': 'https://diariodarepublica.pt/dr/detalhe/declaracao/131-2025-934154126',
       'pdf': 'https://dre.pt/application/conteudo/934154126', 'sha256': sha, 'scope': 'publication',
       'nota': 'Redação dada pela Declaração 131/2025/2 (DR 2.ª série, n.º 170, 4/9/2025). «[...]» = mantém a redação anterior.',
       'articles': {k: {'lines': v, 'positions': pos(k, v)} for k, v in arts.items()},
       'anexoI': par[fim:]}
out.mkdir(parents=True, exist_ok=True)
(out / '131-2025-934154126.completo.json').write_text(json.dumps(doc, ensure_ascii=False, indent=1))
# consolidação do art. 30.º: só o n.º 2 muda
base = json.load(open(repo / '2388-2015-66657805.json'))['articles']['30']['lines']
novo2 = next(l for l in arts['30'] if l.startswith('2 — '))
alter = [l for l in arts['30'] if re.match(r'^\d+ — ', l) and '[...]' not in l]
assert len(alter) == 1, alter
cons = [('2 - ' + novo2[4:]) if l.startswith('2 - ') else l for l in base]
assert sum(l.startswith('2 - Nos EAF, integrados em Áreas Vitais na EEM e cumulativamente') for l in cons) == 1
(out / 'art-30-consolidado.json').write_text(json.dumps({
    'municipio': 'seixal', 'artigo': '30.º', 'epigrafe': base[1],
    'base': 'Aviso 2388/2015 (https://diariodarepublica.pt/dr/detalhe/aviso/2388-2015-66657805)',
    'alteracoes': [{'ato': 'Declaração 131/2025/2', 'numero': '2', 'em_vigor': '2025-09-05',
                    'fonte': doc['source'], 'sha256_pdf': sha}],
    'inalterado': 'n.os 1 e 3 a 9 (incluindo os parâmetros do n.º 7 e as condições dos n.os 8 e 9)',
    'lines': cons}, ensure_ascii=False, indent=1))
print(sorted(arts), len(par) - fim)
