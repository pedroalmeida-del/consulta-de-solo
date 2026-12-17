import {execFileSync,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const script=fileURLToPath(new URL('./pdm-turn.mjs',import.meta.url));
const dir=mkdtempSync(join(tmpdir(),'pdm-turn-'));
const remote=join(dir,'server.git'),a=join(dir,'a'),b=join(dir,'b');
const git=(cwd,...args)=>execFileSync('git',args,{cwd,stdio:'pipe'});
const commit=(cwd,...args)=>git(cwd,'-c','user.name=Teste PDM','-c','user.email=test@example.invalid','commit',...args);
const call=(cwd,...args)=>promisify(execFile)(process.execPath,[script,...args],{cwd});
const ticket=r=>r.stdout.match(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/)[0];
try{
  git(dir,'init','--bare','-b','main',remote);
  for(const path of [a,b]){
    git(dir,'clone',remote,path);
    git(path,'config','user.name','');
    git(path,'config','user.email','');
    if(path===a){
      commit(a,'--allow-empty','-m','início');
      git(a,'push','origin','main');
    }
  }
  assert.match((await call(a,'status')).stdout,/Livre/);
  git(a,'switch','-c','pendente');
  await assert.rejects(call(a,'start','codex'));
  git(a,'switch','main');
  git(a,'config','remote.origin.pushurl',b);
  await assert.rejects(call(a,'start','codex'));
  git(a,'config','--unset','remote.origin.pushurl');
  git(a,'config','status.showUntrackedFiles','no');
  const race=await Promise.allSettled([call(a,'start','codex'),call(b,'start','claude')]);
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
  const first=race.findIndex(r=>r.status==='fulfilled');
  await call([a,b][first],'finish',ticket(race[first].value));
  let old='invalid';
  for(const [path,name,other,next] of [[a,'codex',b,'claude'],[b,'claude',a,'codex'],[a,'codex',b,'claude']]){
    const id=ticket(await call(path,'start',name));
    await call(path,'check',id);
    await assert.rejects(call(other,'finish',id));
    await assert.rejects(call(other,'start',next));
    await assert.rejects(call(other,'finish',old));
    writeFileSync(join(path,'prova.txt'),id.length+' '+name+' '+old.length);
    await assert.rejects(call(path,'finish',id));
    git(path,'add','prova.txt');
    commit(path,'-m','prova');
    await assert.rejects(call(path,'finish',id));
    git(path,'push','origin','main');
    await call(path,'finish',id);
    await assert.rejects(call(other,'start',next));
    git(other,'pull','--ff-only','origin','main');
    old=id;
  }
  assert.match((await call(b,'status')).stdout,/Livre/);
  // Sessão que morre com a reserva: caduca sem sinal de vida e o outro orquestrador pode reservar.
  const env=min=>({cwd:undefined,env:{...process.env,PDM_TURN_TTL_MIN:String(min)}});
  const callTtl=(cwd,min,...args)=>promisify(execFile)(process.execPath,[script,...args],{...env(min),cwd});
  const dead=ticket(await call(b,'start','claude'));
  await assert.rejects(call(a,'start','codex'));
  assert.match((await call(a,'status')).stdout,/Ocupado por claude/);
  await new Promise(r=>setTimeout(r,1300));
  assert.match((await callTtl(a,.02,'status')).stdout,/caducada/);
  // Antes de ser substituída, a sessão original ainda pode renovar.
  await callTtl(b,.02,'check',dead);
  await assert.rejects(callTtl(a,.02,'start','codex'));
  await new Promise(r=>setTimeout(r,1300));
  const taken=ticket(await callTtl(a,.02,'start','codex'));
  await assert.rejects(call(b,'check',dead));
  await assert.rejects(call(b,'finish',dead));
  await call(a,'check',taken);
  await call(a,'finish',taken);
  assert.match((await call(b,'status')).stdout,/Livre/);
  console.log('Turnos OK · caducidade e renovação, corrida, ID inválido, alterações locais, commit pendente, clone atrasado e duas direções.');
}finally{
  rmSync(dir,{recursive:true,force:true});
}
