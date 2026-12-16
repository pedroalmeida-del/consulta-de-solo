import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import { readFileSync, readdirSync, mkdirSync, writeFileSync, lstatSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const file = path => new URL(path, root);
const read = path => readFileSync(file(path), 'utf8').replace(/\r\n/g, '\n');
const write = process.argv.includes('--write');
const native = '.claude/agents/';
assert.equal(read('CLAUDE.md').trim(), '@AGENTS.md');
assert.ok(read('AGENTS.md').includes('scripts/pdm-turn.mjs'));
assert.doesNotMatch(read('.codex/config.toml'), /^\s*(?:agents\.)?(?:max_threads|max_concurrent_threads_per_session)\s*=/m);
const sources = readdirSync(file('.codex/agents/')).filter(f=>f.endsWith('.toml')).sort();
assert.ok(sources.includes('auditoria.toml'));
for(const path of ['.claude','.claude/agents']){
  if(existsSync(file(path)))assert.ok(lstatSync(file(path)).isDirectory());
  else if(write)mkdirSync(file(path));
}
const changes=[];
const expected = [];
for(const source of sources) {
  // Accept only the repository's literal, unescaped TOML subset. Fail on new fields.
  const text = read('.codex/agents/'+source);
  const fields = /^name = "([a-z][a-z0-9_-]*)"\ndescription = "([^"\\\n]+)"\ndeveloper_instructions = """\n([^\\]+?)\n"""\n?$/.exec(text);
  assert.ok(fields && !fields[3].includes('"""'), 'Rever conversão TOML de '+source);
  const [,name,description,body] = fields;
  assert.equal(name+'.toml', source);
  const id = name.replaceAll('_','-');
  assert.ok(!expected.includes(id+'.md'));
  expected.push(id+'.md');
  const output = ['---','name: '+id,'description: '+JSON.stringify(description),
    ...(name==='auditoria'?['tools: Read, Grep, Glob, WebFetch, WebSearch']:[]),
    '---','<!-- Gerado por scripts/agent-profiles.mjs a partir de .codex/agents/'+source+' -->',
    body,''].join('\n');
  const dest = native+id+'.md';
  if(existsSync(file(dest))){
    assert.ok(lstatSync(file(dest)).isFile() && read(dest).includes('<!-- Gerado por scripts/agent-profiles.mjs '), 'Preservar perfil manual em '+dest);
    if(read(dest)===output)continue;
  }
  changes.push({dest,output});
}
const extra=readdirSync(file(native),{recursive:true}).filter(f=>/\.md$/i.test(f)&&!expected.includes(f));
assert.deepEqual(extra,[],'Rever perfis Claude sem fonte Codex: '+extra.join(', '));
if(changes.length){
  assert.ok(write,'Perfis divergentes. Executar node scripts/agent-profiles.mjs --write');
  const dirty=execFileSync('git',['status','--porcelain','--untracked-files=all','--',native],{cwd:root,encoding:'utf8'});
  assert.ok(!dirty,'Preservar primeiro os perfis Claude modificados localmente.');
  for(const {dest,output} of changes)writeFileSync(file(dest),output);
}
assert.deepEqual(readdirSync(file(native),{recursive:true}).filter(f=>f.endsWith('.md')).sort(), expected.sort());
console.log(expected.length+' perfis equivalentes no disco. Execução nativa requer o respetivo cliente.');
