#!/usr/bin/env python3
"""Artigo do regulamento de cada subzona municipal (data/subzonas/artigos.json).

Procura, no texto legal local (data/legal-sections), o artigo cujo título nomeia o código
da subzona (ex.: «Espaço urbanizável de expansão UE3» → art. 42.º do PDM de Alcochete).
Só aceita títulos com o código exato; um código sem artigo próprio fica de fora.
Uso: python3 scripts/subzonas-artigos.py [--check]
"""
import json, re, sys, pathlib
raiz = pathlib.Path(__file__).resolve().parent.parent
# Diploma do regulamento por concelho com subzonas na cópia municipal (lpSubzoneSources no index.html).
DIPLOMAS = {
    "alcochete": ("141-1997-195831", "https://diariodarepublica.pt/dr/detalhe/resolucao-conselho-ministros/141-1997-195831", "RCM 141/97"),
}
out = {"fonte": "scripts/subzonas-artigos.py a partir de data/legal-sections", "concelhos": {}}
for m, (chave, url, nome) in DIPLOMAS.items():
    sub = json.loads((raiz / f"data/subzonas/{m}.geojson").read_text(encoding="utf-8"))
    codigos = sorted({f["properties"].get("subzona") for f in sub["features"] if f["properties"].get("subzona")})
    arts = json.loads((raiz / f"data/legal-sections/{chave}.json").read_text(encoding="utf-8"))["articles"]
    achados = {}
    for c in codigos:
        hits = [k for k, a in arts.items() if len(a.get("lines", [])) > 1 and re.search(r"\b" + re.escape(c) + r"\b", a["lines"][1])]
        if len(hits) == 1:
            achados[c] = {"artigo": hits[0], "titulo": arts[hits[0]]["lines"][1]}
    out["concelhos"][m] = {"diploma": nome, "url": url, "subzonas": achados}
alvo = raiz / "data/subzonas/artigos.json"
texto = json.dumps(out, ensure_ascii=False, indent=1) + "\n"
if "--check" in sys.argv:
    sys.exit(0 if alvo.exists() and alvo.read_text(encoding="utf-8") == texto else 1)
alvo.write_text(texto, encoding="utf-8")
print(alvo, sum(len(v["subzonas"]) for v in out["concelhos"].values()), "subzonas com artigo")
