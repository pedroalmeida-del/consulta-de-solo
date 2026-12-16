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
console.log('Índices de Palmela validados com ligações simuladas.');
