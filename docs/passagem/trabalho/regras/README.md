# Tabela de regras dos PDM da AML · estado em 2026-12-16 (PAUSADO a pedido de PA, por consumo)

## O que está aqui
- `municipios/<slug>.json`: um ficheiro por concelho, 17 de 18. FALTA LOURES (a extração foi interrompida; nada gravado).
- `esquema-e-instrucoes.md`: esquema do JSON e regras seguidas na extração.

Cada ficheiro tem: versão do regulamento usada, regras por classe/categoria de solo ligadas às designações CRUS, parâmetros com artigo e citação literal, estacionamento por uso, cedências, UOPG, dúvidas (com leituras possíveis e como resolver) e `cruzamento_repo` (o que existia no repositório, o que foi confirmado, corrigido e acrescentado, e código que nunca corre).

## Como foi feito
Partiu-se do texto dos regulamentos já guardado em `data/legal-sections/` do repositório e cruzou-se com `data/aml-pdm-parameter-rules.json` e com as regras embutidas em `index.html`. Só se foi ao Diário da República (PDF) ou ao site da câmara para quadros/anexos em falta. O repositório não foi alterado (turno de escrita do Codex).

## Estado por concelho
| Concelho | Regras | Estac. | Versão do texto |
|---|---:|---:|---|
| Alcochete | 53 | 10 | 1997 + avisos 2018/2020/2024 integrados; artigos de 1997 por confirmar |
| Almada | 29 | 19 | republicação 2021; medidas preventivas de 2024 com prazo/prorrogação por confirmar |
| Amadora | 15 | 20 | 1994; Aviso 7056/2018 sem texto publicado; 14 regras por confirmar |
| Barreiro | 13 | 13 | republicação 2024; Anexo I (177 fichas UOPG) extraído por programa, ~25 conferidas à mão |
| Cascais | 30 | 25 | republicação 2023; Aviso 15687/2024 não lido |
| Lisboa | 22 | 27 | republicação 2020; anexos de estacionamento só da publicação de 2012 |
| Mafra | 43 | 17 | 2023; Retificação 418/2023 e Declaração 37/2026 não lidas |
| Moita | 28 | 6 | republicação 2025 |
| Montijo | 49 | 15 | 1997 + Aviso 1076/2015; alteração de 2026 (arts. 11.º e 18.º) não lida |
| Odivelas | 18 | 19 | 2024, conferido com consolidado municipal de fev. 2026 |
| Oeiras | 27 | 10 | 2022; faltam art. 60.º e Sub-UOPG 11 |
| Palmela | 49 | 12 | revisão 2026 |
| Seixal | 20 | 12 | 2015, conferido com consolidado municipal de jun. 2025 |
| Sesimbra | 38 | 9 | republicação 2023 |
| Setúbal | 45 | 18 | republicação 2026; Anexo 5 (fichas UOPG) em falta |
| Sintra | 27 | 1 | texto de fev. 2020; Declaração 99/2020 e Aviso 21777/2021 NÃO lidos: nenhuma regra confirmada |
| Vila Franca de Xira | 37 | 19 | republicação 2024 |
| Loures | – | – | por fazer |

## Achados que mudam a ficha (a confirmar na revisão)
- Em muitos PDM o índice só vale para loteamento/PP; em parcela isolada a regra é morfológica (média/moda da frente) e não há m² nem fogos calculáveis sem a câmara (Lisboa A/B/C, Amadora, Alcochete UC, VFX urbanizado, Odivelas, Oeiras, Seixal residencial urbanizado, Sintra, Moita por esclarecer).
- Vários PDM não fixam número de fogos (Lisboa, Cascais, Sintra, Oeiras).
- A designação CRUS não traz a subzona de que o número depende (Sesimbra Uxx/Hx, Mafra nível do núcleo, Montijo nível I–V, Seixal ER/EAE 1-2-3, Amadora UOP, Almada UNOP, Alcochete UE1–UE6): é precisa a planta municipal.
- Palmela: a app mostra área × índice, mas o direito do proprietário é 0,43 m²/m² por perequação (arts. 145.º–147.º).
- Alcochete: a RCM 141/97 excluiu de ratificação UE2, UI1 e parte do UE3; o repositório não o regista.
- Solo "urbanizável" de PDM antigos (Montijo, Barreiro, Amadora, Alcochete, Seixal): aplicabilidade atual por confirmar (art. 199.º RJIGT).

## Erros/lacunas no repositório (não corrigidos; para o Codex)
- Código que nunca corre: `lpMoitaRule` e `lpSintraBox` (index.html:2582 devolve antes; as regras de Sintra chegam à ficha pelo JSON), `lpBarreiroRule` (devolve null nas 13 designações), ramos ER/EAE de `lpSeixalRule`, regras h1–h4/t/i de Sesimbra e estacionamento H3/H4 (aliases não coincidem com CRUS), 5 regras de UOPG de Oeiras, exclusão AUGI/U15 de VFX (index.html:7335).
- `data/legal-sections` incompletos: Moita (arts. 10, 14, 29–31, 58, 66), Sesimbra (19 artigos), VFX (1, 3, 102, 102-A, anexos), Odivelas (44.º-A, anexos), Oeiras (60.º), Barreiro (Anexo I), Seixal 131-2025 truncado, Amadora (arts. 41–53 na redação de 1994), vários quadros. `1076-2015` é do Montijo, não do Seixal.
- Estacionamento: Odivelas aplica sempre 20 % público (é 22 %/30 %); Mafra mostra rácios de serviços para comércio; Almada cita artigos errados (index.html:7651); Amadora só cobre habitação.
Os detalhes estão em `cruzamento_repo` e `duvidas` de cada ficheiro.

## O que falta (por ordem)
1. Loures.
2. Revisão independente (auditor diferente do autor) das regras críticas; ainda NÃO feita. Tratar os ficheiros como rascunho não auditado.
3. Uniformizar pequenas diferenças de formato entre ficheiros (ex.: Lisboa usa objeto por zona em `estacionamento[].lugares`) e juntar num único JSON.
4. Gerar a versão no formato de `data/aml-pdm-parameter-rules.json` (campos `municipio,id,title,article,aliases,metrics,scope,conditions,source,sourceDate,legalStatus,automaticCapacity`) com nota de integração para o Codex.
5. Ler os atos em falta indicados na tabela quando a recolha documental terminar.

Nota de método: as páginas `diariodarepublica.pt/dr/detalhe` exigem JavaScript; usaram-se os PDF de `files.diariodarepublica.pt`. No caso de Alcochete os avisos foram lidos pelo serviço de dados do próprio site do DR (`/tmp/regras-work/dl/drfetch.sh`, no contentor desta conversa).
