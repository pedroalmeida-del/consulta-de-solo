# Seixal · atos que alteraram o regulamento do PDM (lidos no diploma primário em 18/12/2026)

| Data | Ato | O que muda no regulamento | Fonte |
|---|---|---|---|
| 04/03/2015 | Aviso 2388/2015 (1.ª revisão) | Texto base | https://diariodarepublica.pt/dr/detalhe/aviso/2388-2015-66657805 |
| 05/07/2018 | Aviso 9183/2018 (1.ª correção material) | Art. 4.º, n.º 2 (PP de Chave de Valadares e da Quinta das Flores); art. 5.º, c) (acrescenta «piscinas» às exclusões); art. 23.º, n.os 4 e 6; art. 38.º, n.º 1; art. 48.º, n.º 2, b) («afastamentos e tardoz»); art. 84.º, n.º 1 (UOPG 63); Anexo I: UOPG 3, 9, 16, 31, 32, 12, 15, 24, 30, 56, 57, 68, 69, UOPG 33 n.º 12, UOPG 62 («tardoz de 5 metros»; «parcela edificável de 2000 m2»), UOPG 64 n.os 3 (ER3) e 6 | https://snit-mais.dgterritorio.gov.pt/SNIT/Diplomas/AVISO%209183_2018.pdf |
| 30/06/2021 | Aviso 12219/2021 (2.ª correção material) | Só a planta de ordenamento (parcela no Parque das Paivas, de EV para EUE1) | https://snit-mais.dgterritorio.gov.pt/SNIT/Diplomas/AVISO%2012219_2021.pdf |
| 20/08/2024 | Declaração 58/2024/2 (1.ª alteração por adaptação), retificada pela Declaração de Retificação 760/2024/2 | Art. 6.º (lista de servidões) e planta de condicionantes | https://snit-mais.dgterritorio.gov.pt/SNIT/Diplomas/DECL%2058_2024_2.pdf |
| 04/09/2025 | Declaração 131/2025/2 (2.ª alteração por adaptação; PGRI e PROF) | Arts. 4.º, 15.º, 23.º, 27.º, 29.º, 30.º (só o n.º 2), 35.º e 37.º; adita o art. 16.º-A e o Anexo IV; no Anexo I acrescenta um número sobre as ARPSI às UOPG 19, 20, 29, 34, 41, 44, 46, 47, 61, 62, 63, 64 e 65 e renumera os seguintes | https://diariodarepublica.pt/dr/detalhe/declaracao/131-2025-934154126 |

## O que isto muda para a app
- **Art. 30.º:** só o n.º 2 mudou (relatório ambiental nas Áreas Vitais). Os parâmetros do n.º 7 (índice 0,10; 8 m; habitação do agricultor até 250 m² em parcela de 20 000 m²) e as condições dos n.os 8 e 9 mantêm-se. A proibição de habitação abaixo de 20 000 m² em EAF pode ser proposta com o texto de 2015. Texto consolidado em `art-30-consolidado.json`.
- **data/legal-sections/131-2025-934154126.json do repositório está incompleto:** só tem os arts. 1.º, 2.º, 16.º-A e 3.º do ato. Faltam as redações novas dos arts. 4.º, 15.º, 23.º, 27.º, 29.º, 30.º, 35.º e 37.º. O ficheiro completo está em `131-2025-934154126.completo.json` (extraído do PDF oficial; `scripts/seixal_131_2025.py`).
- **Anexo I, UOPG 62:** a numeração em vigor é a do regulamento consolidado da câmara (junho de 2025), que já inclui a renumeração: unidade de execução para parcelas de 5 000 m² ou mais no n.º 13, compensação em espécie no n.º 18, escalões de cedência no n.º 26, ruído nos n.os 36 e 37. Quem citar pelo texto de 2015 erra por um número a partir do n.º 12.
- **Regulamento consolidado da câmara:** confere com os atos acima nos pontos verificados (UOPG 62 n.os 11, 12, 13, 18, 19 e 26; UOPG 66).

## Proibição em EAF (auditor, 18/12/2026)
O art. 30.º, n.º 7, c) pode ser tratado como proibição de **construção nova** de habitação em prédio com menos de 20 000 m²: a exceção só cobre a legalização de construções que já existiam à data do PROT-AML (RCM 68/2002). O texto para a ficha tem de dizer três coisas: só habitação do agricultor (n.º 1), o requerente tem de provar a atividade (n.º 8) e o teto é de 250 m² de área de construção.
