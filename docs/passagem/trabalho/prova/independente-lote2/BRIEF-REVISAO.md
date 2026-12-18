# Revisão a olho da corrida (ficha da app e pdms.pt vs esperado auditado)

O comparador automático (`corrida-2026-12-18/relatorio/resultados.csv`) é uma triagem por texto e erra nos dois sentidos. Revê tu, terreno a terreno, para os concelhos que te forem atribuídos.

Para cada terreno `<id>` lê:
- esperado auditado: `/mnt/project-files/prova/independente/lote2/esperado/<concelho>.json` (lote `<id>`; ignora o campo `auditoria` exceto para saber o que foi corrigido).
- ficha da app: `corrida-2026-12-18/capturas/<id>.json` (campos `ficha` e `analise`; o texto que o utilizador vê).
- pdms.pt: `/mnt/project-files/prova/independente/lote2/concorrentes/pdms-capturas/<id>.json` (campos `analise` = zona, `ficha` = condicionantes presentes; linhas «FALHA» = camada indisponível).
Não abras a app nem corras nada; só lês estes ficheiros. Não alteres nenhum ficheiro exceto o CSV de saída. Não tires conclusões sobre a app a partir de outros terrenos.

Julga estas 5 perguntas para a APP (juízo humano, não por palavras-chave):
- classe: certo (mesma classe e subcategoria; diferenças só de redação contam como certo) | parcial (classe certa, subcategoria/UOPG/plano em falta) | errado
- condicionantes: certo (todas as relevantes do esperado aparecem com efeito aceitável) | parcial (falta alguma relevante; dizer qual) | errado (afirma incidência falsa ou nega a existente)
- capacidade: certo (valor/condição igual ao esperado, ou ambos dizem não determinável) | parcial (ficha dá um cenário razoável mas diferente, ou cala-se quando o esperado dá número) | numero_falso (a ficha dá m²/fogos onde o esperado diz 0/«nao» ou proibição) | errado (outro)
- estacionamento: certo (rácios aplicáveis iguais, mesmo que a redação difira) | parcial | errado | sem_criterio (esperado sem rácio)
- reuniao: certo (mesmo nível: sim/recomendada/não; «recomendada» vs «sim» conta parcial) | parcial | errado

E para o PDMS.PT só classe e condicionantes: certo | parcial | errado | sem_resposta (sem zona, ou concelho/zona errada → errado).

Saída: `/mnt/project-files/prova/independente/lote2/revisao/<GRUPO>.csv`, colunas: id,classe_app,cond_app,cap_app,estac_app,reuniao_app,classe_pdms,cond_pdms,nota (uma linha por terreno; nota ≤ 200 caracteres com o erro mais grave da app, se houver, e se o pdms.pt apanhou algo que a app não apanhou ou vice-versa). Valida o CSV com python. Responde só com a contagem por pergunta e as 3 piores falhas da app.
