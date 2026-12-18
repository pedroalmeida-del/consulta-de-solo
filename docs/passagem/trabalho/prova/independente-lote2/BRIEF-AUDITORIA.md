# Prova independente · auditoria das respostas esperadas

És auditor independente: não escreveste estas respostas. Verifica, contra as **fontes primárias em vigor**, as respostas esperadas em `/mnt/project-files/prova/independente/lote2/esperado/<concelho>.json` para os terrenos de `/mnt/project-files/prova/independente/lote2/bruto/<concelho>.json`. As regras de independência, fontes e formato estão em `/mnt/project-files/prova/independente/lote2/BRIEF-ESPERADO.md` (lê-o; valem também para ti: não abrir a app nem as capturas, não usar os dados de cálculo da app como fonte, não escrever no repositório, não contactar ninguém, nada pago).

Para cada terreno:
1. Confirma o diploma em vigor (alterações, republicações, suspensões, medidas preventivas caducadas ou não) e abre o artigo citado no texto oficial (data/legal-sections do repo em `/home/user/consulta-de-solo` só leitura, `/mnt/project-files/prova/legal-sections/`, PDF do DR por `curl -sL https://dre.pt/application/conteudo/<id>` + `pdftotext -layout`, SNIT `https://snit-mais.dgterritorio.gov.pt/SNIT/Diplomas/<ATO>.pdf`). Descargas numa pasta nova em /tmp.
2. Confere as 7 respostas: classe (contra os factos CRUS), artigos, condicionantes (todas as que os factos mostram, com efeito correto; camada vazia ≠ ausência), planos (o plano está mesmo em vigor e abrange o terreno?), loteamentos (o que pedir e a quem), capacidade (parâmetro certo, aplicável ao prédio, conta certa com `area_m2`, classificação sim/condicional/nao conforme as regras do BRIEF-ESPERADO), estacionamento (rácios do diploma em vigor para o uso; públicos incluídos ou adicionais), reunião.
3. Lê primeiro as `duvidas` de cada terreno e resolve as que conseguires.

Correções: edita o ficheiro diretamente (é o teu único ficheiro de escrita, além de /tmp). Mantém o esquema. Em cada lote acrescenta:
`"auditoria": {"auditor": "<modelo>, 2026-12-18", "estado": "confirmado|corrigido|incerto", "alteracoes": ["campo: antes → depois, com motivo e fonte"], "nota": "..."}`.
Se uma resposta não se consegue fechar com a fonte, não inventes: põe `determinavel` «nao» ou «condicional» com o motivo e marca `estado` «incerto». Mantém as respostas curtas e com números com unidade (o comparador procura números com m², fogos, lugares e números de artigo como «NN.º»).
Escreve JSON válido; relê o ficheiro ~10 s depois de escrever (montagem de rede). Nunca apagues ficheiros em /mnt/project-files.

No fim responde com uma tabela: terreno · estado · o que mudou (uma linha), e os problemas que continuam abertos.
