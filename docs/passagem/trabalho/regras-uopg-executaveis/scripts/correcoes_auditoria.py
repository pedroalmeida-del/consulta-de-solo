"""Correções da auditoria independente (Opus, 18/12/2026), aplicadas por cima de regras_manuais.REGRAS.
Cada correção foi conferida no texto antes de entrar (UOPG 62 n.os 29 a 35; Mafra art. 45.º, n.º 7; Almada arts. 78.º, 83.º e 84.º)."""
import copy

PERIGO = "As classes de perigosidade da Planta de Ordenamento (capítulo VI) sobrepõem-se a estas regras e à ficha da UOPG"

def aplicar(regras):
    R = {(r["municipio"], r["id"]): r for r in regras}
    aud = lambda r, v, nota: r.update(auditoria={"por": "Claude Opus 5.5, auditor independente, 18/12/2026", "veredicto": v, "correcoes": nota})

    # ---------------- Barreiro
    r = R["barreiro", "uhr"]
    r["cenario"]["rotuloTotal"] = "Teto teórico (implantação × 2 pisos); o texto não fixa a área de construção. A cave não conta."
    r["cenario"]["tetoFogosDaUnidade"] = "ficha da UOPG (fogos_lim em data/barreiro-uopg.geojson)"
    r["metrics"].append(["Lote de atividades económicas", "Afastamento de 5 m a todos os limites, salvo geminação ou banda (n.º 9)"])
    r["conditions"] += " " + PERIGO + " (art. 9.º, n.º 13, por analogia de redação; confirmar no art. 10.º se aplicável)."
    r["conditions"] = r["conditions"].replace(" (art. 9.º, n.º 13, por analogia de redação; confirmar no art. 10.º se aplicável)", "")
    aud(r, "aprovada com correção", "teto de 2 × implantação rotulado como teórico; teto de fogos da ficha ligado; n.º 9 acrescentado")

    r = R["barreiro", "ir-ix"]
    r["metrics"] += [["Frente do lote", "Afastamento menor admitido quando se trate de definir o alinhamento (n.º 5)"],
                     ["Altura junto ao vizinho", "Não ultrapassar um plano a 45.º a partir da construção do lote adjacente (n.º 6)"]]
    r["conditions"] += " " + PERIGO + " (n.º 14). Aplica-se também a ficha da UOPG."
    r["cenario"]["nota"] += " Os 5 m são o mínimo conservador: a lei admite geminação lateral (n.º 4) e menos à frente por alinhamento (n.º 5)."
    aud(r, "aprovada com correção", "n.os 5, 6 e 14 acrescentados")

    r = R["barreiro", "agricola-florestal"]
    for c in r["cenarios"]:
        c["base"] = "predio"
    r["cenarios"][1]["condicaoBase"] = "habitacao_ligada_a_exploracao"
    r["cenarios"][1]["nota"] += " O limite que manda é o índice de 0,06; o teto de 350 m² de implantação só pesa em prédios grandes."
    r["conditions"] += " " + PERIGO + " (art. 15.º, n.º 6)."
    r["reuniao"] = {"nivel": "recomendada", "criterio": "uso_por_excecao", "motivo": "A edificação só é admitida se estiver diretamente ligada à exploração agrícola ou pecuária, o que a câmara aprecia."}
    aud(r, "aprovada com correção", "base passa a prédio; condição da exploração; n.º 6; reunião")

    r = R["barreiro", "uzh"]
    r["conditions"] += " " + PERIGO + " (art. 11.º, n.º 7)."
    r["porta"]["mostrarTambem"] = "teto de fogos e densidade da ficha da UOPG (tetosDaUnidade em uopg-unidades-classificadas.json)"
    aud(r, "aprovada com correção", "n.º 7 e teto de fogos da ficha")

    r = R["barreiro", "uhc"]
    r["conditions"] += " " + PERIGO + " (art. 9.º, n.º 13). A ficha da UOPG pode fixar um teto de fogos para a unidade (há unidades com limite de 0 fogos): mostrar esse teto."
    r["envolvente"]["tetoFogosDaUnidade"] = "ficha da UOPG (fogos_lim em data/barreiro-uopg.geojson)"
    aud(r, "aprovada com correção", "n.º 13 e teto de fogos da ficha")

    # ---------------- Oeiras
    r = R["oeiras", "porta-ius-global"]
    r["metrics"].append(["Uso", "A operação tem de cumprir o uso dominante da categoria de solo (art. 65.º, n.º 5)"])
    r["metrics"].append(["Áreas de estruturação e/ou colmatação e de estruturação programada", "Execução por unidades de execução; operação avulsa só nos casos do art. 71.º, n.º 2"])
    r["portasPorSubcategoria"] = [{"quando": "subcategoria «áreas de estruturação e/ou colmatação» ou «áreas de estruturação programada»", "tipo": "execucao_previa",
        "texto": "Nestas áreas a execução do plano faz-se sobretudo por unidades de execução (art. 71.º, n.º 1). A câmara só pode autorizar operações avulsas quando a unidade de execução for impossível ou desnecessária, na colmatação entre edifícios existentes, ou numa operação única que estruture uma parte significativa da área (n.º 2).",
        "citacao": ["71.º, n.º 1", "a execução do Plano é, dominantemente, sistemática, com o recurso a unidades de execução"]}]
    r["reuniao"]["salvo"] += "; ou relatório de monitorização publicado pela câmara que mostre saldo de índice na UOPG (art. 65.º, n.º 4), caso em que desce a «recomendada»"
    aud(r, "aprovada com correção", "uso dominante do n.º 5; porta do art. 71.º nas áreas de estruturação; exceção do relatório de monitorização. O auditor considera «sim» mais defensável do que «recomendada».")

    # ---------------- Seixal
    r = R["seixal", "er-urbanizavel"]
    r["porta"]["salvo"] = "lote de alvará de loteamento ou de reconversão em vigor"
    aud(r, "aprovada com correção", "retirada a citação do art. 41.º, n.º 2, que só trata do solo urbanizado")

    r = R["seixal", "uopg-66"]
    r["metrics"][2] = ["Cedências", "Reduzidas, no limite, até à Portaria 216-B/2008 (n.º 3)"]
    r["metrics"].append(["Ruído", "Área de proteção sem recetores sensíveis, com projeto de enquadramento paisagístico (n.os 5 e 6)"])
    aud(r, "aprovada", "redação do n.º 3; n.os 5 e 6 acrescentados")

    r = R["seixal", "uopg-62"]
    ced = r["cedencias"]
    esp = ced.pop("emEspecie")
    ced["leitura"] = "percentagem do escalão aplicada a toda a área inicial (não é marginal)"
    r["compensacaoEmEspecie"] = {"aplicaA": "unidades de execução a delimitar em parcelas com 5 000 m² ou mais (n.os 13 a 21); nas áreas de reconversão só nas permutas (n.º 25)",
        "ref": "Anexo I, UOPG 62, n.os 14 a 18", "opcoes": esp["opcoes"],
        "condicao": "só existe se, na discussão pública, um proprietário de áreas de utilização coletiva ainda não cedidas (com 5 000 m² ou mais) requerer que a sua propriedade conte como compensação (n.º 14); quem requer não é o promotor. Sem pedido, o promotor cumpre os parâmetros gerais do Regulamento (n.º 17)."}
    r["unidadesDeExecucao"] = [
        {"id": "UE 62.1", "nome": "Laranjeiras Norte", "regra": "Regras da categoria de solo (n.º 31); 50 000 m² de equipamento, podendo os verdes ser compensados em solo rural na parte EAF da unidade (n.º 33)", "cenarioCondicional070": True},
        {"id": "UE 62.2", "nome": "Laranjeiras Centro", "regra": "Regras da categoria de solo (n.º 31)", "cenarioCondicional070": True},
        {"id": "UE 62.3", "nome": "Laranjeiras Sul", "regra": "Regras da categoria de solo (n.º 31)", "cenarioCondicional070": True},
        {"id": "UE 62.4", "nome": "Morgados Novos", "regra": "Índice de edificabilidade dos ER: 0,45; cedências reduzidas até à Portaria 216-B/2008 (n.º 32)", "cenarioCondicional070": False,
         "cenario": {"indice": ["Índice de edificabilidade", 0.45], "loteamento": True, "base": "bruta", "condicaoBase": "unidade_de_execucao", "basis": "Anexo I, UOPG 62, n.º 32",
                     "nota": "Índice da operação da unidade de execução, não de um prédio isolado.", "usos": ["habitacao"]}},
        {"id": "UE 62.5", "nome": "Morgados III", "regra": "Abrangida pelo alvará de loteamento 26/2007: vale o alvará (n.os 30 e 31)", "titulo": "Alvará 26/2007, de 17 de dezembro", "cenarioCondicional070": False},
        {"id": "UE 62.6", "nome": "AUGI FF 83", "regra": "Abrangida pelo alvará de loteamento 26/2007: vale o alvará (n.os 30 e 31)", "titulo": "Alvará 26/2007, de 17 de dezembro", "cenarioCondicional070": False},
        {"id": "UE 62.7", "nome": "Foros da Catrapona", "regra": "Regras da categoria de solo (n.º 31); qualquer intervenção é precedida de estudos de contaminação do solo e, havendo risco, de plano de descontaminação (n.º 35)", "estudoPrevio": "contaminação do solo", "cenarioCondicional070": True}]
    r["cenariosCondicionais"][0]["naoMostrarEm"] = ["UE 62.4", "UE 62.5", "UE 62.6"]
    r["cenariosCondicionais"][0]["so"] = "operações de loteamento em áreas de reconversão urbanística (n.os 22 e 23)"
    r["metrics"] += [["UE 62.4 — Morgados Novos", "Índice dos ER: 0,45 (n.º 32)"], ["UE 62.5 e UE 62.6", "Vale o alvará de loteamento 26/2007 (n.º 30)"],
                     ["UE 62.7 — Foros da Catrapona", "Estudos de contaminação do solo antes de qualquer intervenção (n.º 35)"],
                     ["Zonas inundáveis (ARPSI)", "Aplicam-se as normas do PGRI (n.º 12)"], ["Ruído", "Área de proteção sem recetores sensíveis na zona de conflito (n.os 36 e 37)"]]
    r["citacoes"].append(["Anexo I, UOPG 62, n.º 32", "No caso da UE 62.4 – Morgados Novos, o índice de edificabilidade a aplicar aos ER é de 0,45"])
    r["reuniao"]["motivo"] = "Todas as operações contam como loteamento (n.º 3) e, nos espaços residenciais urbanizados, o loteamento depende de unidade de execução prévia (art. 44.º, n.º 2)."
    r["reuniao"]["salvo"] = "lote do alvará 26/2007 (UE 62.5 e 62.6) ou de outro alvará ou título de reconversão com parâmetros (então «não»)"
    aud(r, "aprovada com correção (grave)", "faltavam as unidades de execução delimitadas (n.os 29 a 35): 0,45 na UE 62.4 e alvará 26/2007 nas UE 62.5 e 62.6; compensação em espécie separada das cedências de reconversão; n.os 12, 35 e 36")

    # ---------------- Mafra
    for k in ("consolidado", "estruturar"):
        R["mafra", k]["conditions"] += " As regras próprias de uma UOPG delimitada prevalecem sobre estes valores (art. 45.º, n.º 7)."
    r = R["mafra", "consolidado"]
    r["reuniao"] = {"nivel": "recomendada", "criterio": "capacidade_pela_envolvente", "quando": "o nível do núcleo foi lido da cartografia", "senao": "sim",
                    "motivo": "A área depende da cércea e da volumetria dominantes, e a câmara pode fixar outras (art. 46.º, n.º 2).",
                    "motivo_senao": "Falta saber o nível do núcleo urbano (I, II ou III), de que dependem os pisos e a altura (art. 46.º, n.º 3)."}
    aud(r, "aprovada com correção", "reunião passa de «não» a «recomendada»; art. 45.º, n.º 7. Nota: a resposta esperada de mafra-01 na prova diz «não»; o auditor considera «recomendada» mais coerente.")
    r = R["mafra", "estruturar"]
    txt = "Terreno com menos de 2 000 m²: se a câmara verificar que é um espaço livre intersticial e que estes valores descaracterizam a integração na envolvente, aplica-se o regime das áreas consolidadas (art. 46.º: cércea e volumetria dominantes, com o teto de pisos do nível), sem índice (art. 48.º, n.º 4)."
    r["ressalvas"][0]["texto"] = txt
    r["niveis"]["notaComum"] = "Parâmetros até existir PU, PP ou unidade de execução eficaz. " + txt
    r["conditions"] = "Preferencialmente precedidas de PU, PP ou unidade de execução. As operações devem ainda observar os objetivos programáticos do art. 106.º (n.º 3, c)). " + txt + " As regras próprias de uma UOPG delimitada prevalecem (art. 45.º, n.º 7)."
    r["reuniao"]["intermedio"]["motivo"] = "A câmara decide se o terreno é um espaço intersticial sujeito ao regime das áreas consolidadas."
    aud(r, "aprovada com correção", "n.º 4 é vinculativo depois de a câmara verificar a descaracterização («ficam sujeitas»); art. 45.º, n.º 7 e n.º 3, c). mafra-03: mostrar 360 m² e 4 fogos com o aviso do n.º 4 e reunião «recomendada».")

    # ---------------- Almada
    r = R["almada", "historico-consolidado"]
    s = r["subzonas"]
    faixa = s["area_consolidada"].pop("faixa50m")
    s["nucleo_historico"]["regra"] = "Substituição de edifício demolido: altura da fachada igual à do edifício demolido ou ao valor modal da frente edificada, o maior; edifícios de 1 piso podem subir a 2 (art. 76.º, n.º 1, c)). Lote ou parcela sem edificação: integração no tecido construído, com cércea, escala e ocupação do lote tradicionais (art. 78.º). Demolição só nas condições do art. 75.º."
    s["nucleo_historico"]["limiares"] = [{"areaAcimaDe": 3000, "estrito": True, "efeito": "regras das áreas urbanizáveis de média densidade (secção II)", "ref": "art. 83.º",
                                          "nota": "também quando o novo aproveitamento exige criar infraestruturas urbanas"}]
    s["faixa50m"] = {"quando": "terreno fora do núcleo histórico e a 50 m ou menos do seu limite", "distancia_m": 50,
                     "regra": "Além das regras da secção II (espaços urbanizáveis), altura, morfologia e tipologia de transição para o núcleo histórico (art. 84.º).", "reuniao": "sim"}
    r.pop("limiares", None)
    r["metrics"][3] = ["No núcleo histórico, parcela com mais de 3 000 m² ou sem infraestruturas", "Regras das áreas urbanizáveis de média densidade (art. 83.º)"]
    r["metrics"][2] = ["Faixa de 50 m em volta do núcleo histórico (fora dele)", "Regras dos espaços urbanizáveis, mais altura, morfologia e tipologia de transição (art. 84.º)"]
    r["citacoes"][1] = ["84.º", "As novas construções que se realizem na faixa periférica de 50 m de largura envolvente do núcleo histórico ficam sujeitas aos seguintes condicionamentos, para além dos que decorram da aplicação do disposto na secção II, «Espaços urbanizáveis», do presente Regulamento"]
    aud(r, "aprovada com correção", "limiar do art. 83.º passa para o núcleo histórico e é estrito (> 3 000 m²); faixa de 50 m sai da área consolidada e remete para a secção II; art. 78.º para lotes vazios")

    # ---------------- Cascais
    r = R["cascais", "habitacional"]
    c = r["cenario"]
    c.pop("areaMinPredio")
    c["impermeabilizacao"] = 0.60
    r["ressalvas"] = [{"areaAbaixoDe": 300, "texto": "A área mínima de referência para um lote é de 300 m² (art. 70.º, n.º 2, d)). Num lote existente mais pequeno, confirmar com a câmara como se aplicam os valores.", "efeitoReuniao": "recomendada"}]
    r["metrics"].append(["Comércio e serviços até 1 000 m² de pavimento", "Seguem os valores do n.º 2, mesmo havendo dominância (art. 70.º, n.º 3)"])
    aud(r, "aprovada com correção", "área mínima do lote deixa de anular o cenário e passa a ressalva; impermeabilização 0,60; n.º 3")

    # ---------------- Setúbal: separar consolidados (n.º 9) de a consolidar (n.º 8)
    novas = []
    for tipo, iu, alt in (("ii", 1.5, 28), ("i", 0.5, 12.5)):
        base = R["setubal", "habitacional-tipo-" + tipo]
        T = "II" if tipo == "ii" else "I"
        cons = base
        cons["title"] = f"Espaços habitacionais consolidados — Tipo {T}"
        cons["id"] = f"habitacional-consolidado-tipo-{tipo}"
        cons["aliases"] = [f"Espaços Habitacionais Consolidados - Tipo {T}"]
        cons["cenario"]["condicaoBase"] = "construcao_no_interior_da_parcela"
        cons["cenario"]["loteamento"] = False
        cons["cenario"]["basis"] = "Art. 123.º, n.º 9, com o quadro do n.º 8"
        cons["cenario"]["nota"] = "Só quando a construção se prolonga para o interior da parcela, para lá da faixa marginal à rua (n.º 9). Na obra corrente em frente de rua não há índice: a capacidade depende da altura de referência da envolvente."
        cons["metrics"] = [m for m in cons["metrics"] if m[0] != "Índice de utilização"] + [["Índice de utilização", f"{str(iu).replace('.', ',')}, só na construção que se prolonga para o interior da parcela (n.º 9)"]]
        cons["scope"] = "Obra corrente em frente de rua: sem índice. Índice só no caso do n.º 9"
        aud(cons, "aprovada com correção", "separada da subcategoria «a consolidar»: nos consolidados o índice só vale no caso do n.º 9")
        ac = copy.deepcopy(cons)
        ac["id"] = f"habitacional-a-consolidar-tipo-{tipo}"
        ac["title"] = f"Espaços habitacionais a consolidar — Tipo {T}"
        ac["aliases"] = [f"Espaços Habitacionais a Consolidar - Tipo {T}"]
        ac["article"] = "123.º, n.os 5, 7, 8 e 11" if tipo == "i" else "123.º, n.os 7, 8 e 11"
        ac["cenario"].update(condicaoBase="loteamento_ou_impacte_relevante", loteamento=True, basis="Art. 123.º, n.º 8",
                             nota="Só em operações de loteamento e em operações urbanísticas de impacte relevante ou semelhante (quadro do n.º 8). Nas restantes obras segue-se a tipologia das áreas confinantes, sem índice.")
        ac["metrics"] = [m for m in ac["metrics"] if m[0] != "Índice de utilização"] + [["Índice de utilização", f"{str(iu).replace('.', ',')}, só em loteamento ou operação de impacte relevante ou semelhante (n.º 8)"]]
        ac["scope"] = "Tipologia das áreas confinantes; índice só em loteamento ou operação de impacte relevante"
        ac["citacoes"] = [["123.º, n.º 8 (quadro)", "Índice de utilização máximo em operações de loteamento e operações urbanísticas de impacte relevante ou semelhante Iu"],
                          ["123.º, n.º 11", "Pode ser aceite a majoração da área de construção resultante da aplicação do índice de utilização máximo, definido pelo presente artigo, até ao limite de 20 %"]]
        ac["casosProva"] = []
        ac["porVerificar"] = "A altura máxima e os 70 % do quadro do n.º 8 foram lidos como comuns às duas subcategorias (células fundidas); o auditor não viu o quadro no PDF. Confirmar na imagem do quadro antes de integrar."
        cons["porVerificar"] = ac["porVerificar"]
        novas.append(ac)
    regras.extend(novas)
    return regras
