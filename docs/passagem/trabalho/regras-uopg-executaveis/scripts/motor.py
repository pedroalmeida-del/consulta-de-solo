"""Porta em Python de lpRuleTheory (index.html) com os campos novos propostos em ESQUEMA.md.
Serve de referência para a implementação em JavaScript e para os testes. Sem dependências."""
import math

def escalao(tabela, area):
    for limite, valor in tabela:
        if limite is None or area <= limite:
            return valor
    return None

def calcular(c, area, uso, largura=None, profundidade=None):
    """c: cenário; area em m²; devolve None se a regra não dá número para este uso."""
    if not c or not area or area <= 0 or uso not in c.get("usos", []):
        return None
    if c.get("areaMinPredio") and area < c["areaMinPredio"]:
        return {"total": None, "motivo": f"prédio com menos de {c['areaMinPredio']} m²"}
    out = {"condicao": c.get("condicaoBase"), "basis": c.get("basis")}
    idx = c["indice"][1] if c.get("indice") else None
    occ = c.get("ocupacao") or (escalao(c["ocupacaoEscaloes"], area) if c.get("ocupacaoEscaloes") else None)
    pisos = c.get("pisos")
    impl = area * occ if occ else None
    if c.get("implantacaoMax"):
        impl = min(impl, c["implantacaoMax"]) if impl is not None else c["implantacaoMax"]
    if impl is not None and c.get("afastamentos") and largura and profundidade:
        a = c["afastamentos"]
        livre = max(0, largura - 2 * a["laterais"]) * max(0, profundidade - a["frente"] - a["tardoz"])
        out["implantacao_pelos_afastamentos"] = livre
        impl = min(impl, livre)
    by_index = area * idx if idx else None
    if by_index is not None and c.get("implantacaoMax") and not occ and pisos:
        # teto de implantação sem percentagem (ex.: Barreiro art. 15.º, n.º 3)
        by_volume = c["implantacaoMax"] * pisos
    else:
        by_volume = impl * pisos if (impl is not None and pisos) else None
    limites = [x for x in (by_index, by_volume, c.get("areaMax")) if x is not None]
    if not limites:
        return None
    total = min(limites)
    out.update(implantacao=impl, pelo_indice=by_index, por_implantacao_e_pisos=by_volume, total=round(total, 2))
    if c.get("majoracao"):
        out["total_com_majoracao"] = round(total * (1 + c["majoracao"]["fator"]), 2)
    if uso == "habitacao":
        fogos = None
        if c.get("densidade"):
            fogos = math.floor(area * c["densidade"] / 10000 + 1e-10)
        if c.get("fogosMax") is not None:
            fogos = min(fogos, c["fogosMax"]) if fogos is not None else c["fogosMax"]
        out["fogos"] = fogos
    return out

def cedencia_escaloes(ced, area_inicial):
    return area_inicial * escalao(ced["escaloes"], area_inicial)
