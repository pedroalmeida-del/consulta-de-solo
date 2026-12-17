"""Setúbal: compara a CRUS de 2025 com a carta C2.1 de 2026 (2.ª alteração do PDM, SNIT/DGT).
Python 3.12+, geopandas, pyogrio e shapely 2.
Uso: python scripts/setubal-c21-compare.py 1512_PO_CQSolo.gpkg crus_1512.geojson
O primeiro ficheiro vem de https://snit-sgt.dgterritorio.gov.pt/SNIT/Ficheiros/AcessoSimples/1512_PO_VET_vqfegknx.zip
O segundo junta as páginas de https://ogcapi.dgterritorio.gov.pt/collections/crus/items?dtcc=1512&limit=100&offset=N&f=json
Falha se a qualificação diferir fora das quatro manchas tratadas em index.html (lpOldZones).
"""
import re
import sys
import unicodedata
import geopandas as gpd

EXPECTED = {202460: 31466, 202528: 30050, 202569: 15804, 202502: 8684}


def norm(text):
    text = unicodedata.normalize("NFD", str(text).lower())
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def crus_key(text):
    key = re.sub(r"^solo (urbano|rustico) ", "", norm(text))
    key = re.sub(r"^espacos de atividades economicas |^espacos de uso especial |^espacos habitacionais (?=espacos a reestruturar)", "", key)
    return key.replace("espacos destinados a equipamentos", "espacos de equipamentos").replace("espacos destinados a infraestruturas", "espacos de infraestruturas")


chart = gpd.read_file(sys.argv[1], layer="1512_PO_CQS_pol")
chart = chart[chart.Tema == "Classificação e Qualificação do Solo"].copy()
crus = gpd.read_file(sys.argv[2]).to_crs(3763)
assert len(chart) == 1376 and len(crus) == 792, (len(chart), len(crus))
assert set(crus.registo_ou_deposito) == {"03.15.12/PDM/03/2025/20"}
chart["k"] = chart.Especifica.map(norm)
crus["k"] = crus.designacao_no_plano.map(crus_key)
chart["geometry"] = chart.geometry.buffer(0)
crus["geometry"] = crus.geometry.buffer(0)
both = gpd.overlay(crus[["fid", "k", "geometry"]], chart[["k", "geometry"]], how="intersection", keep_geom_type=True)
both["m2"] = both.area
diff = both[both.k_1 != both.k_2]
large = diff[diff.m2 > 100]
found = {int(r.fid): round(r.m2) for r in large.itertuples()}
print("Área comparada (ha):", round(both.m2.sum() / 1e4, 1))
print("Diferenças acima de 100 m²:", found)
print("Restantes diferenças (m²):", round(diff.m2.sum() - large.m2.sum()), "· maior:", round(diff[diff.m2 <= 100].m2.max()))
if found != EXPECTED:
    raise SystemExit("A carta ou a CRUS mudaram. Rever lpOldZones em index.html.")
