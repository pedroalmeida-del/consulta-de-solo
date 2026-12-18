#!/usr/bin/env python3
"""Descarrega os PDF de cada alvará de Palmela (índice htm do geoportal) e faz OCR (tesseract por).
Uso: palmela_ocr.py SAIDA_DIR [--workers N]. Saída: SAIDA_DIR/<alvara>/<pdf>.txt (páginas separadas por \\f)."""
import json, re, sys, os, subprocess, urllib.request, tempfile, shutil, concurrent.futures as cf
SIG = '/home/user/consulta-de-solo/data/palmela-loteamentos-sig.json'
B = 'https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/'
out = sys.argv[1]
W = int(sys.argv[sys.argv.index('--workers')+1]) if '--workers' in sys.argv else 3
def get(url, to=120):
    return urllib.request.urlopen(url, timeout=to).read()
def job(rec):
    num = re.match(r'\d+', rec['numalvara']).group(0)
    d = os.path.join(out, num); os.makedirs(d, exist_ok=True)
    try:
        html = get(B + f'alvara_{num}.htm').decode('cp1252', 'replace')
    except Exception as e:
        d0 = rec.get('docalvara') or ''
        if d0.endswith('.pdf'): html = f'href="{d0.rsplit("/",1)[1]}"'
        else: return num, f'indice:{e}'
    pdfs = sorted(set(re.findall(r'href="(alvara_[^"/]+\.pdf)"', html)))
    pdfs = [p for p in pdfs if 'protocolo' not in p]
    res = []
    for p in pdfs:
        t = os.path.join(d, p[:-4] + '.txt')
        if os.path.exists(t): continue
        tmp = tempfile.mkdtemp()
        try:
            open(f'{tmp}/x.pdf', 'wb').write(get(B + p, 300))
            subprocess.run(['pdftoppm', '-r', '200', '-gray', f'{tmp}/x.pdf', f'{tmp}/p'], check=True)
            pages = sorted(f for f in os.listdir(tmp) if f.startswith('p-'))
            txt = []
            for f in pages:
                r = subprocess.run(['tesseract', f'{tmp}/{f}', '-', '-l', 'por', '--psm', '6'], capture_output=True, text=True,
                                   env={**os.environ, 'OMP_THREAD_LIMIT': '1'})
                txt.append(r.stdout)
            open(t, 'w').write('\f'.join(txt))
            res.append((p, len(pages)))
        except Exception as e:
            res.append((p, f'erro:{e}'))
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    return num, res
recs = json.load(open(SIG))['records']
# mais lotes primeiro
recs = sorted([r for r in recs if r.get('numalvara')], key=lambda r: -(r['numlotes'] or 0))
seen = set(); todo = []
for r in recs:
    n = re.match(r'\d+', r['numalvara'])
    if n and n.group(0) not in seen: seen.add(n.group(0)); todo.append(r)
with cf.ThreadPoolExecutor(W) as ex:
    for num, res in ex.map(job, todo):
        print(num, res, flush=True)
