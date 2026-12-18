# Motor da prova final · linha de base e diagnóstico (17/12/2026, Claude Sonnet 5.5)

Trabalho feito fora do repositório. Nada foi enviado a entidades. PDFs **não** foram exportados (pedido do PA); fica pronto `exportar-pdfs.sh`.

## Como correr
```
cd /mnt/project-files/prova/motor
node recolher.mjs --saida /tmp/prova --workers 3            # site publicado, ~50 s por caso (131 casos ≈ 45 min)
node recolher.mjs --saida /tmp/prova --local <checkout>     # ou um checkout local
node recolher.mjs --saida /tmp/prova --so alcochete-01,lisboa-perimetro   # só alguns
python3 -I comparar.py /tmp/prova                           # -> /tmp/prova/relatorio/{RELATORIO.md,resultados.csv,por-concelho.csv,por-pergunta.csv}
python3 -I perimetros.py [slug ...]                          # (re)gera perímetros em perimetros/
./exportar-pdfs.sh                                           # só quando tudo estiver integrado: 14 PDFs em prova/pdf-amostra/ (lista em amostra-pdf.txt)
```
O motor importa o GeoJSON de cada caso no botão de importação, espera que a análise estabilize, escolhe o uso pelo tipo do lote (indústria, turismo, outro) e guarda o texto da análise e da ficha. Playwright global (`npm root -g`); não precisa de instalar nada. Linha de base completa em `linha-de-base-2026-12-17/`.

**Perímetros (18)**: um por concelho, retângulo 70×60 m sobre o limite entre duas classes/categorias do CRUS (DGT), escolhido entre 4 candidatos pelo número de temas (REN, RAN, cheias, ICNF, servidões…). A resposta esperada é montada a partir de factos reproduzíveis e leva `validacao: automatica`: **falta leitura humana** antes de se tratar uma diferença como erro da app.

## Resultado da linha de base (131 casos, 1048 respostas)
696 certo · 26 errado · 188 em falta · 71 a rever · 67 sem critério automático. Nenhuma ficha falhou a produzir-se.

| Pergunta | certo | errado | em falta | a rever | % certo |
|---|---|---|---|---|---|
| classe do solo | 127 | 2 | 0 | 2 | 97 |
| regras (artigos) | 77 | 0 | 49 | 0 | 59 |
| condicionantes | 75 | 0 | 14 | 42 | 57 |
| planos | 129 | 0 | 0 | 1 | 98 |
| loteamentos | 98 | 0 | 13 | 0 | 75 |
| capacidade | 62 | 2 | 41 | 26 | 47 |
| estacionamento | 68 | 22 | 0 | 0 | 52 |
| reunião na câmara | 60 | 0 | 71 | 0 | 46 |

**Aviso sobre o comparador**: compara texto (palavras da designação, números de artigo, valores com unidade, temas de condicionantes). A classe sai muito acima de outras medições (74 %) porque aceita a designação certa mesmo que a subzona seja só parcial; ver «subzona esperada … não aparece» em `resultados.csv` para a leitura estrita. Tudo o que está em «errado» e «a rever» deve ser lido a olho antes de corrigir.

## Diagnóstico por causa (terreno a terreno em `resultados.csv`)

### A. Classe do solo (4 casos não limpos)
| Caso | Causa | Correção |
|---|---|---|
| amadora-06, amadora-07 | **App** (probável): lote sobre limite Amadora/Sintra mostra só «2/3 classificações · analisar por zona» e «Classificações encontradas» sem linhas visíveis no texto; a classe de cada parte não é legível sem abrir. A recolha nova guarda `analise_completa` (textContent) para distinguir «escondido» de «inexistente». | Mostrar as partes (município, classe, designação, área) já na ficha, sem expandir. Esperado: 600 m² Amadora (urbanizável, CRUS 18155) e 1185 m² (espaço verde, CRUS 18224). |
| alcochete-03, odivelas-06 | **Comparador/dados**: a ficha dá a designação certa mas sem o código da subzona (UE5, EH2) que o esperado inclui. | Se a app tiver a subzona (cartografia própria), mostrá-la ao lado da designação; senão, retirar o código do esperado. |
Os 9 «errados» da primeira passagem eram defeito do comparador (maiúsculas, plurais, texto extra do esperado): já corrigido.

### B. Capacidade construtiva (41 em falta, 26 a rever, 2 errados)
A app quase nunca dá número: em quase todos os lotes termina em «Capacidade máxima não determinada» com um destes motivos (contagem de lotes):
1. **«Verifique se as condicionantes reduzem a área utilizável…»: 36 lotes** (13 esperado «não», 12 «sim», 11 «condicional»). Causa **app** (provável, a confirmar no código): basta haver uma incidência (ex.: incêndio rural, servidão aeronáutica em todo o lote) para suprimir o cenário; mas o esperado trata estas servidões como parecer, não como limite de área. Correção: suprimir só quando a condicionante for restritiva (REN, RAN, leito de cheia, domínio hídrico) e mostrar o cenário com aviso para as de parecer. Ficheiro: regra de decisão do bloco «Capacidade construtiva / programa» no `index.html`.
2. **«Cada zona pode ter regras diferentes»: 23 lotes** em duas zonas. Esperado: 11 «não» e 4 «condicional» (corretos), mas **8 «sim»** (almada-06, barreiro-06, cascais-06…): o esperado deu um número para uma só zona (**esperado**: rever se o lote deve ser dividido ou o número é só da parte dominante).
3. **«Confirme se o instrumento identificado altera os parâmetros do PDM»: 13 lotes** (loures-01/02/04/05/07, barreiro-01, palmela-07/08…). Causa **dados/app**: há PP/PU/alvará/UOPG identificado e o esperado calcula pelo PDM (ou diz que não); a app não resolve se o plano substitui o PDM. Correção: para os planos com regulamento no repo, ligar o artigo que fixa os parâmetros; para os restantes, dizer o documento a pedir.
4. **«A cobertura da REN (e RAN) está por confirmar»: 22 lotes** (Alcochete, Amadora, Barreiro, Lisboa, Montijo…): **dados**. REN/RAN sem cobertura vetorial da DGT nestes concelhos bloqueia o cálculo; o esperado marca-os como «sem incidência verificada» ou «REN a confirmar». Correção: assumir cenário «sujeito a confirmar REN» e mostrar o número em vez de suprimir (como o esperado «condicional»), ou integrar a REN de cada concelho (fila REN/RAN já existente, PDM-023).
5. **«Parâmetros dependem do lote e dos aditamentos ao alvará»: 7 lotes** (Almada, Palmela, Seixal): provavelmente **app correta**; o esperado diz «não determinável» em 5 e «sim/condicional» em 2 (seixal-03/04) → **esperado a rever** com o alvará.
6. **«Faltam respostas completas de N camadas» / «Consulta incompleta de …»: 6 lotes** (Odivelas-01/02/04/05, Montijo-07, Sesimbra-02): **fonte indisponível** à data da recolha; repetir antes de concluir. Mais 2 (amadora-06/07): «falta confirmar a classificação».
7. **Errados (número onde o esperado é «não»)**: cascais-07 e odivelas-01. Ler os dois: ou o esperado é demasiado cauteloso ou a app mostra cenário onde não deve.

### C. Estacionamento (22 errados, 41 sem critério)
| Grupo | Casos | Causa | Correção |
|---|---|---|---|
| Sintra | sintra-01/02/05/06/07, perímetro | **App ou esperado**: app cita regulamento municipal arts. 36.º e 39.º; o esperado cita o RUES (Aviso 15347/2025/2, art. 130.º) e diz que o quadro não está no repo. Qual está em vigor decide-se na legislação (`legislacao-vigencia.md`). | Auditoria `legislacao` à vigência; se o RUES 2025 revogou o regulamento, trocar e integrar o quadro. |
| Barreiro | barreiro-03/08/09, perímetro | **Dados**: app dá a regra geral (arts. 23.º–25.º, 1 lugar/fogo); o esperado usa a **ficha da UOPG** (1,5/fogo; 1 por 100 m² para indústria, art. 29.º). | Integrar `prova/barreiro/barreiro-uopg-validadas.json` (177 fichas) e a planta georreferenciada; mostrar o parâmetro da UOPG em vez de «consultar a ficha». |
| Palmela | palmela-05/09, palmela-02 | **App/esperado**: app cita art. 51.º; esperado art. 93.º n.º 5 (estudo específico) e 51.º n.º 4 a) iv) para indústria; em palmela-02 (uso Outro) a ficha não dá os 1,5/100 m². | Confirmar versão do PDM de Palmela 2026; mostrar regra industrial (1,5/100 m², pesados 1/500 m²). |
| Montijo | montijo-01, perímetro | **Esperado/app**: app cita arts. 77.º–78.º do regulamento municipal 2018 e 85.º; esperado arts. 84.º–85.º (quadro por zona). | Mostrar o art. 84.º (quadro do PDM) com a zona P/C/R e distinguir os dois regimes. |
| Lisboa | lisboa-01, perímetro | **App parcial**: cita 74.º a 79.º; o esperado inclui 76.º; zona A/B/C/D depende da folha 7 (ZIP no registo de lacunas). Cita zona D «indicativa». | Sem mudança até haver a carta vetorial; o 76.º está contido no intervalo (leitura do comparador). |
| Moita, Sesimbra, Amadora, VFX | moita-02/perímetro, sesimbra-perímetro, amadora-06, vila-franca-de-xira-02 | **Dados/app**: faltam artigos ou rácios esperados (Portaria 75/2024, H3 0,5+1,5/fogo, quadro 8 do anexo I a 2/2,5/3 lugares). | Acrescentar às regras; o mesmo para outros usos além de habitação. |
Observação de motor (já corrigida): a ficha traz «Estacionamento · Habitação» por defeito; sem escolher o uso, todos os lotes não habitacionais seriam julgados sobre o uso errado.

### D. Outras diferenças (para a fila)
- **Reunião na câmara: 71 em falta**. A ficha **não tem** esta resposta (funcionalidade em falta, não bug). Esperado: sim em 18 lotes e «recomendada» noutros. Acrescentar bloco «Precisa de reunião?» com os critérios das notas do esperado (REN a confirmar, UOPG/PU/AUGI, medidas preventivas, ZEC/ICNF, fronteira de classe).
- **Regras (49 em falta)**: artigos numerados no esperado que a ficha não cita (Palmela 6, Sesimbra 6, Montijo 5; Lisboa 41.º e 42.º). Em parte são n.os de artigo acessórios; ler caso a caso.
- **Condicionantes (14 em falta, 42 a rever)**: faltam sobretudo **linha de alta tensão** (almada-03, cascais-06), **servidões rodoviárias EN116/EN9-2** (mafra-02/06), **servidão militar** (seixal-02), **domínio público marítimo/hídrico** (seixal-06, lisboa-06). **22 fichas repetem frases com mais de 50 caracteres** (redundância contra o pedido do PA).
- **Loteamentos (13 em falta)**: a ficha não menciona alvarás nesses casos. Esperado «pedir à Câmara…» em 40 lotes.
- **Planos**: 98 % certo; atenção a falsos «plano» por texto genérico.

## O que mudou no motor depois da primeira passagem
1. Escolha do uso (indústria/turismo/outro) por tipo de lote (18 lotes foram recolhidos de novo).
2. `analise_completa` (textContent) para ver listas recolhidas.
3. Comparador: classe por todas as linhas «Solo …», sem maiúsculas/plurais; valores só com unidade (m², fogos, lugares).

## Limites
Comparação por texto, esperado escrito à mão noutra sessão (Opus 5.5) e perímetros com esperado automático: nenhuma «prova» conta como validação final sem leitura humana dos casos assinalados e auditoria por um agente diferente do autor.
