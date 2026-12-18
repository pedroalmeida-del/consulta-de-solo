# A tua primeira hora

Testado em 18/12/2026 num **clone novo** do repositório em `/tmp`, sem nada de `/mnt/project-files`, com Node 22, Python 3.13, `poppler-utils` e Chromium/Playwright já instalados. Os comandos abaixo passaram todos (exit 0).

## 0-10 min · Ler
1. [LEIA-ME.md](LEIA-ME.md) (objetivo e regras), [ESTADO.md](ESTADO.md) (ponto de retoma), [CRITERIOS-BETA.md](CRITERIOS-BETA.md) (quando parar), [FILA-RESUMO.md](FILA-RESUMO.md) (o que fazer a seguir).
2. [DECISOES-E-ARMADILHAS.md](DECISOES-E-ARMADILHAS.md) antes de editar regras ou o `index.html`.
3. `tail -5 docs/orquestracao/aplicacao.jsonl` (últimos eventos) e `git log --oneline -15`.
4. [COMPATIBILIDADE.md](COMPATIBILIDADE.md) se não és Claude/Opus (modelos, agentes, caminhos).

## 10-25 min · Preparar e confirmar que os testes passam
```bash
git clone https://github.com/pedroalmeida-del/consulta-de-solo.git && cd consulta-de-solo
git status -sb && node scripts/pdm-turn.mjs status          # «Livre» ou «Ocupado por …»
node scripts/validate-orchestration.mjs --sessao            # resumo do trabalho elegível
node scripts/agent-profiles.mjs && node scripts/test-pdm-turn.mjs
node scripts/validate-map.mjs && node scripts/check-legal-coverage.mjs --require-complete
git diff --exit-code -- data/legal-reference-coverage.json  # tem de ficar limpo
npm i --no-save --no-package-lock @turf/turf@7.2.0
ln -sfn "$(npm root -g)/playwright" node_modules/playwright   # só DEPOIS do npm i; se não houver playwright global: npm i --no-save --no-package-lock playwright@1.58.2
node scripts/test-geometry.mjs && node scripts/test-motor.mjs && node scripts/audit-seixal.mjs
node scripts/test-report-browser.mjs                        # precisa de pdftotext (poppler-utils)
LP_VISUAL_TEST=1 node scripts/test-point-browser.mjs        # ~1 min
node scripts/test-aml-browser.mjs                           # ~2,5 min, não filtra testes
```
- Sem `@turf/turf` o `validate-map` diz «turf indisponível» e salta a comparação da REN municipal: instala-o.
- Estes são os mesmos passos do CI (`.github/workflows/*.yml`). O CI é a prova final; local serve para iterar.
- Algumas camadas falham a partir de contentores sem rede aberta («Consulta territorial incompleta»): ver [SERVICOS-EXTERNOS.md](SERVICOS-EXTERNOS.md). Os testes do repositório usam respostas simuladas e não dependem disso.

## 25-40 min · Ver a app a funcionar
```bash
python3 -m http.server 8765      # na raiz do repo; abrir http://localhost:8765/
```
Prova real rápida com rede aberta: Playwright, escrever as coordenadas em `#aml-coord`, `requestSubmit`, ler `#lp-point-quick`. Site publicado: <https://pedroalmeida-del.github.io/consulta-de-solo/>.

## 40-60 min · Reservar o turno e fazer a primeira entrega pequena
1. Em `main` limpa e sincronizada com `origin/main`: `node scripts/pdm-turn.mjs start claude` (ou `codex`). Guarda o ID impresso.
2. Cria ramo `claude/<tema>`; antes de cada lote de edições, `node scripts/pdm-turn.mjs check ID` (renova; caduca aos 10 min).
3. Edita, corre os testes do âmbito, commit, push, PR (squash depois do CI; confirma o site publicado).
4. No fim: actualizar `ESTADO.md` e `aplicacao.jsonl` (regra no [LEIA-ME](LEIA-ME.md)), voltar a `main`, `node scripts/pdm-turn.mjs finish ID`.

## Primeira tarefa sugerida
A de maior ganho em [FILA-RESUMO.md](FILA-RESUMO.md) para o próximo critério por cumprir em [CRITERIOS-BETA.md](CRITERIOS-BETA.md). Para repetir a prova: [trabalho/prova/motor/NOTA-INTEGRACAO-MOTOR.md](trabalho/prova/motor/NOTA-INTEGRACAO-MOTOR.md) (`recolher.mjs` precisa de rede aberta aos serviços oficiais).
