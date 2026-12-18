# Taxas urbanísticas (TRIU/TMU) e compensação por cedências, 18 concelhos (18/12/2026)

Ficheiros: `concelhos/<id>.json` (esquema em ESQUEMA.md), `testar.py` (`python3 -I testar.py`, 54 exemplos OK), `DISCREPANCIAS.md`.
TUDO É ESTIMATIVA, nunca valor final. Mostrar sempre «estimativa; valor final liquidado pela câmara».

## Estado (18/12/2026, ronda 2 + auditoria 2)
- 18/18 com fórmula, artigo e URL; todos `parcial` (valores 2026 só confirmados em Almada 125/2026, Amadora 2026, Sesimbra 2026, Seixal 2026, Setúbal 2026, Odivelas 2026, Sintra 2025, Loures 2025, Alcochete RMUE 2026, Montijo 2026). `testar.py`: 54 exemplos OK.
- Auditoria 2 (Opus): nenhuma fórmula/valor central errado nas fontes abertas; omissões de reduções registadas em `auditoria.auditoria_2`.
- Inconclusivos: Oeiras (PDF DR >10 MB; leitura «PPI/Stc não se soma ao n.º 3» só pela ronda 2), Lisboa compensação (F 0,3/0,5, Aviso 16520/2021) e VUtriu 2026 (20,23?; lisboa.pt dá 403), parâmetros T/I/AUU 2026 da Amadora, P=45 de Setúbal (usar intervalo 45 a 50,70), V da renda condicionada (última portaria 353/2013; 801,06 €/m² zona I provisório em Odivelas, Almada, VFX).
- Desatualizados: Mafra (2023; reportado 2025 1 765,60/1 284,70 € por fogo não verificado), Moita (~2010), Barreiro V (2010; Reg. 1118/2025 vigora), Oeiras compensação (2023).
- Mudanças relevantes: Almada tem novo regulamento 125/2026 (TMU 70,99/67,44 €/m²); Amadora TEM TRIU (art. 89.º CR); Alcochete RMUE 2026 (art. 69.º); Cascais PPI 2017 mantém-se.
- Condições de entrada: Sintra só em impacte relevante/loteamento; Barreiro espécie com fórmula incoerente (não calcular).
- Lacunas para o PA: tabelas 2026 de Lisboa e Oeiras (ver LACUNAS-PARA-REGISTO.csv).

## Parâmetros globais (parametrizar o ano!)
- Valor médio de construção 2026: 570 €/m² (Portaria 471/2025/1). Valor base art. 39.º CIMI = 570×1,25 = 712,50 (Lisboa, Seixal). Em 2027 muda: ano é parâmetro.
- Salário mínimo 2026: 920 € (Cascais).
- Odivelas, Almada, VFX usam V da portaria de renda condicionada (última 353/2013): TMU não calculável sem confirmar.

## Como integrar na app
1. Só mostrar TRIU/compensação quando o JSON tiver valor aplicável; caso contrário «taxa depende de tabela municipal: pedir à câmara».
2. Intervalos em vez de ponto quando houver coeficientes incertos (ex.: Oeiras ±, Almada V).
3. Entradas vêm do simulador (ABC por uso, fogos, lotes) e da cedência em falta (Portaria 216-B/2008 / PDM).
4. Pendentes por impacto: Oeiras art. 6.º Tabela; Lisboa PDF 2026 + fator F + RMUEL 2021; Almada tabela 2026; Cascais avisos 2023/2025; verificar 11 concelhos; efeito do novo RJUE (DL 108/2026).
5. Acesso: DR via `diariodarepublica.pt/redirect/LinkFicheiroAntigo.aspx?conteudoId=<id>` ou `dre.pt/application/conteudo/<id>`; lisboa.pt, cm-mafra, cm-montijo, cm-oeiras bloqueados no contentor (lacuna possível para o PA: descarregar PDFs de Lisboa/Oeiras).
