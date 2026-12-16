# Evidência disponível nos 18 municípios da AML

Nenhum concelho tem validação integral demonstrada. Não existe uma lista exaustiva de documentos, alterações, condicionantes e títulos aplicáveis a todos os prédios. As contagens abaixo medem tarefas distintas e não se somam numa percentagem de confiança.

| Município | Ligações | Publicação identificada | Por validar | Arquivo e procedimentos | CRUS com referência | Só enquadramento | Lacunas DGT |
|---|---:|---:|---:|---:|---:|---:|---|
| Alcochete | 70 | 9 | 38 | 23 | 30/30 | 0 | REN |
| Almada | 314 | 7 | 305 | 2 | 33/34 | 1 | — |
| Amadora | 112 | 5 | 106 | 1 | 7/7 | 0 | REN, RAN |
| Barreiro | 43 | 1 | 41 | 1 | 12/13 | 4 | REN |
| Cascais | 337 | 21 | 300 | 16 | 24/25 | 12 | — |
| Lisboa | 571 | 40 | 413 | 118 | 18/19 | 4 | REN linear, RAN |
| Loures | 236 | 9 | 223 | 4 | 52/52 | 4 | REN |
| Mafra | 34 | 7 | 13 | 14 | 17/17 | 0 | — |
| Moita | 83 | 5 | 72 | 6 | 24/25 | 0 | — |
| Montijo | 97 | 4 | 89 | 4 | 19/21 | 9 | REN |
| Odivelas | 222 | 7 | 212 | 3 | 16/16 | 0 | — |
| Oeiras | 68 | 16 | 42 | 10 | 24/24 | 0 | — |
| Palmela | 134 | 22 | 105 | 7 | 49/49 | 24 | REN linear |
| Seixal | 263 | 19 | 241 | 3 | 15/15 | 14 | — |
| Sesimbra | 147 | 3 | 142 | 2 | 13/14 | 13 | REN |
| Setúbal | 300 | 8 | 290 | 2 | 38/39 | 17 | REN linear |
| Sintra | 46 | 21 | 23 | 2 | 20/20 | 0 | REN linear |
| Vila Franca de Xira | 122 | 4 | 115 | 3 | 33/33 | 0 | REN linear |
| **AML** | 3199 | 208 | 2770 | 221 | 444/453 | 102 |  |

## Como ler o balanço

- A biblioteca conta cada URL uma vez por concelho. Em Loures e na Amadora, 112 pares de PDF com e sem www foram agrupados após comparação integral por SHA-256. Ligações distintas podem remeter para o mesmo documento. Uma publicação identificada pode ter alterações posteriores ou abranger apenas parte de uma norma. O arquivo inclui procedimentos, referências históricas e revogações.
- A fração CRUS indica as combinações de classificação, categoria, designação e versão observadas com referência no motor da aplicação. Os casos de mero enquadramento já estão incluídos no numerador. A fração não mede percentagem do território, precisão jurídica ou edificabilidade.
- A coluna de lacunas apresenta as ausências conhecidas nos inventários vetoriais consultados da Reserva Ecológica Nacional (REN) e da Reserva Agrícola Nacional (RAN). Um travessão significa apenas que não foi identificada essa lacuna. A presença de um registo não prova cobertura integral.
- Há um [ponto CRUS real verificado por concelho](../data/aml-interpretation-review.json), com última conferência registada em 2026-12-15. Continuam por validar a incidência por perímetro, os regimes especiais, os alvarás e aditamentos por lote, as exceções e a capacidade física efetiva.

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

Na raiz do projeto, executar `node scripts/estado-aml.mjs` para conferir este ficheiro ou usar `--write` para o atualizar após rever os dados. As verificações externas são separadas em [RAN](../scripts/audit-ran-aml.mjs) e [REN](../scripts/audit-ren-aml.mjs).
