# Vigência da legislação e vigilância de alterações — bloco 1 (2026-12-17, Claude Opus 5.5)

Nada foi escrito no repositório. Os ficheiros prontos a copiar estão em `repo/` com o mesmo caminho que terão no repositório.

## O que foi verificado e como
Só o que muda a ficha: os artigos de índices, pisos, densidade, implantação, estacionamento, usos admitidos e as exceções que os alteram.
1. Para os 18 PDM, a versão que a app usa foi comparada com a dinâmica oficial do SNIT (API pública `GetInstrumentsAsync`, 184 planos em vigor, 449 atos).
2. Foram lidos apenas os 33 atos posteriores à versão da app (PDF da DGT). Cada um foi cruzado com os artigos das 256 regras de `data/aml-pdm-parameter-rules.json` e com os artigos citados no `index.html`.
3. Os 11 regulamentos municipais de estacionamento e as medidas preventivas do aeroporto foram conferidos no DR (agente Sonnet; `regulamentos-municipais-vigencia.json`).
4. As conclusões críticas foram revistas por um auditor independente (Opus). O auditor corrigiu o art. 199.º (ver abaixo).

## Resultado
| Estado | Regras (de 256) |
|---|---|
| em vigor, conferido | 230 |
| em vigor, com ressalva a mostrar | 25 (solo urbanizável em 4 concelhos; Almada art. 91.º) |
| suspenso numa parte do território | 1 (Amadora, art. 36.º) |
| alterado, a atualizar | 0 das regras de parâmetros; 3 regimes novos a integrar (abaixo) |

Os 7 concelhos com regras no `index.html` (Lisboa, Cascais, Setúbal, Palmela, Seixal, Barreiro, Montijo) estão na versão mais recente do SNIT, ou os atos posteriores só mudam plantas.

### O que a app deve mudar
1. **Solo urbanizável (art. 199.º do RJIGT) em Alcochete, Almada, Amadora, Barreiro, Montijo, Seixal, Sesimbra e VFX.** O SNIT ainda regista a suspensão automática do DL 117/2024. Depois da Lei 53-A/2025, a suspensão tem de ser decretada pela CCDR. A FAQ da CCDR-LVT (12/11/2026) diz que as normas se mantêm em vigor até esse decreto, e não encontrámos nenhum. A ficha deve aplicar os parâmetros com esta ressalva: «confirmar na câmara se a CCDR-LVT decretou a suspensão». Almada (Decl. 21/2025/2) e Alcochete (Decl. 39/2025/2) publicaram plantas com as áreas excecionadas. O alerta genérico atual da app («Solo urbanizável transitório») passa a ter fonte e texto concretos.
2. **Almada, art. 91.º, n.º 1 (320 m² por lote em urbanizável de baixa densidade).** As medidas preventivas do Aviso 22754/2024/2 deixaram de produzir efeitos a 16/10/2026. O SNIT marca-as como não vigentes e não há prorrogação publicada. O limite de 320 m² volta a aplicar-se. Isto também esclarece o falso «regime restritivo» de Almada.
3. **Amadora, art. 36.º.** Está suspenso no Casal de São Mamede/Fonte Santa desde 2004 (RCM 12/2004) até haver um PP, que não existe. A app não trata esta área. É preciso vetorizar a planta anexa à RCM.
4. **Regimes novos de zonas inundáveis (ARPSI):** Loures, arts. 178.º-A a 178.º-E (Decl. 57/2025/2), e Odivelas, art. 44.º-A e anexo XI (Aviso 3273/2026/2). Integrar na condicionante de cheias.
5. **Mafra, art. 78.º (fogos rurais, Decl. 37/2026/2).** Rever o texto da condicionante de incêndio.
6. **Odivelas, estacionamento:** os valores da app coincidem com o anexo VII corrigido (Aviso 7497/2025/2), que passa a ser citado. Falta o critério alternativo por área média do fogo e a linha da habitação unifamiliar.
7. **Cartografia pontual:** Lisboa (Cabeço da Bola, Hospital Militar da Estrela, São João de Brito), Almada (espaços-canal 2024 e 2026), Cascais (correção de 2024 da qualificação e da RAN) e Loures (Camarate 2024). Conferir se a camada usada já é a corrigida.

## Vigilância legislativa (script)
- `scripts/vigiar-legislacao.mjs`, sem IA e sem dependências (Node 22). Compara o SNIT com `data/legislacao/vigilancia-estado.json`, que guarda o último ato conhecido por plano (184 planos dos 18 concelhos: PDM, PU, PP, MP, PIOT). Lê também os sumários do dia do DR (1.ª e 2.ª séries) e filtra-os pelos 18 municípios e por planos e regulamentos urbanísticos. Assinala atos novos, mudanças de estado (por exemplo, medidas preventivas que caducam), planos novos e planos que saem. Uma falha de rede não conta como alteração.
- `.github/workflows/vigiar-legislacao.yml` corre nos dias úteis às 20:40 UTC. Abre um aviso «Legislação: atos novos a rever» ou comenta o que já está aberto, e nunca repete um ato já comunicado. **Mudança em relação ao pedido:** não fica na Action semanal da cartografia, porque o sumário do DR só mostra o próprio dia. Se fosse semanal, perderia quatro em cada cinco dias. O custo é zero na mesma.
- Teste com 2025–2026: estado gravado com `--ate 2024-12-31` e depois comparado com o SNIT de hoje. Detetou os 34 atos de 2025–2026, todos os que foram lidos à mão (Amadora NP, Alcochete/Almada exceções, Loures 5.ª–7.ª, Mafra 7.ª, Moita, Odivelas, Seixal, revisões de Palmela e Setúbal…). Com `--visto` volta a 0. O filtro do DR foi testado com um sumário de exemplo: apanhou Loures, Almada, Seixal e a RCM do aeroporto e excluiu a Lousã e um concurso de Loures.
- Depois de integrar: `node scripts/vigiar-legislacao.mjs --write`.

## Ficheiros
- `repo/data/legislacao/vigencia-pdm-aml.json`: estado por concelho, versão usada, dinâmica SNIT completa, artigos afetados e fontes.
- `repo/data/legislacao/vigencia-regras-propostas.json`: proposta de `legalStatus` para cada uma das 256 regras (chave: município + id).
- `repo/data/legislacao/vigilancia-estado.json`, `repo/scripts/vigiar-legislacao.mjs`, `repo/.github/workflows/vigiar-legislacao.yml`.
- `regulamentos-municipais-vigencia.json`: os 11 regulamentos municipais (sem alterações posteriores encontradas; 2 inconclusivos).

## Limites
- Os regulamentos municipais da 2.ª série não têm «análise jurídica» no DR. O «sem alterações» baseia-se na página do ato e em pesquisa: é cobertura fraca. A vigilância diária fecha esta lacuna daqui para a frente.
- Montijo: não foi confirmado o texto dos arts. 77.º e 78.º do Edital 242/2018 no PDF do DR (a primeira página mostra outro ato). Portaria 75/2024: falta a análise jurídica. Ficam na fila.
- As alterações antigas de Alcochete (2018, 2020, 2024) foram dadas como incorporadas porque as regras as citam. Não foram relidas artigo a artigo.

## Proposta para o registo de lacunas
Nenhum bloqueio real para já. A confirmação de um decreto da CCDR-LVT ao abrigo do art. 199.º, n.º 7, fica na fila. Passa a lacuna só se a pesquisa no DR por emitente (CCDR-LVT, 2025–2026) e o sítio da CCDR não forem conclusivos. Nesse caso, o que o utilizador teria de fazer seria pedir à CCDR-LVT a lista de suspensões decretadas.
