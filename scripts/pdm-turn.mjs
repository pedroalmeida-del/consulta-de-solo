import {execFileSync} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs';

// A cooperative mutex across clones. No checkout, reset or forced update.
// A reserva caduca sem sinal de vida: `check` renova-o; passado o prazo, o outro orquestrador pode reservar.
const ttlMin=Number(process.env.PDM_TURN_TTL_MIN)>0?Number(process.env.PDM_TURN_TTL_MIN):10,beatMin=Math.min(10,ttlMin/3);
const ageMin=state=>(Date.now()-Date.parse(state.seen||state.utc))/60000;
const expired=state=>!!state.owner&&!(ageMin(state)<ttlMin);
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',input:'',stdio:['pipe','pipe','pipe']}).trim();
const ref='refs/heads/codex/pdm-turno', main='refs/heads/main';
const digest=id=>createHash('sha256').update(id).digest('hex');
const key=id=>git('rev-parse','--git-path','pdm-turn-'+id);
const remote=name=>git('ls-remote','--refs','origin',name).split(/\s/)[0];
const [cmd,arg]=process.argv.slice(2);
function read(){
  const rev=remote(ref);
  if(!rev)return {rev,owner:null};
  git('fetch','--no-tags','--no-write-fetch-head','origin',ref);
  const state=JSON.parse(git('show','-s','--format=%B',rev));
  assert.ok(remote(ref)===rev,'Turno alterado durante a leitura. Repetir a consulta.');
  assert.ok(state.v===1 && [null,'codex','claude'].includes(state.owner));
  return {...state,rev};
}
function publish(previous,owner,id,base,beat=null){
  const tree=git('mktree'),now=new Date().toISOString();
  const state=beat?{v:1,owner,proof:beat.proof,base,utc:beat.utc,seen:now}:{v:1,owner,proof:owner?digest(id):null,base,utc:now,seen:now};
  // These empty coordination commits carry no project edits or personal identity.
  const next=git('-c','user.name=PDM Turno','-c','user.email=turno@pdm.invalid',
    'commit-tree',tree,...(previous.rev?['-p',previous.rev]:[]),'-m',JSON.stringify(state));
  git('push','--no-follow-tags','origin',next+':'+ref);
  assert.equal(remote(ref),next,'Reserva alterada em paralelo. Não editar.');
}
function cleanMain(){
  assert.ok(git('symbolic-ref','HEAD')===main,'Muda para main sem perder trabalho.');
  for(const name of ['MERGE_HEAD','REBASE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-merge','rebase-apply','sequencer']){
    assert.ok(!existsSync(git('rev-parse','--git-path',name)),'Operação Git em curso.');
  }
  assert.ok(!git('status','--porcelain','--untracked-files=all','--ignore-submodules=none'),'Preserva as alterações pendentes antes da transferência.');
  const base=git('rev-parse','HEAD');
  assert.equal(base,remote(main),'HEAD deve coincidir com a main do GitHub.');
  return base;
}
function run(){
  assert.ok(['start','status','check','finish'].includes(cmd),'status | start codex|claude | check ID | finish ID');
  const url=git('remote','get-url','--all','origin');
  assert.ok(!url.includes('\n')&&url===git('remote','get-url','--push','--all','origin'),'Verifica os destinos de leitura e escrita de origin.');
  const current=read();
  if(cmd==='status'){
    console.log(!current.owner?'Livre':expired(current)?'Reserva de '+current.owner+' caducada (sem sinal há '+Math.round(ageMin(current))+' min). Pode ser substituída com start.':'Ocupado por '+current.owner+' desde '+current.utc+' · último sinal há '+Math.round(ageMin(current))+' min',current.base||'');
    return;
  }
  if(cmd==='start'){
    assert.ok(['codex','claude'].includes(arg),'Indica codex ou claude.');
    assert.ok(!current.owner||expired(current),'Ocupado. Mantém apenas leitura.');
    if(current.owner)console.log('Reserva anterior de '+current.owner+' caducada e substituída.');
    const base=cleanMain(),id=randomUUID();
    const secret=randomUUID();
    writeFileSync(key(id),secret,{flag:'wx',mode:0o600});
    console.log('ID local para check e finish (aguarda confirmação): '+id);
    try {publish(current,arg,secret,base);}
    catch(e){
      if(read().proof!==digest(secret))unlinkSync(key(id));
      throw e;
    }
    console.log('Reserva confirmada para '+arg);
    return;
  }
  assert.ok(current.owner&&/^[a-f0-9-]{36}$/.test(arg)&&existsSync(key(arg))&&
    current.proof===digest(readFileSync(key(arg),'utf8')),'Reserva ausente ou de outra sessão.');
  if(cmd==='finish'){
    publish(current,null,null,cleanMain());
    unlinkSync(key(arg));
    console.log('Turno livre.');
  }else{
    // Sinal de vida: no máximo um registo de coordenação por intervalo.
    if(!(ageMin(current)<beatMin))publish(current,current.owner,null,current.base,current);
    console.log('Reserva confirmada para '+current.owner);
  }
}
try{run();}catch(e){
  console.error(e.code==='ERR_ASSERTION'?e.message:'Falhou o acesso Git ou a validação do turno. Verifica origin, permissões e status. Só leitura.');
  process.exitCode=1;
}
