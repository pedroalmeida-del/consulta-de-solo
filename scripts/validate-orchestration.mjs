import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const directory = new URL('../docs/orquestracao/', import.meta.url);
const read = (file) => readFileSync(new URL(file, directory), 'utf8');
const filled = (value) => typeof value === 'string' && value.trim().length > 0;
const queue = JSON.parse(read('fila.json'));
const states = ['aberta', 'em_curso', 'bloqueada', 'em_revisao', 'concluida'];
const eventTypes = ['decisao', 'tentativa', 'erro', 'bloqueio', 'evidencia', 'resultado', 'consumo'];
const priorities = ['P0', 'P1', 'P2'];
const root = new URL('../', import.meta.url);
function checkReference(id, ref) {
  if (/^https:\/\//.test(ref)) {
    const url = new URL(ref);
    assert(url.hostname && !url.username && !url.password, `${id}: URL pública inválida`);
    return;
  }
  const file = new URL(ref, root);
  assert(file.href.startsWith(root.href) && statSync(file, { throwIfNoEntry: false })?.isFile(),
    `${id}: ficheiro de evidência inexistente ou fora do repositório, ${ref}`);
}

assert.equal(queue.versao, 1, 'Versão da fila desconhecida');
assert(Array.isArray(queue.tarefas) && queue.tarefas.length, 'Fila vazia');
const tasks = new Map(queue.tarefas.map((task) => [task.id, task]));
assert.equal(tasks.size, queue.tarefas.length, 'IDs de tarefa duplicados');

for (const [id, task] of tasks) {
  assert(/^PDM-\d{3,}$/.test(id) && filled(task.titulo) && filled(task.responsavel), `${id}: identificação inválida`);
  assert(priorities.includes(task.prioridade) && states.includes(task.estado), `${id}: prioridade ou estado inválido`);
  assert.equal(typeof task.critica, 'boolean', `${id}: falta indicar se é crítica`);
  assert(Array.isArray(task.dependencias) && new Set(task.dependencias).size === task.dependencias.length, `${id}: dependências inválidas`);
  for (const dependency of task.dependencias) assert(tasks.has(dependency), `${id}: dependência desconhecida ${dependency}`);

  assert(Array.isArray(task.criterios) && task.criterios.length, `${id}: faltam critérios`);
  const criteria = new Set(task.criterios.map(({ id: criterion }) => criterion));
  assert.equal(criteria.size, task.criterios.length, `${id}: critérios duplicados`);
  for (const criterion of task.criterios) assert(filled(criterion.id) && filled(criterion.descricao), `${id}: critério inválido`);

  assert(Array.isArray(task.evidencias), `${id}: falta a lista de evidências`);
  for (const evidence of task.evidencias) {
    assert(criteria.has(evidence.criterio) && filled(evidence.referencia) && filled(evidence.resultado), `${id}: evidência incompleta ou sem critério válido`);
    if (evidence.verificado === true) checkReference(id, evidence.referencia);
  }
  assert(task.estado === 'bloqueada' ? filled(task.bloqueio) : task.bloqueio === null, `${id}: estado e bloqueio não correspondem`);
  assert(task.estado === 'concluida' ? task.proximo_passo === null : filled(task.proximo_passo), `${id}: próximo passo inválido`);

  if (['em_curso', 'em_revisao', 'concluida'].includes(task.estado)) {
    for (const dependency of task.dependencias) assert.equal(tasks.get(dependency).estado, 'concluida', `${id}: dependência aberta ${dependency}`);
  }
  if (task.estado === 'concluida') {
    for (const criterion of criteria) {
      assert(task.evidencias.some((evidence) => evidence.criterio === criterion && evidence.verificado === true), `${id}: falta evidência verificada para ${criterion}`);
    }
    if (task.critica) {
      const audit = task.auditoria;
      assert(audit?.agente === 'auditoria' && filled(audit.revisor) && audit.revisor !== task.responsavel && filled(audit.referencia) && audit.resultado === 'aprovado', `${id}: falta aprovação de auditoria independente`);
      checkReference(id, audit.referencia);
    }
  }
}

const visited = new Set();
function visit(id, active) {
  assert(!active.has(id), `Dependência circular em ${id}`);
  if (visited.has(id)) return;
  active.add(id);
  for (const dependency of tasks.get(id).dependencias) visit(dependency, active);
  active.delete(id);
  visited.add(id);
}
for (const id of tasks.keys()) visit(id, new Set());

const readEvents = file => read(file).trim().split(/\r?\n/).map(line => JSON.parse(line));
const productEvents = readEvents('aplicacao.jsonl');
const publicFields = new Set(['data', 'tarefa', 'tipo', 'agente', 'modelo', 'esforco', 'descricao', 'referencia']);
for (const event of productEvents) {
  assert(event.tipo !== 'consumo' && Object.entries(event).every(([key, value]) => publicFields.has(key) && filled(value)),
    'Usar apenas campos públicos de texto e guardar as métricas da conta em privado');
}
const events = [...readEvents('historico.jsonl'), ...productEvents];
let previousTime = 0;
for (const [index, event] of events.entries()) {
  const time = Date.parse(event.data);
  const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
  assert(timestamp.test(event.data) && time >= previousTime && new Date(time).toISOString().replace(/\.000Z$/, 'Z') === event.data.replace(/\.000Z$/, 'Z'), `Histórico, linha ${index + 1}: data UTC inválida ou fora de ordem`);
  assert(tasks.has(event.tarefa) && eventTypes.includes(event.tipo) && filled(event.agente) && filled(event.descricao), `Histórico, linha ${index + 1}: evento inválido`);
  if (['evidencia', 'resultado'].includes(event.tipo)) assert(filled(event.referencia), `Histórico, linha ${index + 1}: referência em falta`);
  if (event.modelo !== undefined || event.esforco !== undefined) assert(filled(event.modelo) && filled(event.esforco), `Histórico, linha ${index + 1}: regista modelo e esforço em conjunto`);
  if (event.tipo === 'consumo') {
    const label = `Histórico, linha ${index + 1}: consumo inválido`;
    assert(filled(event.referencia) && (event.janela !== undefined || event.tokens !== undefined), label);
    if (event.janela !== undefined) {
      assert(event.janela && typeof event.janela === 'object' && Object.keys(event.janela).length === 2, label);
      const { minutos, usado_percentual: used } = event.janela;
      assert(Number.isInteger(minutos) && minutos > 0 && Number.isFinite(used) && used >= 0 && used <= 100, label);
    }
    if (event.tokens !== undefined) {
      assert(event.tokens && typeof event.tokens === 'object', label);
      const { entrada, entrada_cache, saida, raciocinio } = event.tokens;
      const counters = ['entrada', 'entrada_cache', 'entrada_escrita_cache', 'saida', 'raciocinio'];
      assert(Object.keys(event.tokens).length > 0 && Object.keys(event.tokens).every((key) => counters.includes(key)), label);
      assert(Object.values(event.tokens).every((value) => Number.isSafeInteger(value) && value >= 0), label);
      assert(!(entrada_cache > entrada) && !(raciocinio > saida), label);
    }
  }
  previousTime = time;
}

for (const task of tasks.values()) {
  if (task.estado === 'concluida') assert(events.some((event) => event.tarefa === task.id && event.tipo === 'resultado'), `${task.id}: resultado em falta no histórico`);
}

if (process.argv.includes('--proximas') || process.argv.includes('--sessao')) {
  const actionable = queue.tarefas
    .filter((task) => ['aberta', 'em_curso', 'em_revisao'].includes(task.estado)
      && task.dependencias.every((dependency) => tasks.get(dependency).estado === 'concluida'))
    .sort((a, b) => priorities.indexOf(a.prioridade) - priorities.indexOf(b.prioridade))
    .map(({ id, titulo, prioridade, estado, responsavel, proximo_passo }) => ({ id, titulo, prioridade, estado, responsavel, proximo_passo }));
  if (process.argv.includes('--sessao')) {
    const pending = queue.tarefas.filter(t => t.estado !== 'concluida');
    console.log(`${tasks.size - pending.length}/${tasks.size} tarefas concluídas. ${actionable.length} executáveis.`);
    for (const { id, titulo, prioridade, proximo_passo } of actionable) {
      const task = tasks.get(id);
      const last = productEvents.findLast(e => e.tarefa === id);
      const missing = task.criterios.filter(c => !task.evidencias.some(e => e.criterio === c.id && e.verificado === true));
      console.log(`\n${prioridade} ${id} · ${titulo}${task.critica ? ' [auditoria]' : ''}`);
      if (last) console.log(last.descricao, last.referencia || '');
      if (missing.length) console.log('Por verificar:', missing.map(c => c.id).join(', '));
      console.log('A seguir:', proximo_passo);
    }
    for (const task of pending.filter(t => !actionable.some(a => a.id === t.id))) {
      const waiting = task.dependencias.filter(id => tasks.get(id).estado !== 'concluida');
      console.log(`\n${task.id} · ${task.bloqueio || 'Aguarda ' + waiting.join(', ')}\n${task.proximo_passo}`);
    }
  } else console.log(JSON.stringify(actionable, null, 2));
} else {
  console.log(`Orquestração válida: ${tasks.size} tarefas, ${events.length} eventos.`);
}
