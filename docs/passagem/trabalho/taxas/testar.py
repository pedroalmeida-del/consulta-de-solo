#!/usr/bin/env python3
"""Recalcula os exemplos_teste de cada concelho a partir das formulas e valores do proprio JSON.
Uso: python3 -I testar.py   (sai com codigo 1 se houver FALHA ou erro de esquema)."""
import json, os, re, sys

BASE = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(BASE, "concelhos")
TOL = 0.01
ESTADOS = {"completo", "parcial", "nao_encontrado"}
REG_CAMPOS = ["titulo", "publicacao", "url_oficial", "data_vigor", "versao_valores_ano", "notas_atualizacao"]


def pt(s):
    """'1 632,90' / '0,330' -> float"""
    return float(s.replace("\u00a0", "").replace(" ", "").replace(",", "."))


def da_formula(d, bloco, padrao, grupo=1):
    """Extrai uma constante numerica de formula_texto do bloco (ex.: 'K = 0,330')."""
    txt = d[bloco]["formula_texto"]
    m = re.search(padrao, txt)
    if not m:
        raise ValueError("constante nao encontrada em formula_texto: " + padrao)
    return pt(m.group(grupo))


# ---------------------------------------------------------------- calculadoras
def alcochete(d, e):
    t, c = d["triu"], d["compensacao_cedencias"]
    if "Av" in e or "Ae" in e:  # RMUE 2026 art. 69.o: C = Cv + Ce
        p = c["parametros_rmue_2026"]
        return e.get("Av", 0) * (p["Ps_eur_m2"] + p["Pv_eur_m2"]) + e.get("Ae", 0) * p["Ps_eur_m2"]
    if "ca_menos_ce" in e:
        K = da_formula(d, "compensacao_cedencias", r"K\s*=\s*([\d,]+)")
        E = da_formula(d, "compensacao_cedencias", r"E\s*=\s*([\d,]+)")
        T2 = K * e["C"] * e["Li"] ** E
        if e.get("mais_25m_via"):
            T2 /= 3
        return T2 * e["ca_menos_ce"]
    co = t["coeficientes"]
    K = co["K"]
    soma = (e.get("ac1", 0) * K["habitacao"] + e.get("ac2", 0) * K["comercio_servicos_turismo_terciario"]
            + e.get("ac3", 0) * K["industria_armazem"] + e.get("ac4", 0) * K["estacionamento_agricultura_turismo_rural"])
    return co["CIEV_eur_m2"] * e["W"] * soma


def almada(d, e):
    t, c = d["triu"], d["compensacao_cedencias"]
    if "FLoc" in e:
        div = float(re.search(r"V/(\d+)", c["formula_executavel"]["expr"]).group(1))
        return e["V"] / div * e["Ac"] * (2 * e["FLoc"] + 3 * e["FIE"]) * e["FC"]
    vb = None
    for k, v in t["valores_eur_m2"].items():
        if re.match(r"UNOP_%d_" % e["UNOP"], k):
            vb = v
    if vb is None or abs(vb - e["VB"]) > 1e-9:
        raise ValueError("VB da entrada (%s) difere da tabela UNOP %s (%s)" % (e["VB"], e["UNOP"], vb))
    return e["Ac"] * vb  # indice 1 (habitacao)


def amadora(d, e):
    t, c = d["triu"], d["compensacao_cedencias"]
    if "Ac" in e:
        p = t["coeficientes"]["parametros_2026"]
        k = t["coeficientes"]["K1_habitacao"] if e["uso"] == "habitacao" else t["coeficientes"]["K2_comercio_servicos"]
        return p["T_pct"] * k * (p["I_eur"] / p["AUU_m2"]) * e["Ac"]
    if "ACEV" in e:
        v = c["valor_m2_ou_indice"]["eur_m2_area_cedencia_2026"]
        return (e["ACEV"] + e["ACEQ"]) * v
    if "lugares" in e:
        return e["lugares"] * c["valor_m2_ou_indice"]["eur_por_lugar_estacionamento_art53_PDM_2026"]
    v = t["valores_eur_m2"]
    return e["frente_m"] * v["Brandoa_frente_lote_eur_por_m_linear"] + e["area_hab"] * v["Brandoa_habitacao"]


def barreiro(d, e):
    co = d["triu"]["coeficientes"]
    VU = co["VU_art_38B_2012"]
    if "F" in e:
        return (e["F"] * e["Ceq"] - e["E"]) * e["Db"] * e["V"] * 0.0001
    if e["uso"] == "habitacao":
        CF = co["CF_art_38C_habitacao"]
        r = e.get("dFogos", 0) * (VU["VUdomAA_eur_fogo"] * CF["CFdomAA"] + VU["VUdomARD_eur_fogo"] * CF["CFdomARD"]
                                  + VU["VUdomRU_eur_fogo"] * CF["CFdomRU"])
        aeq = 0
    else:
        CF = co["CF_art_38C_atividades_economicas_equipamentos"]
        r = 0
        aeq = e.get("dAnH", 0) * (VU["VUaeqAA_eur_m2"] * CF["CFaeqAA"] + VU["VUaeqARD_eur_m2"] * CF["CFaeqARD"]
                                  + VU["VUaeqRU_eur_m2"] * CF["CFaeqRU"])
    r += aeq
    r += VU["VUimpAP_eur_m2"] * CF["CFimpAP"] * e.get("dAimp", 0)
    r += VU["VUcPEVEQ_eur_m2"] * CF["CFcPEVEQ"] * e.get("dAdp", 0)
    # area de construcao a manter na posse de particular: habitacao = dAcpart; AE = dAnH
    acp = e.get("dAcpart", e.get("dAnH", 0))
    r += VU["VUuPEVEQ_eur_m2"] * CF["CFuPEVEQ"] * acp
    return r


def cascais(d, e):
    t, c = d["triu"], d["compensacao_cedencias"]
    if "Af" in e:
        tab = c["valor_m2_ou_indice"]["CL_CI_quadros"]["Habitacao"]
        if e["CL"] not in tab["CL_zona_1_a_15"]:
            raise ValueError("CL fora da tabela")
        P = e["SMN"] * e["CL"] * e["CI"]
        return e["Af"] * P
    PPI = float(t["formula_executavel"]["variaveis"]["PPI"].split()[0])
    S = float(t["formula_executavel"]["variaveis"]["S"].split()[0])
    co = t["coeficientes"]
    C1 = co["C1_quadro_1"][{"habitacao": "Habitacao"}[e["uso"]]]
    C2 = co["C2_quadro_2"]["Zona " + e["zona"]]
    return e["Ac"] * PPI / S * C1 * C2


def lisboa(d, e):
    t = d["triu"]
    C3 = t["coeficientes"]["C3_anexo_III"]
    if e.get("tipo") == "sotao_habitacao":
        lim = None
        for r in t["isencoes_reducoes"]:
            if "sótão" in r["condicao"] and "Isenção" in r["efeito"]:
                lim = float(re.search(r"(\d+) m2", r["efeito"]).group(1))
        if e["A_m2"] > lim:
            raise NotImplementedError("acima do limite de isencao: nao ha formula neste exemplo")
        return 0.0
    VU = t["valores_eur_m2"]["VUtriu_2012"]
    if abs(VU - e["VUtriu"]) > 1e-9:
        raise ValueError("VUtriu da entrada difere do JSON")
    return e["A_m2"] * e["C3"] * VU * (1 - e.get("reducao", e.get("reducoes", 0)))


def loures(d, e):
    t, c = d["triu"], d["compensacao_cedencias"]
    if "K1" in e:
        return e["K1"] * e["K2"] * e["A1"] * e["V"]
    return max(0.0, e["area_m2"] * t["valores_eur_m2"][e["uso"]] - e.get("deducao_AUGI_eur", 0))


def mafra(d, e):
    c = d["compensacao_cedencias"]
    if "fogos" in e:
        return e["fogos"] * d["triu"]["valores_eur_m2"]["por_fogo_eur_2023"][e["tipo"]]
    m = re.findall(r"(\d+,\d+) €", c["formula_texto"])
    l = dict(zip(["I", "II", "III"], [pt(x) for x in m[:3]]))
    return e["A"] * l[e["nivel"]]


def moita(d, e):
    t, c = d["triu"], d["compensacao_cedencias"]
    if "K1" in e:
        return e["K1"] * e["K2"] * e["A"] * e["V"]
    P = pt(re.match(r"([\d,]+)", t["formula_executavel"]["variaveis"]["P"]).group(1))
    if "W" in e:  # art. 143 fora de loteamento
        k = t["coeficientes"]["K1_edificacao_fora_loteamento_art143"]
        return P * e["W"] * e["A_H"] * k["habitacao"]
    k = t["coeficientes"]["K1_loteamento_com_obras_art142"]
    return P * e["A_H"] * k["habitacao_turismo"]


def montijo(d, e):
    t = d["triu"]
    if "K1" in e:
        return e["K1"] * e["K2"] * e["A"] * e["V"]
    red = {"A": 0, "B": 0.25, "C": 0.50}
    if "zona" in e:
        k = t["coeficientes"]["K1_fora_loteamento_art27"]["habitacao_turismo"]
        zona = e["zona"]
        P = e["P"]
    else:
        k = t["coeficientes"]["K1_loteamento_art26"]["habitacao_turismo"]
        zona = "A"
        P = float(re.match(r"[\d.]+", t["formula_executavel"]["variaveis"]["P"]).group(0))
    return P * e["A_H"] * k * (1 - red[zona])


def odivelas(d, e):
    c = d["compensacao_cedencias"]
    if "A1" in e:
        return e["K1"] * e["K2"] * e["A1"] * e["V"] / 10
    if "K4" in e:
        return e["K1"] * e["K2"] * e["K3"] * e["V"] * e["S"] + e["K4"]
    return e["K1"] * e["K2"] * e["V"] * e["S"] + e["K3"]


def oeiras(d, e):
    t, c = d["triu"], d["compensacao_cedencias"]
    if "A" in e:
        return e["A"] * pt(re.search(r"C = A_nao_cedida_m2 \* ([\d.]+)", c["formula_executavel"]["expr"]).group(1))
    return e["Ac_hab"] * t["valores_eur_m2"]["habitacao"]


def palmela(d, e):
    t, c = d["triu"], d["compensacao_cedencias"]
    co = t["coeficientes"]
    if "ca-ce" in e:
        K = da_formula(d, "compensacao_cedencias", r"K\s*=\s*([\d,]+)")
        E = da_formula(d, "compensacao_cedencias", r"E\s*=\s*([\d,]+)")
        return K * e.get("C", c_val(d)) * e["l"] ** E * e["ca-ce"]
    # V = C * S(stp*P*T) * y * S(l^r * stp/stp) * S(K*Z)/100
    soma = e["stp"] * e["P"] * e["T"]
    V = e["C"] * soma * co["y"] * (e["l"] ** co["r"]) * (e["sumKZ_pct"] / 100)
    return V * e.get("fator", 1.0)  # 1 loteamento; 0,10 edificacao isolada (n.o 23.2)


def c_val(d):
    return float(re.match(r"\d+", d["triu"]["formula_executavel"]["variaveis"]["C"]).group(0))


def seixal(d, e):
    if "Av" in e:
        return e["Vc"] * e["Cl"] * (0.1 * e["Av"] + e["Ca"] * e["P"] * e["i"] * e["Ae"] + 0.5 * e["Ap"])
    return e["area_m2"] * d["triu"]["valores_eur_m2"]["habitacao_2026"]


def sesimbra(d, e):
    c = d["compensacao_cedencias"]
    if "A_falta" in e:
        return e["A_falta"] * (0.6 * e["T"] + e["Teev"])
    stp = e.get("STP_h", 0) + e.get("STP_c", 0) + e.get("STP_i", 0)  # art. 5.o: sem ponderacao por uso
    div = float(re.search(r"/ (\d+)", d["triu"]["formula_executavel"]["expr"]).group(1))
    zonaT = d["triu"]["coeficientes"]["T_por_zona_2026_eur_m2"]
    if e["T"] not in zonaT.values():
        raise ValueError("T fora da tabela por zona")
    return stp * e["T"] * (2.65 + e["i"]) / div


def setubal(d, e):
    c = d["compensacao_cedencias"]
    if "area_nao_cedida" in e:
        return e["area_nao_cedida"] * float(re.search(r"([\d,]+) EUR/m2", c["valor_m2_ou_indice"]).group(1).replace(",", "."))
    v = d["triu"]["valores_eur_m2"]["tabela_2026_2.2.2.3"]["habitacao_K"]
    return e["A"] * e.get("W", 1) * v


def sintra(d, e):
    co = d["triu"]["coeficientes"]
    if "Acd" in e:
        return e["Acd"] * e["KL"] * e["Cc"] * e["Ku"]
    A = e.get("Ac_final", e["Ac"])  # art. 135.o n.o 4: Kd pela area final; taxa so sobre Ac
    kd = co["Kd"]
    if A < 500: k = kd["ate_500"]
    elif A < 1000: k = kd["500_a_1000"]
    elif A < 2000: k = kd["1000_a_2000"]
    elif A < 5000: k = kd["2000_a_5000"]
    else: k = kd["5000_ou_mais"]
    if abs(k - e["Kd"]) > 1e-9:
        raise ValueError("Kd da entrada %s != tabela %s para %s m2" % (e["Kd"], k, A))
    return 0.01 * e["Ac"] * e["Cc"] * e["Kd"] * e["KL1"] * e["KL2"] * e["Ku"]


def vfx(d, e):
    if "A1" in e:
        return e["K1"] * e["K2"] * e["A1"] * e["V"] / 10
    return e["K1"] * e["K2"] * e["K3"] * e["K4"] * e["V"] * e["S"] + e.get("K5_parcela", 0)


CALC = {"alcochete": alcochete, "almada": almada, "amadora": amadora, "barreiro": barreiro, "cascais": cascais,
        "lisboa": lisboa, "loures": loures, "mafra": mafra, "moita": moita, "montijo": montijo,
        "odivelas": odivelas, "oeiras": oeiras, "palmela": palmela, "seixal": seixal, "sesimbra": sesimbra,
        "setubal": setubal, "sintra": sintra, "vila_franca_de_xira": vfx}


# ---------------------------------------------------------------- esquema
def valida_esquema(d, nome):
    er = []
    for k in ["municipio", "estado", "regulamento", "triu", "compensacao_cedencias", "exemplos_teste", "incertezas", "fontes"]:
        if k not in d:
            er.append("falta campo '%s'" % k)
    if er:
        return er
    if d["estado"] not in ESTADOS:
        er.append("estado invalido: %r" % d["estado"])
    if d["municipio"] != nome:
        er.append("municipio '%s' difere do ficheiro" % d["municipio"])
    for k in REG_CAMPOS:
        if k not in d["regulamento"] or d["regulamento"][k] in (None, ""):
            er.append("regulamento.%s ausente/vazio" % k)
    u = d["regulamento"].get("url_oficial") or ""
    if not u.startswith("http"):
        er.append("regulamento.url_oficial nao e URL")
    if not isinstance(d["fontes"], list) or not d["fontes"] or not all(str(x).startswith("http") for x in d["fontes"]):
        er.append("fontes: lista de URLs vazia ou invalida")
    if not isinstance(d["incertezas"], list):
        er.append("incertezas nao e lista")
    t = d["triu"]
    if "existe" not in t:
        er.append("triu.existe ausente")
    if t.get("existe"):
        for k in ["nome_no_regulamento", "formula_texto", "artigo", "formula_executavel", "coeficientes", "valores_eur_m2"]:
            if k not in t or t[k] in (None, ""):
                er.append("triu.%s ausente" % k)
        fe = t.get("formula_executavel") or {}
        if not fe.get("expr") or "variaveis" not in fe:
            er.append("triu.formula_executavel sem expr/variaveis")
    elif not t.get("artigo") and not t.get("nome_no_regulamento"):
        er.append("triu.existe=false sem artigo/explicacao")
    c = d["compensacao_cedencias"]
    for k in ["existe", "artigo"]:
        if k not in c or c[k] in (None, ""):
            er.append("compensacao_cedencias.%s ausente" % k)
    if c.get("existe"):
        for k in ["formula_texto", "formula_executavel", "numerario_ou_especie", "fonte_parametros"]:
            if c.get(k) in (None, ""):
                er.append("compensacao_cedencias.%s vazio (aviso)" % k)
    ex = d["exemplos_teste"]
    if not (2 <= len(ex) <= 3):
        er.append("exemplos_teste: %d (esperado 2-3)" % len(ex))
    for i, x in enumerate(ex):
        for k in ["nome", "entradas", "esperado_eur", "calculo_passo_a_passo"]:
            if k not in x:
                er.append("exemplo %d sem '%s'" % (i + 1, k))
    return er


def main():
    ok = falha = erro = 0
    esq_total = 0
    linhas_falha = []
    for fn in sorted(os.listdir(DIR)):
        if not fn.endswith(".json"):
            continue
        nome = fn[:-5]
        with open(os.path.join(DIR, fn), encoding="utf-8") as f:
            d = json.load(f)
        ee = valida_esquema(d, nome)
        for m in ee:
            tag = "AVISO" if "(aviso)" in m else "ESQUEMA"
            print("%-8s %s: %s" % (tag, nome, m))
            if tag == "ESQUEMA":
                esq_total += 1
        calc = CALC.get(nome)
        prev = None
        for i, x in enumerate(d.get("exemplos_teste", []), 1):
            try:
                ent = x["entradas"]
                if ent.get("idem") and prev is not None:  # "mesmos dados" do exemplo anterior
                    ent = dict(prev, **{k: v for k, v in ent.items() if k != "idem"})
                prev = ent
                r = calc(d, ent)
            except Exception as exc:
                erro += 1
                print("ERRO     %s ex%d: %s: %s" % (nome, i, type(exc).__name__, exc))
                continue
            if abs(r - x["esperado_eur"]) <= TOL:
                ok += 1
                print("OK       %-20s ex%d  %.2f" % (nome, i, r))
            else:
                falha += 1
                linhas_falha.append((nome, i, x["esperado_eur"], r))
                print("FALHA    %-20s ex%d  esperado %.2f  recalculado %.2f  (dif %.2f)  [%s]" % (nome, i, x["esperado_eur"], r, r - x["esperado_eur"], x["nome"]))
    print("\nRESUMO: %d OK, %d FALHA, %d ERRO de execucao, %d erros de esquema" % (ok, falha, erro, esq_total))
    sys.exit(1 if (falha or erro or esq_total) else 0)


if __name__ == "__main__":
    main()
