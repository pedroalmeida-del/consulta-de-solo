# Recolha de documentação pública · resultado (2026-12-16)

Sem contacto com entidades, sem custos, sem alterações ao repositório. Ficheiros em `ficheiros/` (9,4 GB), índices em `integracao/`, instruções para o Codex em `integracao/NOTA-INTEGRACAO.md`.

## O que foi obtido

| Tema | Resultado | Onde |
|---|---|---|
| Lista oficial de planos (DGT/SNIT) | 283 instrumentos nos 18 concelhos. 183 PDM, PU e PP em vigor, todos ligados aos 183 candidatos do repositório. Inclui medidas preventivas do novo aeroporto, POC, planos de áreas protegidas, PROT, PGRI, Rede Natura. | `integracao/aml-snit-instruments.json` |
| Diplomas dos planos | 686 PDF (publicação, alterações, retificações, suspensões) | `ficheiros/snit/diploma/` |
| Plantas e legendas dos planos em vigor | 2320 imagens (ordenamento, condicionantes, implantação, depósitos) | `ficheiros/snit/planta*/`, `legenda/` |
| Vetores depositados na DGT | 142 ZIP | `ficheiros/snit/vetorial/` |
| REN vetorial | 12 concelhos: Almada, Cascais, Lisboa, Mafra, Moita, Odivelas, Oeiras, Palmela, Seixal, Setúbal (parcial), Sintra, Vila Franca de Xira | `ficheiros/srup/` |
| RAN vetorial | 16 concelhos (todos menos Lisboa e Amadora) | `ficheiros/srup/` |
| Diário da República | 449 atos por concelho, 396 novos: ARU (17 concelhos), taxas, medidas preventivas, REN, unidades de execução | `integracao/aml-document-library-dr.json` |
| Palmela, 11 alvarás com dúvidas | 111 PDF, 82 sem referência no repositório | `ficheiros/palmela/` |
| Sesimbra, editais 35, 36 e 37/2025 | 3 PDF | `ficheiros/sesimbra/` |

Lisboa e Oeiras: os sites municipais recusam acesso automático (Lisboa com verificação anti-robô, Oeiras com erro 517). Não foi contornado. Os planos, diplomas e plantas dos dois concelhos vieram da DGT: Lisboa 1 PDM, 9 PU, 26 PP; Oeiras 1 PDM, 4 PU, 16 PP.

## O que não existe publicamente (candidatos a pedido)

1. **REN de Alcochete e Montijo.** Sem registo no SNIT nem vetor na DGT. Coincide com os pareceres da CCDR já no repositório.
2. **REN do Barreiro.** A DGT só regista a RCM 116/97, sem planta nem vetor.
3. **REN de Amadora, Loures e Sesimbra em vetor.** Só existem plantas em imagem.
4. **Sesimbra, anexos do edital 35/2025** (planta 0.1 e extratos 1 a 4 das áreas urbanizáveis excecionadas da suspensão do art. 199.º). Não estão no PDF, nem no depósito da DGT, nem apareceram no Diário da República. O mesmo para os editais 36 e 37.
5. **Palmela.** 2.ª alteração do alvará 252; planta da 1.ª alteração do 209; planta de 1992 e plantas das alterações 1 a 8 do 175; versão consolidada do 247.
6. **Seixal, processo 30A82.** O SIG municipal não tem anexos nem campos de documento em nenhuma camada de loteamentos.
7. **82 atos de REN em PDF na DGT** (pasta devolve 401). Não é lacuna real: os atos estão identificados e publicados no Diário da República.

## Por fazer com acesso público (não pede nada a ninguém)

- Sites municipais de Mafra, Moita, Loures, Cascais, Sintra, Amadora, Barreiro, Alcochete, Montijo e Vila Franca de Xira: a rede só ficou aberta a meio; não foram percorridos para ARU, taxas e unidades de execução além do que o Diário da República deu.
- Pesquisas no Diário da República só leram os primeiros 25 resultados. ARU de Lisboa deu zero e deve ser repetida com outros termos.
- Fontes nacionais não percorridas: APA (zonas inundáveis), ICNF, Património Cultural (zonas de proteção), mapas de ruído, Seveso, PROT-AML em texto integral.
- Palmela: o padrão de nomes que revelou plantas antigas pode ser aplicado aos restantes 262 alvarás.
- Leitura do conteúdo: nada do que foi descarregado foi lido nem interpretado. Só se confirmou tipo de ficheiro e sha256.

## Segunda passagem (2026-12-17)
Ver a secção final de `integracao/NOTA-INTEGRACAO.md`: 343 PDF de 8 câmaras, servidões nacionais por concelho, DGPC (património classificado e ZEP), APA (ARPSI, Seveso), reteste das 235 ligações e serviços SIG. Lacunas registadas como não encontradas nas fontes consultadas.
