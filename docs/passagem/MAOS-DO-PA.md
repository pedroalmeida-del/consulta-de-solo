# O que precisa de mãos do PA

Fonte: [docs/registo-lacunas.csv](../registo-lacunas.csv) (coluna «o_que_preciso_que_facas»), Excel [docs/registo-lacunas.xlsx](../registo-lacunas.xlsx), histórico em [registo-lacunas-historico.csv](../registo-lacunas-historico.csv). Estado a 18/12/2026: 20 bloqueios ativos. Este ficheiro é um resumo: **a fonte de verdade é o CSV**. Regra: só entram bloqueios reais, tentados por vários métodos; o que a IA resolve sozinha vai para a fila; resolvidos passam ao histórico com quem os resolveu.

**Nenhum pedido a entidades externas foi autorizado.** As IA preparam rascunhos para o PA rever e enviar em nome próprio.

## Descargas que só o PA consegue fazer (sem contactar ninguém)
- **Lisboa**: zip de estacionamento («Formato vectorial/shapes», folha 7) e PDF «RMTRAUOC_Valores_2026» (taxas) em lisboa.pt (Cloudflare bloqueia o contentor). Guardar na pasta de trabalho (`trabalho/taxas/fontes/` na cópia do repo, ou onde a IA indicar).
- **Oeiras**: Tabela de Taxas 2025/2026 em vigor (site da câmara, HTTP 517 no contentor).
- **DGT**: criar conta gratuita no portal de dados (MDT/LiDAR) e partilhar o acesso, para a envolvente em todos os concelhos.

## Pedidos que dependem de autorização do PA (rascunhos prontos a pedir)
| Concelho | O quê | Dificuldade | Impacto |
|---|---|---|---|
| Alcochete, Montijo, Barreiro | REN (carta/vetor, ato em vigor, regime aplicável) à CCDR-LVT | 85 % | alto |
| Amadora, Sesimbra | REN em vetor (só há planta em imagem) à CCDR | 60 % | médio |
| Amadora | Planta de ordenamento vetorial (UOP 01–06) ao SIG da Amadora | 90 % | alto |
| Sesimbra | Planta 0.1 e extratos 1–4 do edital 35/2025 (+ editais 36 e 37), subzonas Uxx/Hx em vetor | 75-85 % | alto |
| Montijo | Chave dos perímetros → aglomerados e níveis I–V; códigos de Canha | 70 % | alto |
| Vários (14 concelhos) | Lista de alvarás de loteamento em vigor e, se existir, camada SIG | 85 % | alto |
| Palmela | Alvarás 252 (2.ª alteração), 209 (1.ª alteração), 175 (planta 1992 e alterações 1-8), 247 (versão consolidada), 218 (anexos do protocolo de 1999) | 75 % | médio |
| Seixal | Processo de loteamento 30A82 (alvará 8/88) | 70 % | médio |

## Decisões que só o PA toma
- Autorizar (ou não) os pedidos a câmaras e CCDR.
- Subscrição 10/20 € e ecrã de pagamento (hoje só interface, desligável).
- Aceitar a meta de reunião e os critérios de [CRITERIOS-BETA.md](CRITERIOS-BETA.md).
- Casos reais de clientes por enviar (fora deste repositório público); as lições entram sem nomes.
- Porto (aguarda indicação).
