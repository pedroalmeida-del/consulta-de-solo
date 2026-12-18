# Compatibilidade entre plataformas e modelos

O projeto foi construído principalmente com Claude Code (Fable 5.2, Opus 5.5, Sonnet 5.5) e Codex. Esta nota diz o que adaptar se usares outro cliente ou modelo.

## O turno de escrita: como funciona realmente
- A reserva vive num **ramo remoto do GitHub**, `codex/pdm-turno`, que só contém commits vazios (sem alterações do projeto) com o estado em JSON na mensagem: dono (`codex` ou `claude`), prova (hash), hora da última atividade. É assim que dois orquestradores em máquinas diferentes se veem.
- A **chave secreta** (o ID impresso por `start`) fica **só no `.git` do clone local** (`.git/pdm-turn-<ID>`). O ramo guarda apenas o hash. Por isso `check ID` e `finish ID` têm de correr **no mesmo clone** que fez `start`; um clone novo não consegue libertar uma reserva de outro. Se o clone se perder, espera os 10 minutos da caducidade.
- Sem rede para o GitHub (ou sem permissão de push em `codex/pdm-turno`) não há reserva: fica em leitura. `start` exige estar em `main` limpa e igual à `origin/main`.
- Testado por `node scripts/test-pdm-turn.mjs` (caducidade, corrida, clone atrasado).
- O nome `codex` no ramo é histórico; qualquer cliente pode usar `start claude` ou `start codex` (o dono é só uma etiqueta).

## Adaptar ao teu cliente
| Tema | O que fazer |
|---|---|
| Caminhos | Os scripts e notas antigos citam `/mnt/project-files/…` e `/tmp/…`. Troca por `docs/passagem/trabalho/<pasta>/` (tabela em [MAPA-FICHEIROS.md](MAPA-FICHEIROS.md)) e escolhe tu a pasta de saída. |
| Agentes | Os perfis estão em `.codex/agents/` (8: auditoria, capacidade-construtiva, cartografia, desenvolvimento, design, documentacao, interpretacao-urbanistica, legislacao). `node scripts/agent-profiles.mjs` confirma equivalência com `.claude/`. Se o cliente só tem agentes genéricos, passa as instruções do perfil no pedido. |
| Modelos | Usa o mais forte para interpretar regras, mexer no motor e rever; um intermédio para recolha mecânica e testes; **outro modelo, ou pelo menos outro agente**, como auditor independente. Se só tens um modelo, audita com contexto limpo e dá-lhe o diff em ficheiro e o diploma em vigor, não a tua conclusão. |
| Esforço de raciocínio | Alto para regras, cartografia e capacidade; baixo para scripts, links e Excel. Não repitas medições. |
| Paralelismo | Um só agente a editar o `index.html`; vários agentes de leitura/recolha em paralelo. Não há teto fixo de agentes: depende de quota e memória. O Agent do Claude bloqueia o turno até acabar; lança os agentes todos juntos e só depois trabalha. |
| Contexto | Nunca carregues o `index.html` (≈1 MB) inteiro; pesquisa por contexto curto. |
| Sistema | Linux/macOS com Node 22, Python 3.13, `poppler-utils`, Chromium/Playwright. No Windows o repositório e o CI foram usados com Codex; evita `nohup`, `ln -s` e caminhos `/tmp` (usa equivalentes). Mantém LF nos CSV (sem BOM). |
| Quota/custos | Sem serviços pagos. Aviso do PA: perto de 10 % de quota, muda de modelo; com as duas perto de 10 %, entrega o que existe. |

## Ao deixares o projeto
Faz commit e push de tudo, regressa a `main`, `finish ID`, atualiza [ESTADO.md](ESTADO.md) e `aplicacao.jsonl`. O estado do projeto vive na fila, nos eventos e no Git; conversas, metas automáticas e agentes não sobrevivem.
