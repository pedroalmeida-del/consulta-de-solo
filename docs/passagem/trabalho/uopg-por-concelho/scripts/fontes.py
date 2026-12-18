"""Junta, por município, os artigos do regulamento que tratam de UOPG/UE/SUOPG/UOP/UNOP (data/legal-sections)."""
import json,re,glob,os
REPO='/home/user/consulta-de-solo'; OUT='/mnt/project-files/uopg-regras/fontes'
MAP={'almada':'78-2021-168180433','amadora':'44-1994-305455','barreiro':'1648-2024-901016934','cascais':'20120-2023-223078678',
'lisboa':'703-2020-145585233','mafra':'5280-2023-208531926','moita':'10087-2025-914926343','montijo':'15-1997-570305',
'odivelas':'19978-2024-887067893','oeiras':'19629-2022-202198163','palmela':'19743-2026-1155135513','seixal':'2388-2015-66657805',
'sesimbra':'9-2023-206417982','setubal':'24171-2026-1175177087','sintra':'7-b-2020-129479947','vila-franca-de-xira':'106-2024-898203689',
'alcochete':'141-1997-195831','loures':'17542-2023-221461589'}
PAT=re.compile(r'\b(UOPG|SUOPG|UOP|UNOP|U\.?O\.?P\.?G|unidades? operativas?|unidades? de execu|UE\s?\d|subunidades? operativas?)',re.I)
for mun,fid in MAP.items():
    d=json.load(open(f'{REPO}/data/legal-sections/{fid}.json'))
    parts=[f'# {mun} · {d.get("source")} · scope {d.get("scope")}\n']
    n=0
    for k,v in d['articles'].items():
        t='\n'.join(v['lines'])
        if PAT.search(t):
            parts.append(f'\n=== Artigo {k} ===\n{t}\n'); n+=1
    open(f'{OUT}/{mun}.txt','w').write(''.join(parts))
    print(mun, n, 'artigos', sum(len(p) for p in parts)//1000,'kB')
