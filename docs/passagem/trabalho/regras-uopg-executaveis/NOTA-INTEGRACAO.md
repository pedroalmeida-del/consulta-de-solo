# Regras executáveis das UOPG · nota de integração (18/12/2026)

Autor: Claude Fable 5.2 (thread «Preparar regras executáveis das UOPG»). Auditor independente: Claude Opus 5.5. Nada foi escrito no repositório nem enviado a entidades. Complementa `/mnt/project-files/uopg-regras/` (679 unidades, sem cálculo) com o que falta para calcular ou para dizer porque não se calcula.

## Ficheiros
| Ficheiro | O que é |
|---|---|
| `uopg-regras-executaveis.json` | 17 regras no formato de `data/aml-pdm-parameter-rules.json`, com os campos novos de `ESQUEMA.md`. Cada uma tem `integrar` (onde entra), `citacoes` literais, `reuniao`, `casosProva` e `auditoria`. Mais 4 regras gerais de reunião em `reuniaoUopg` |
| `uopg-unidades-classificadas.json` | As 679 unidades com `capacidadeDoPredio` e `porta`. Nenhuma tem índice aplicável diretamente ao prédio |
| `textos-legais/seixal/` | Declaração 131/2025/2 completa, art. 30.º consolidado e cronologia dos cinco atos |
| `scripts/` | `regras_manuais.py`, `correcoes_auditoria.py`, `construir.py`, `motor.py` (porta de `lpRuleTheory` com os campos novos), `testar.py` (45 verificações, todas certas), `seixal_131_2025.py` |

Reproduzir: `python3 -I scripts/construir.py /mnt/project-files/uopg-regras . && python3 -I scripts/testar.py .`

## O que cada regra resolve na prova
| Caso | Regra | Resposta que passa a dar |
|---|---|---|
| barreiro-01 | barreiro/uhr | 250 m² de implantação, teto teórico de 500 m², 2 fogos, «se for lote do título de reconversão» |
| barreiro-03 | barreiro/ir-ix | 1 200 m² com os afastamentos (1 440 m² sem geometria); habitação só de vigilância |
| barreiro-04 | barreiro/agricola-florestal | apoio agrícola até 36 m²; habitação 0 (já existia a proibição) |
| barreiro-08 | barreiro/uzh | sem número do prédio; repartição só indicativa; reunião «sim» |
| oeiras-01 | oeiras/porta-ius-global | sem número; reunião «sim» (art. 65.º, n.os 3 a 5) |
| seixal-03 | seixal/uopg-66 | teto de 600 m² «na operação da unidade»; lote de alvará segue o alvará |
| caso real de cliente (Seixal) | seixal/uopg-62 | unidade de execução acima de 5 000 m², cedência por escalão, regras por unidade de execução, reunião «sim» |
| mafra-01, mafra-03 | mafra/consolidado, mafra/estruturar | pisos pelo nível; 360 m² e 4 fogos no nível II, com o aviso do n.º 4 |
| almada-01 | almada/historico-consolidado | reunião «sim» no núcleo histórico, na faixa de 50 m ou sem subzona |
| cascais-01 | cascais/habitacional | valores «se não houver dominância»; reunião «recomendada» |
| setubal-01 | setubal/habitacional-consolidado-tipo-ii | 1 800 m² (2 160 m² com varandas) só no caso do n.º 9; reunião «recomendada» |

## O que o código precisa de ganhar
1. `condicaoBase`: mostrar o número como «se…» e nunca como direito. É o campo que mais casos resolve.
2. `porta`: quando existe, não há cenário do prédio; a ficha mostra `porta.texto` e a reunião sobe. `indicativo.permitido` só é verdadeiro no Barreiro.
3. `implantacaoMax`, `ocupacaoEscaloes`, `fogosMax`, `afastamentos`, `majoracao`: ver `motor.py`.
4. `niveis` de Mafra: o nível já está em `data/subzonas/mafra.geojson`. `subzonas` de Almada: falta copiar `/mnt/project-files/cartografia/dados/almada.geojson` para `data/subzonas/`.
5. Barreiro: mostrar sempre o teto de fogos da ficha (`fogos_lim` em `data/barreiro-uopg.geojson`). Há unidades com limite de 0 fogos.
6. Seixal UOPG 62: ligar as unidades de execução (camada `ue` de `data/subzonas/seixal.geojson`) a `unidadesDeExecucao`.

## Auditoria
Nenhuma regra rejeitada. Uma aprovada sem reservas e as restantes com correções, todas aplicadas em `correcoes_auditoria.py` depois de conferidas no texto. As mais importantes: no Seixal faltavam as unidades de execução já delimitadas da UOPG 62 (índice 0,45 na UE 62.4, alvará 26/2007 nas UE 62.5 e 62.6); em Setúbal o índice vale no interior da parcela nos consolidados e em loteamento nos «a consolidar» (regras separadas); em Almada o limiar de 3 000 m² é do núcleo histórico e estrito; em Cascais a área mínima de 300 m² não anula o cenário; no Barreiro 132 unidades têm teto de fogos que ficava ignorado.

## Por fazer antes de integrar
- **Setúbal, quadro do art. 123.º, n.º 8:** a altura e os 70 % foram lidos como comuns às duas subcategorias. Confirmar na imagem do quadro (`porVerificar`).
- **Mafra-01:** a resposta esperada da prova diz reunião «não»; a regra auditada diz «recomendada». Decidir qual vale e, se for a regra, rever a resposta esperada.
- **Oeiras:** `/mnt/project-files/uopg-regras/oeiras.json` tem «recomendada»; aqui fica «sim», que o auditor considera mais defensável. Alinhar os dois.
- **Barreiro:** as fichas do Anexo I não foram relidas nesta auditoria (vêm das 177 fichas já validadas).
- **19 unidades com base do índice desconhecida** (Seixal UOPG 8 e 44, Setúbal SUOPG 16.3, Alcochete UE1 a UE4, entre outras): podem dar um cenário condicional depois de lidas uma a uma.
- **data/legal-sections/131-2025-934154126.json** do repositório só tem 4 artigos: substituir pelo ficheiro completo. O extrator perde os artigos alterados que vêm dentro de «Artigo 2.º».
- Seixal: proibição de habitação nova em EAF abaixo de 20 000 m² (ver CRONOLOGIA.md).

Nenhuma linha nova para o registo de lacunas.
