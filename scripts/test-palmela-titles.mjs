import assert from 'node:assert/strict';
import {auditIndex} from './audit-palmela-titles.mjs';

const base='https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/alvara_037.htm';
const parse=html=>auditIndex(html,base,'037',3);
const result=parse(`
  <a href="alvara_037.pdf">Título</a>
  <a href="alvara_037_alt1.PDF">1.ª alteração</a>
  <a href="alvara_037_alt1.PDF">Repetido</a>
  <a href="alvara_37_adt1.pdf">1.º aditamento</a>
  <a href='alvara_037_alt3com_aditamento.pdf'>3.ª alteração com aditamento</a>
  <a href="alvara_066.pdf">Outro alvará</a>
  <!-- <a href="alvara_037_alt2.pdf">Removido</a> -->
  <a href="https://example.org/alvara_037_alt2.pdf">Externo</a>
  <a href="../alvara_037_alt2.pdf">Fora da pasta</a>
`);
assert.deepEqual(result.numerosAlteracao,[1,3]);
assert.deepEqual(result.numerosAditamento,[1]);
assert.deepEqual(result.referenciasOutrosAlvaras,['066']);
assert.equal(result.links.length,4);
assert.equal(result.contagemDivergente,true);
assert(result.lacunas.includes('sequencia_alteracoes_incompleta'));
assert.equal(parse('').contagemDivergente,null);
assert.equal(parse('<a href="alvara_066.pdf">Título</a>').estado,'sem_links_reconhecidos');
assert.equal(auditIndex('<a href="alvara_037.pdf">Título</a>',base,'037',null).contagemDivergente,null);

assert.deepEqual(result.numeracao, {
  lacunasAlteracoes: [{inicio:2,fim:2}],
  documentosSemNumero: [],
  aditamentosConsecutivosAposAlteracoes: [],
  numerosSobrepostos: [1],
});
assert.deepEqual(result.remissoesOutrosAlvaras,[{alvara:'066',url:new URL('alvara_066.pdf',base).href}]);

const continuation=parse(`
  <a href="alvara_037.pdf">Título</a>
  <a href="alvara_037_alt1.pdf">Alteração</a>
  <a href="alvara_037_alt2.pdf">Alteração</a>
  <a href="alvara_037_adt2.pdf">Aditamento com número sobreposto</a>
  <a href="alvara_037_adt3.pdf">Aditamento</a>
  <a href="alvara_037_adit4.pdf">Aditamento</a>
  <a href="alvara_037_adit6.pdf">Aditamento após intervalo</a>
  <a href="alvara_037_alt2_adit.pdf">Aditamento à alteração</a>
  <a href="alvara_037_aditamento.pdf">Aditamento sem número</a>
  <a href="alvara_037_protocolo.pdf">Protocolo</a>
  <a href="alvara_066_adt3.pdf">Remissão</a>
  <a href="alvara_066_adt3.pdf">Repetição da remissão</a>
`);
assert.deepEqual(continuation.numerosAlteracao,[1,2]);
assert.deepEqual(continuation.numerosAditamento,[2,3,4,6]);
assert.deepEqual(continuation.numeracao.aditamentosConsecutivosAposAlteracoes,[3,4]);
assert.deepEqual(continuation.numeracao.numerosSobrepostos,[2]);
assert.deepEqual(continuation.numeracao.lacunasAlteracoes,[]);
assert.deepEqual(continuation.numeracao.documentosSemNumero.map(doc=>doc.url),[
  new URL('alvara_037_aditamento.pdf',base).href,
  new URL('alvara_037_alt2_adit.pdf',base).href,
]);
assert.equal(continuation.contagemDivergente,true,'A continuação nos aditamentos preserva a divergência do SIG');
assert.deepEqual(continuation.referenciasOutrosAlvaras,['066']);
assert.deepEqual(continuation.remissoesOutrosAlvaras,[{alvara:'066',url:new URL('alvara_066_adt3.pdf',base).href}]);

const onlyAditamentos=parse('<a href="alvara_037_adt1.pdf"></a><a href="alvara_037_adt2.pdf"></a>');
assert.deepEqual(onlyAditamentos.numeracao.aditamentosConsecutivosAposAlteracoes,[]);
assert.deepEqual(onlyAditamentos.numeracao.lacunasAlteracoes,[]);
const internalGap=parse('<a href="alvara_037_alt4.pdf"></a><a href="alvara_037_adt1.pdf"></a><a href="alvara_037_adt5.pdf"></a>');
assert.deepEqual(internalGap.numeracao.lacunasAlteracoes,[{inicio:1,fim:3}]);
assert.deepEqual(internalGap.numeracao.aditamentosConsecutivosAposAlteracoes,[]);
const largeGap=parse('<a href="alvara_037_alt9007199254740991.pdf"></a>');
assert.deepEqual(largeGap.numeracao.lacunasAlteracoes,[{inicio:1,fim:9007199254740990}]);
const invalidOrdinal=parse('<a href="alvara_037_adt0.pdf"></a><a href="alvara_037_adt9007199254740992.pdf"></a>');
assert.equal(invalidOrdinal.numeracao.documentosSemNumero.length,2);
assert.deepEqual(invalidOrdinal.numeracao.numerosSobrepostos,[]);
console.log('Índices de Palmela validados com ligações simuladas.');
