# Triagem da documentação recolhida (2026-12-17)

Critério: só interessa o que muda a resposta de uma das 7 perguntas da ficha. Contagens de `integracao/aml-document-library-*.json` (5297 registos).

| Tipo (registos) | Pergunta que responde | Decisão |
|---|---|---|
| PDM e plantas (1323) e PP (1209) | classe do solo, regras, planos | Já alimentam a ficha; a lacuna é de cartografia/subzonas, não de documentos. |
| Estacionamento (90) + RMUE/regulamento de urbanização e edificação (≈235) | estacionamento, capacidade | **Extrair já**: dotações mínimas de lugares por uso/tipologia (tabelas em anexo ao RMUE). Os regulamentos de zonas de estacionamento tarifado (Amadora, Cascais) não interessam. |
| Loteamento (264) + DR loteamentos | loteamentos | Feito em parte: ver `loteamentos/`. |
| Medidas preventivas / suspensões (97) | condicionantes, planos | **Extrair**: área, prazo e se ainda vigora (caducam em 2+1 anos). Basta lista com vigência. |
| Condicionantes/servidões/REN/RAN (557) | condicionantes | Já em vetores SRUP; os atos só servem de fonte citada. |
| UE / unidades de execução (129) e plano de pormenor | regras, capacidade | Só relevantes onde delimitam área com parâmetros próprios; extrair delimitação + parâmetros. |
| ARU/ORU (147+85+58) | condicionantes (benefícios, reabilitação), documentos a pedir | Só a delimitação (polígono ou lista de freguesias/ruas). O texto dos programas de apoio **ignorar**. |
| Taxas (79+3), Tarifas | nenhuma das 7 | **Ignorar** (fora do âmbito da ficha). |
| Património, Seveso, cheias | condicionantes | Dados vetoriais DGT/APA/SRUP bastam; PDFs só como fonte. |

Próximo bloco proposto (ainda não feito): script que extrai texto dos RMUE/PDM de cada concelho e procura tabelas de estacionamento; depois lista de medidas preventivas em vigor.
