# Recolha de documentação pública · achados iniciais (2026-12-16)

Conversa anterior, sem acesso de rede no contentor. Só leitura de páginas (WebFetch/WebSearch). Nada foi descarregado nem alterado no repositório.

## Regras do pedido (PA)
- Tentar obter tudo de fontes públicas; só no fim listar o que é preciso pedir. Não contactar entidades.
- Não repetir o que o repositório já tem: partir dos inventários em data/ e ir buscar só o que falta, falhou ou não foi confirmado.
- Âmbito por concelho: regulamento e plantas do PDM, PU, PP, UOPG, unidades de execução, ARU/ORU, medidas preventivas e suspensões, RMUE, estacionamento, taxas/cedências/compensações, loteamentos e alvarás, AUGI, contratos de urbanização, estrutura ecológica municipal, zonamento acústico.
- Âmbito supramunicipal: PROT-AML, orla costeira e áreas protegidas, Rede Natura 2000, REN, RAN, domínio hídrico e zonas inundáveis, perigosidade de incêndio e faixas de gestão de combustível, património classificado e ZEP, servidões (estradas, ferrovia, aeronáuticas, militares, linhas elétricas, gasodutos), mapas de ruído, Seveso, pedreiras/recursos geológicos, sobreiro/azinheira, cadastro predial.

## Rede
- Ambiente "consulta-de-solo" criado com 20 endereços. Os restantes endereços usados pelo repositório estão em hosts-fontes.tsv (endereço, n.º de referências).
- Falhas registadas em data/aml-document-access-verification.json por endereço: www.lisboa.pt 501 (HTTP 403), servicos.dgterritorio.pt 165 (erro de rede), oeirasinterativa.oeiras.pt 25 (HTTP 517), ssaigt.dgterritorio.pt 18, www.cm-mafra.pt 15, www.cascais.pt 5 (403), restantes 1 a 3.

## Verificado
- Lisboa: https://www.lisboa.pt/temas/urbanismo/plano-diretor-municipal/pdm-em-vigor abriu via WebFetch e lista ANEXO_I a ANEXO_XII do regulamento, 7 plantas de ordenamento em PDF e ZIP vetoriais 1106_PO_01 a 07, na base https://www.lisboa.pt/fileadmin/portal/temas/urbanismo/planeamento_urbano/PDM/ . Os 403 do repositório parecem bloqueio a robôs (hipótese; testar com cabeçalhos de navegador). Os 4 planos de pormenor que não abrem não foram testados.
- Sesimbra: https://www.sesimbra.pt/cmsesimbra/uploads/document/file/18882/edital_35_pdm.pdf refere planta 0.1 e extratos 1 a 4 como anexos, mas o ficheiro não os inclui nem indica onde estão. Uma pesquisa em sesimbra.pt não os encontrou. Editais 36 (18883/edital_36_ribeira_do_marchante) e 37 (18884/edital_37__pula) não testados. Página a ver: https://www.sesimbra.pt/balcao-virtual/nova-interface/inicio/editais-e-avisos?folders_list_75_folder_id=4428
- REN Alcochete e Montijo: pareceres CCDR no repositório (data/aml-srup-national-source-catalog.json) dizem que não há carta publicada (art. 42.º RJREN). Uma pesquisa não encontrou publicação posterior; não é prova de inexistência. O Aviso 24810/2026 que apareceu é do Entroncamento, não serve.
- Seixal: sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_MUNI_INTER/MapServer/957 não respondeu ao WebFetch. Por testar com rede (hasAttachments, campos de ligação a documentos) para o processo 30A82, alvará 8/88, objectid 4228.
- diariodarepublica.pt/dr/detalhe/... exige JavaScript; usar files.diariodarepublica.pt (PDF) ou navegador.

## Não tentado
Palmela (alvarás 125, 175, 176, 209, 218, 247, 252; base https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/), Oeiras (planta dos interfaces; ZIP SNIT 1110_PO_Alteracoes), Barreiro e Loures (REN), e todo o resto do âmbito.
