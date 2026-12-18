# Regras das UOPG e unidades de execução nos 18 PDM · nota de integração (17-18/12/2026)

Autor: Claude Opus 5.5 (thread de comparação com um caso real), com 5 agentes de extração em Sonnet e 1 auditor independente em Opus. Nada foi escrito no repositório e nada foi enviado a entidades. Origem: um caso real do Seixal (UOPG 62; material de cliente não incluído). Cerca de 70 % do que a câmara disse numa reunião estava nos termos de referência da UOPG.

## Ficheiros
| Ficheiro | O que é |
|---|---|
| `ESQUEMA.md` | Formato por unidade: execução, limiares de área, parâmetros (índices, alturas, pisos, fogos, afastamentos), cedências e alternativas, encargos, estudos, nível de reunião, documentos, citações literais |
| `<municipio>.json` (18) | 679 unidades. `regras_comuns` inclui os artigos que mandam seguir a envolvente (`tipo: envolvente`) |
| `prova-uopg.json` | Terrenos da prova que caem em UOPG, onde há geometria (Seixal, Alcochete, Loures, Odivelas, Barreiro) |
| `fontes/` | Textos-fonte (artigos com UOPG; anexos do Seixal e de Odivelas) |
| `scripts/` | `fontes.py`, `uopg_prova.py`, `barreiro.py` (conversão das 177 fichas validadas), `correcoes_auditoria.py` (idempotente) |

## Números (depois da auditoria)
| Município | Unidades | Sim | Recomendada | Não |
|---|---|---|---|---|
| alcochete | 12 | 2 | 10 | 0 |
| almada | 14 | 5 | 4 | 5 |
| amadora | 6 | 2 | 4 | 0 |
| barreiro | 177 | 0 | 171 | 6 |
| cascais | 45 | 29 | 15 | 1 |
| lisboa | 9 | 0 | 9 | 0 |
| loures | 29 | 0 | 29 | 0 |
| mafra | 34 | 0 | 34 | 0 |
| moita | 6 | 6 | 0 | 0 |
| montijo | 13 | 0 | 13 | 0 |
| odivelas | 17 | 2 | 15 | 0 |
| oeiras | 18 | 13 | 5 | 0 |
| palmela | 11 | 2 | 9 | 0 |
| seixal | 103 | 60 | 43 | 0 |
| sesimbra | 19 | 2 | 15 | 2 |
| setubal | 73 | 18 | 22 | 33 |
| sintra | 13 | 0 | 13 | 0 |
| vila-franca-de-xira | 80 | 28 | 51 | 1 |
| **total** | **679** | **169** | **462** | **48** |

## Auditoria (Opus, independente)
- **Não há regras inventadas.** Valores errados: 0 % no Seixal, Loures, Alcochete, Cascais, VFX e Odivelas. Omissões que mudam o sentido: Seixal ~5 %, Cascais < 5 %, VFX ~5 %, Odivelas ~10 %, Alcochete ~15 %.
- **Nível de reunião incoerente entre agentes.** Corrigido com uma regra única (em `regra_nivel` de cada JSON): «sim» só com citação de precedência («precedida de», «obrigatoriamente», «dependem da prévia», «proibidas até», «só após»), medidas preventivas ou limiar que impõe UE, sem regime transitório. Resultado: Loures (art. 185.º, n.º 2), Odivelas, Mafra e Palmela passam a «recomendada». Barreiro: «gestão através de PP» designa o instrumento, não proíbe licenciar, por isso também passa a «recomendada». Valor original guardado em `nivel_original`.
- **Barreiro:** o script perdia a ocupação (p %), os habitantes, a densidade do quadro e os pisos, e tratava o comércio como cedência. Corrigido e reconvertido.
- **Seixal:** n.º 11 sem «laterais»; base do «sim» é o art. 44.º, n.º 2; os 2000 m² só valem havendo compensação em espécie (n.os 14-18; sem ela aplica-se o art. 77.º); UE 13.3 corrigida. Já aplicado.
- **Caso do Seixal:** «13 m é teto, a envolvente manda» está bem fundamentado; «reunião devia ser Sim» está certo; «70 % apoiado no art. 13.º, n.º 2» era exagero (retirado); «2000 m² = 40 % da câmara» é coincidência plausível, não facto (reformulado).

## Por corrigir antes de integrar (fila)
1. **Avaliar o nível por parcela, não por unidade.** Loures art. 61.º, n.º 3: «sim» nas áreas a reestruturar ou colmatar sem as exceções dos n.os 4-6. Juntar ao motor de reunião um validador: «sim» ⇒ `obrigatorio_antes_de_edificar = true` + citação de precedência.
2. **Setúbal:** o Anexo 5 não está em `fontes/` (o PDF do DR tem mais de 10 MB). Extraí-lo e voltar a auditar a SUOPG 16.9 (altura de 19 m sem citação, ref sem artigo).
3. **Alcochete:** confirmar no DR se a RCM 141/97 ratificou o UE2 (art. 41.º) e a UI1. UE5: juntar as condições do art. 43.º, n.º 3 b) e n.º 4 a). UE2: «área utilizável 40 %» não é índice de ocupação.
4. **Pontuais:** Cascais art. 63.º, n.º 4 b) e o rótulo «limiar_area» errado; VFX 111.º, n.º 12 b) ii) e 52.º, n.º 1 c); Odivelas UOPG 04 alíneas a)-b) e a condição do 26.º, n.º 5 c).
5. **Tabelas perdidas** pelo extrator do repositório (marcador «ver documento original»): Lisboa art. 88.º (cedências), Montijo arts. 11.º e 23.º, Loures Anexo V. Criar um verificador que deteta o marcador e vai ao PDF (`dre.pt/application/conteudo/<id>` serve o PDF integral).
6. Na app, mostrar sempre a `condicao` de cada valor. Não usar índices com `base: n/d` nem índices globais da UOPG (Oeiras art. 65.º, n.º 3: IUS global, não confere direitos) para calcular a capacidade de um prédio.

## Integração na app (para o thread com o turno)
1. Bloco «O que o PDM diz para esta zona», a partir de `<municipio>.json`, para a unidade intersetada (geometria: Seixal, Alcochete, Loures, Odivelas, Barreiro; nos restantes, pedir a geometria ou indicar a unidade por nome).
2. **Envolvente** (ver `ENVOLVENTE.md` do caso de cliente, não incluído; a regra está resumida nesta nota): onde `regras_comuns` tem `tipo: envolvente`, a capacidade passa a ter dois cenários, provável (envolvente) e teto do PDM, mais uma resposta de tipologia provável. Regras objetivas: Cascais 63.º (moda de pisos da frente), VFX 52.º (média das cérceas da frente), Lisboa 42.º, n.º 7 (moradias mantêm altura e tipologia dominantes), Mafra 46.º/48.º (cércea dominante + teto por nível do núcleo).
3. Critérios de reunião novos em material do caso de cliente, não incluído.

## Atualização 18/12/2026 (madrugada)
- **Feito:** Anexo 5 de Setúbal extraído (`fontes/setubal-anexo-5.txt`); SUOPG 16.1, 16.9 e 16.23 corrigidas. Alcochete: a RCM 141/97 **excluiu de ratificação** a UE2, a UI1 e o art. 41.º (e a faixa do UE3 a norte da EN 119): UE2 e UI1 passam a «recomendada» (`excluido_de_ratificacao`); falta ver se alterações posteriores (ex.: Aviso 15747/2024/2) os reintroduziram. Tabelas recuperadas em `fontes/tabelas-{lisboa,montijo,loures}.md`: Lisboa art. 88.º (30 ou 50 m² por 100 m² de superfície de pavimento), Montijo arts. 11.º, 23.º, 84.º e 85.º (lidas na imagem), Loures Anexo V (cedências por uso). Correções pontuais de Cascais, VFX e Odivelas aplicadas.
- **Envolvente noutros concelhos:** `envolvente/TESTE-FONTES.md`. O OSM não tem pisos (13 em 546 edifícios). A implantação e a ocupação dão só a tipologia provável. Para os pisos são precisos o INE BGRI 2021 (bloqueado a partir do servidor; testar no navegador) ou o LiDAR da DGT (exige conta do utilizador).
- **Pendente:** verificador do marcador «ver documento original»; artigo dispensado na SUOPG 16.9 de Setúbal; tabelas de Lisboa fora das UOPG (Svp, logradouros).
