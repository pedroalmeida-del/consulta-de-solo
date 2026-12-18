#!/usr/bin/env python3
"""Testa as regras contra as respostas esperadas da prova (prova/terrenos/esperado) e um caso real do Seixal (UOPG 62).
Uso: python3 -I testar.py <pasta de saída com os JSON>"""
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from motor import calcular, cedencia_escaloes
d = json.load(open(pathlib.Path(sys.argv[1]) / "uopg-regras-executaveis.json"))
R = {(r["municipio"], r["id"]): r for r in d["rules"]}
U = {(u["municipio"], u["id"]): u for u in json.load(open(pathlib.Path(sys.argv[1]) / "uopg-unidades-classificadas.json"))["unidades"]}
ok = 0
def t(nome, obtido, esperado):
    global ok
    assert obtido == esperado, f"{nome}: obtido {obtido!r}, esperado {esperado!r}"
    ok += 1; print("certo ·", nome, "=", obtido)

# barreiro-01: lote de 1 200 m² em UHR → min(40 %; 250) × 2 = 500 m², 2 fogos, só se for lote do título
x = calcular(R["barreiro", "uhr"]["cenario"], 1200, "habitacao")
t("barreiro-01 implantação", x["implantacao"], 250); t("barreiro-01 construção", x["total"], 500); t("barreiro-01 fogos", x["fogos"], 2)
t("barreiro-01 condição", x["condicao"], "lote_constituido")
t("barreiro UHR lote de 400 m²", calcular(R["barreiro", "uhr"]["cenario"], 400, "habitacao")["total"], 320)
# barreiro-03: lote industrial 30 × 40 m → afastamentos de 5 m deixam 20 × 30 = 600 m² (< 60 % = 720) × 2 pisos = 1 200 m²
c = R["barreiro", "ir-ix"]["cenario"]
t("barreiro-03 sem geometria", calcular(c, 1200, "industria / logistica")["total"], 1440)
t("barreiro-03 com afastamentos", calcular(c, 1200, "industria / logistica", 30, 40)["total"], 1200)
t("barreiro IR lote de 3 000 m² (50 %)", calcular(c, 3000, "industria / logistica")["implantacao"], 1500)
t("barreiro-03 habitação não calcula", calcular(c, 1200, "habitacao"), None)
# barreiro-04: florestal, 1 200 m² → apoio agrícola 0,03 × 1 200 = 36 m²; habitação sem número (< 2 000 m²)
ap, hab = R["barreiro", "agricola-florestal"]["cenarios"]
t("barreiro-04 apoio", calcular(ap, 1200, "outro / a definir")["total"], 36)
t("barreiro-04 habitação", calcular(hab, 1200, "habitacao")["total"], None)
t("barreiro florestal 10 000 m² habitação", calcular(hab, 10000, "habitacao")["total"], 600)   # 0,06 × 10 000 = 600 < 350 × 2
t("barreiro florestal 20 000 m² habitação", calcular(hab, 20000, "habitacao")["total"], 700)   # teto 350 m² de implantação × 2 pisos
# barreiro-08: UZH → sem cenário do prédio; reunião sim
t("barreiro-08 sem cenário", R["barreiro", "uzh"].get("cenario"), None)
t("barreiro-08 porta", R["barreiro", "uzh"]["porta"]["tipo"], "indice_global_uopg")
t("barreiro-08 reunião", R["barreiro", "uzh"]["reuniao"]["nivel"], "sim")
t("barreiro UOPG 70 classificada", U["barreiro", "UOPG 70"]["capacidadeDoPredio"], "nao_indice_da_unidade")
# oeiras-01
t("oeiras-01 porta", R["oeiras", "porta-ius-global"]["porta"]["tipo"], "indice_global_uopg")
t("oeiras-01 reunião", R["oeiras", "porta-ius-global"]["reuniao"]["nivel"], "sim")
t("oeiras sem indicativo", R["oeiras", "porta-ius-global"]["porta"]["indicativo"]["permitido"], False)
# seixal-03: UOPG 66 → 0,50 × 1 200 = 600 m², só na operação da unidade
x = calcular(R["seixal", "uopg-66"]["cenario"], 1200, "habitacao")
t("seixal-03 teto", x["total"], 600); t("seixal-03 condição", x["condicao"], "unidade_de_execucao")
# caso real UOPG 62: 5 130 m² → limiar de unidade de execução; cedência de reconversão por escalão; sem cenário direto
r62 = R["seixal", "uopg-62"]
t("uopg62 sem cenário direto", r62["cenario"], None)
t("uopg62 limiar", 5130 >= r62["limiares"][0]["areaMin"], True)
t("uopg62 cedência 5 130 m² (50 %)", cedencia_escaloes(r62["cedencias"], 5130), 2565.0)
t("uopg62 cedência 400 m² (25 %)", cedencia_escaloes(r62["cedencias"], 400), 100.0)
t("uopg62 UE 62.4", calcular(next(u for u in r62["unidadesDeExecucao"] if u["id"] == "UE 62.4")["cenario"], 10000, "habitacao")["total"], 4500)
t("uopg62 0,70 não aparece na UE 62.4", "UE 62.4" in r62["cenariosCondicionais"][0]["naoMostrarEm"], True)
t("cascais lote de 250 m² mantém cenário", calcular(R["cascais", "habitacional"]["cenario"], 250, "habitacao")["total"], 125.0)
t("mafra-01 reunião", R["mafra", "consolidado"]["reuniao"]["nivel"], "recomendada")
t("setubal a consolidar II", R["setubal", "habitacional-a-consolidar-tipo-ii"]["cenario"]["condicaoBase"], "loteamento_ou_impacte_relevante")
t("barreiro UOPG 1 teto", U["barreiro", "UOPG 1"]["capacidadeDoPredio"], "nao_teto_da_unidade")
t("uopg62 reunião", r62["reuniao"]["nivel"], "sim")
# mafra-03: nível II, 1 200 m² → 360 m², 4 fogos, 3 pisos
x = calcular(R["mafra", "estruturar"]["niveis"]["nivel_II"]["cenario"], 1200, "habitacao")
t("mafra-03 construção", x["total"], 360); t("mafra-03 fogos", x["fogos"], 4)
t("mafra-03 pisos", R["mafra", "estruturar"]["niveis"]["nivel_II"]["cenario"]["pisos"], 3)
t("mafra-01 pisos nível II", R["mafra", "consolidado"]["niveis"]["nivel_II"]["pisos"], 3)
t("mafra-01 sem cenário", R["mafra", "consolidado"]["cenario"], None)
# almada-01
t("almada-01 reunião", R["almada", "historico-consolidado"]["reuniao"]["nivel"], "sim")
# cascais-01
t("cascais-01 reunião", R["cascais", "habitacional"]["reuniao"]["nivel"], "recomendada")
t("cascais sem dominância 1 200 m²", calcular(R["cascais", "habitacional"]["cenario"], 1200, "habitacao")["total"], 600)
# setubal-01: Tipo II, 1 200 m² → 1 800 m² (2 160 com varandas), só n.º 9
x = calcular(R["setubal", "habitacional-consolidado-tipo-ii"]["cenario"], 1200, "habitacao")
t("setubal-01 índice", x["total"], 1800); t("setubal-01 majoração", x["total_com_majoracao"], 2160)
t("setubal-01 reunião", R["setubal", "habitacional-consolidado-tipo-ii"]["reuniao"]["nivel"], "recomendada")
# coerência: todas as regras têm citação e artigo; nenhuma unidade classificada como índice do prédio sem conferência
for r in d["rules"]:
    assert r.get("citacoes") and r["article"] and r["source"].startswith("https://"), r["id"]
t("unidades com índice do prédio por conferir", sum(u["capacidadeDoPredio"] == "candidato_indice_do_predio" for u in U.values()), 0)
print(ok, "verificações certas")
