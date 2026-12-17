# Evidência disponível nos 18 municípios da AML

Nenhum concelho tem validação integral demonstrada. Não existe uma lista exaustiva de documentos, alterações, condicionantes e títulos aplicáveis a todos os prédios. As contagens abaixo medem tarefas distintas e não se somam numa percentagem de confiança.

| Município | Ligações | Publicação identificada | Por validar | Arquivo e procedimentos | CRUS com referência | Só enquadramento | Lacunas DGT |
|---|---:|---:|---:|---:|---:|---:|---|
| Alcochete | 85 | 22 | 38 | 25 | 30/30 | 0 | REN |
| Almada | 345 | 33 | 305 | 7 | 33/34 | 1 | — |
| Amadora | 116 | 15 | 98 | 3 | 7/7 | 0 | REN, RAN |
| Barreiro | 56 | 14 | 40 | 2 | 12/13 | 4 | REN |
| Cascais | 381 | 52 | 300 | 29 | 24/25 | 12 | — |
| Lisboa | 589 | 63 | 396 | 130 | 18/19 | 4 | REN linear, RAN |
| Loures | 290 | 37 | 223 | 30 | 52/52 | 4 | REN |
| Mafra | 73 | 37 | 13 | 23 | 17/17 | 0 | — |
| Moita | 94 | 13 | 72 | 9 | 24/25 | 0 | — |
| Montijo | 110 | 16 | 88 | 6 | 19/21 | 9 | REN |
| Odivelas | 269 | 29 | 214 | 26 | 16/16 | 0 | — |
| Oeiras | 90 | 41 | 36 | 13 | 24/24 | 0 | — |
| Palmela | 162 | 42 | 105 | 15 | 49/49 | 24 | REN linear |
| Seixal | 288 | 40 | 238 | 10 | 15/15 | 11 | — |
| Sesimbra | 170 | 39 | 128 | 3 | 13/14 | 13 | REN |
| Setúbal | 329 | 35 | 287 | 7 | 38/39 | 17 | REN linear |
| Sintra | 80 | 42 | 23 | 15 | 20/20 | 0 | REN linear |
| Vila Franca de Xira | 146 | 18 | 114 | 14 | 33/33 | 0 | REN linear |
| **AML** | 3673 | 588 | 2718 | 367 | 444/453 | 99 |  |

## Acesso técnico das ligações por validar

| Município | Por validar | PDF identificado | Página HTML obtida | Outra resposta | Falha registada | Sem verificação |
|---|---:|---:|---:|---:|---:|---:|
| Alcochete | 38 | 26 | 12 | 0 | 0 | 0 |
| Almada | 305 | 282 | 22 | 0 | 1 | 0 |
| Amadora | 98 | 88 | 10 | 0 | 0 | 0 |
| Barreiro | 40 | 34 | 5 | 0 | 1 | 0 |
| Cascais | 300 | 190 | 105 | 0 | 5 | 0 |
| Lisboa | 396 | 1 | 0 | 0 | 392 | 3 |
| Loures | 223 | 209 | 8 | 4 | 2 | 0 |
| Mafra | 13 | 2 | 11 | 0 | 0 | 0 |
| Moita | 72 | 56 | 3 | 13 | 0 | 0 |
| Montijo | 88 | 80 | 5 | 0 | 3 | 0 |
| Odivelas | 214 | 181 | 29 | 0 | 3 | 1 |
| Oeiras | 36 | 1 | 6 | 0 | 26 | 3 |
| Palmela | 105 | 90 | 15 | 0 | 0 | 0 |
| Seixal | 238 | 227 | 11 | 0 | 0 | 0 |
| Sesimbra | 128 | 116 | 8 | 1 | 2 | 1 |
| Setúbal | 287 | 270 | 7 | 9 | 0 | 1 |
| Sintra | 23 | 11 | 9 | 0 | 1 | 2 |
| Vila Franca de Xira | 114 | 81 | 33 | 0 | 0 | 0 |
| **AML** | 2718 | 1945 | 299 | 27 | 436 | 11 |

A tabela cruza os endereços da biblioteca com a [verificação técnica de 2026-12-15](../data/aml-document-access-verification.json) e com as provas de acesso da própria biblioteca. O endereço é comparado sem o fragmento que indica uma página ou secção. Para cada ligação conta a prova direta de acesso registada na biblioteca, quando disponível, ou o resultado da verificação em lote.

- **PDF identificado** indica uma assinatura de ficheiro reconhecida ou um PDF comparado integralmente por SHA-256. **Página HTML obtida** indica que o servidor devolveu HTML. **Outra resposta** inclui formatos como ZIP, TIFF ou DWF e respostas cujo formato continua por confirmar. A resposta técnica deixa por verificar o conteúdo, a versão e a vigência.

- **Falha registada** significa que a tentativa devolveu um erro HTTP ou de rede. **Sem verificação** significa que não há resultado técnico registado para aquela ligação. A falha de uma ligação deixa em aberto o acesso por outras fontes oficiais.

## Como ler o balanço

- A biblioteca conta cada URL uma vez por concelho. Em Loures e na Amadora, 119 pares de PDF com e sem www foram agrupados após comparação integral por SHA-256. Ligações distintas podem remeter para o mesmo documento. Uma publicação identificada pode ter alterações posteriores ou abranger apenas parte de uma norma. O arquivo inclui procedimentos, referências históricas e revogações.
- A fração CRUS indica as combinações de classificação, categoria, designação e versão observadas com referência no motor da aplicação. Os casos de mero enquadramento já estão incluídos no numerador. A fração não mede percentagem do território, precisão jurídica ou edificabilidade.
- A coluna de lacunas apresenta as ausências conhecidas nos inventários vetoriais consultados da Reserva Ecológica Nacional (REN) e da Reserva Agrícola Nacional (RAN). Um travessão significa apenas que não foi identificada essa lacuna. A presença de um registo não prova cobertura integral.
- Há um [ponto CRUS real verificado por concelho](../data/aml-interpretation-review.json), com última conferência registada em 2026-12-16. Continuam por validar a incidência por perímetro, os regimes especiais, os alvarás e aditamentos por lote, as exceções e a capacidade física efetiva.

## Combinações sem referência específica

- Almada · Indefinida (1997-01-14)
- Barreiro · Rio Tejo (1994-05-04)
- Cascais · Indefinido (2023-10-20)
- Lisboa · Estuário (2020-10-16)
- Moita · Espaço não qualificado funcionalmente pelo PDM (2025-04-14)
- Montijo · Indefinida (1997-02-01)
- Montijo · Área de instalação portuária - Particular (1997-02-01)
- Sesimbra · Indefinida (1998-02-02)
- Setúbal · Espaço não qualificado funcionalmente pelo PDM (2025-01-28)

A designação pode ser indeterminada na própria fonte. Confirmar a carta e o regime aplicável antes de introduzir qualquer parâmetro.

## Reprodução

Na raiz do projeto, executar `node scripts/estado-aml.mjs` para conferir este ficheiro. A opção `--write-report` atualiza só este balanço. A opção `--write` atualiza também os índices da aplicação. As verificações externas são separadas em [RAN](../scripts/audit-ran-aml.mjs) e [REN](../scripts/audit-ren-aml.mjs).
