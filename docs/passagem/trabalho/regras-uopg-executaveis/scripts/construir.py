#!/usr/bin/env python3
"""Gera uopg-regras-executaveis.json (regras escritas à mão) e uopg-unidades-classificadas.json
(classificação mecânica das 679 unidades de /mnt/project-files/uopg-regras/).
Uso: python3 -I construir.py <pasta uopg-regras> <pasta de saída>"""
import sys, json, re, pathlib, collections
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from regras_manuais import REGRAS, REUNIAO_UOPG
from correcoes_auditoria import aplicar
REGRAS = aplicar(REGRAS)
for x in REUNIAO_UOPG:
    x['natureza'] = 'criterio_da_app' if x['id'] in ('uopg_por_atributo', 'regime_do_pdm_por_resolver') else 'norma_do_pdm'
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])

doc = {"version": "2026-12-18", "purpose": "Regras executáveis para os casos da prova que falham por UOPG, subzona ou envolvente. Formato de data/aml-pdm-parameter-rules.json com os campos novos de ESQUEMA.md. Nada disto está no repositório.",
       "rules": REGRAS, "reuniaoUopg": REUNIAO_UOPG}
(out / "uopg-regras-executaveis.json").write_text(json.dumps(doc, ensure_ascii=False, indent=1))

PREDIO = re.compile(r"parcela|pr[eé]dio|\blote\b|propriedade|terreno", re.I)
NAO_PREDIO = re.compile(r"não (a )?cada pr[eé]dio|[ií]ndice m[eé]dio|\(m[eé]dia|abstrata|terreno da uopg|bruto m[aá]ximo|globalidade", re.I)
UNIDADE = re.compile(r"uopg|unidade|bruta|bruto|l[ií]quida|interven[cç][aã]o|loteamento|[aá]rea do espa[cç]o|hgi|reclassificad|per[ií]metro|prote[cç][aã]o complementar|m³", re.I)

def classe_base(i):
    b = str(i.get("base") or "")
    if NAO_PREDIO.search(b) or re.search(r"[ií]ndice[^.;]{0,40}bruto|global", str(i.get("condicao") or "") + " " + str(i.get("tipo") or ""), re.I): return "unidade"
    if PREDIO.search(b): return "predio"
    if b.strip().lower().startswith("n/d") or not b.strip(): return "desconhecida"
    if UNIDADE.search(b): return "unidade"
    return "desconhecida"

unidades, cont = [], collections.Counter()
for f in sorted(src.glob("*.json")):
    if f.name == "prova-uopg.json": continue
    d = json.load(open(f))
    for u in d["unidades"]:
        p = u.get("parametros", {})
        ind = [{"valor": i.get("valor"), "tipo": i.get("tipo"), "base": i.get("base"), "classe": classe_base(i),
                "condicao": i.get("condicao", ""), "ref": i.get("ref", "")} for i in p.get("indice", [])]
        previo = u.get("execucao", {}).get("obrigatorio_antes_de_edificar")
        classes = {i["classe"] for i in ind}
        so_plano = any(re.search(r"s[oó] em (PU|PP|plano|unidade)", i["condicao"], re.I) for i in ind)
        if previo is True or so_plano: cap, porta = "nao_execucao_previa", "execucao_previa"
        elif "unidade" in classes: cap, porta = "nao_indice_da_unidade", "indice_global_uopg"
        elif "desconhecida" in classes: cap, porta = "nao_base_desconhecida", "base_por_confirmar"
        elif "predio" in classes: cap, porta = "candidato_indice_do_predio", None
        elif any(p.get(k) for k in ("fogos_max", "area_construcao_max_m2", "densidade")): cap, porta = "nao_teto_da_unidade", "indice_global_uopg"
        else: cap, porta = "sem_indice_proprio", None
        if u.get("reuniao_camara", {}).get("criterio") in ("titulo_em_vigor", "plano_em_vigor"): cap, porta = "titulo_ou_plano_em_vigor", None
        cont[(d["municipio"], cap)] += 1
        unidades.append({"municipio": d["municipio"], "id": u["id"], "nome": u.get("nome"), "tipo": u.get("tipo"), "pai": u.get("pai"),
                         "capacidadeDoPredio": cap, "porta": porta, "indices": ind,
                         "tetosDaUnidade": {"fogos": p.get("fogos_max", []), "area_construcao_m2": p.get("area_construcao_max_m2", []), "densidade": p.get("densidade", [])},
                         "limitesDoEdificio": {"pisos": p.get("pisos", []), "altura_m": p.get("altura_m", []), "afastamentos": p.get("afastamentos", [])},
                         "execucaoPrevia": previo, "instrumentos": u.get("execucao", {}).get("instrumento", []),
                         "limiares": u.get("limiares_area", []), "cedencias": u.get("cedencias", []),
                         "reuniao": u.get("reuniao_camara", {}), "ref": u.get("ref"), "confianca": u.get("confianca")})
leg = {"nao_execucao_previa": "o texto exige plano, unidade de execução ou contrato antes de edificar: sem número para o prédio",
       "nao_indice_da_unidade": "o índice é da unidade ou da operação: não multiplicar pela área do prédio",
       "nao_base_desconhecida": "a fonte não diz a base do índice: não calcular até confirmar",
       "candidato_indice_do_predio": "o índice refere-se ao prédio, parcela ou lote: pode dar cenário, depois de conferido no texto",
       "nao_teto_da_unidade": "a unidade tem um teto global de fogos, de área ou de densidade: mostrar o teto e não calcular a parte do prédio (depende do saldo)",
       "titulo_ou_plano_em_vigor": "vale o alvará ou o plano em vigor indicado na unidade",
       "sem_indice_proprio": "a unidade não tem índice próprio: aplica-se a regra da categoria de solo"}
resumo = collections.defaultdict(dict)
for (m, c), n in sorted(cont.items()): resumo[m][c] = n
(out / "uopg-unidades-classificadas.json").write_text(json.dumps(
    {"version": "2026-12-18", "origem": "/mnt/project-files/uopg-regras/<municipio>.json (679 unidades, auditadas em 17-18/12)",
     "metodo": "classificação mecânica da base de cada índice (scripts/construir.py); não acrescenta valores",
     "legenda": leg, "resumo": resumo, "unidades": unidades}, ensure_ascii=False, indent=1))
tot = collections.Counter()
for (m, c), n in cont.items(): tot[c] += n
print(len(REGRAS), "regras manuais;", len(unidades), "unidades;", dict(tot))
