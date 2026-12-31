import assert from 'node:assert/strict'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {PassThrough} from 'node:stream'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,rmSync,writeFileSync,renameSync,symlinkSync,chmodSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {generateKeyPairSync} from 'node:crypto'
import {drive,resume,reconcile,operator as op} from './driver.mjs'
import {prepare,fixture} from './example.mjs'
import {sha} from './agent.mjs'
import {migrate} from './upgrade.mjs'
import firstLine from './first-line.cjs'
const tmp=mkdtempSync(join(tmpdir(),'guards-')),id='example-001',turn='fixture-run-1'
const status=s=>op(s,'inspect',id).state.status
const test=(...args)=>spawnSync(process.execPath,args,{timeout:10000,encoding:'utf8'}).status
const begin=Date.now()
try{
 const split=new PassThrough(),line=firstLine(split)
 split.write('test');split.end('-url\nother\n')
 assert.equal(await line,'test-url')
 console.log('PASS fragmented startup line')
 for(const name of ['rejected','download','lost','witness','project','provider']){
  const s=join(tmp,name),tr=fixture()
  let scope
  if(name==='witness'){
   op(s,'init');migrate(s,'up');op(s,'bind','Example','fixture','fixture-worker','submit,observe,artifact')
   const publicKey=generateKeyPairSync('ed25519').publicKey.export({format:'pem',type:'spki'})
   const f=join(tmp,'external')
   writeFileSync(f,JSON.stringify({request:id,goal:'Require external review',rule:{kind:'witness/1',publicKey},gate:'OWNER_REQUIRED'}))
   const {fingerprint}=op(s,'plan','Example','fixture-worker',f)
   scope={request:id,project:'Example',provider:'fixture',target:'fixture-worker',fingerprint}
  }else scope=prepare(s)
  const {submit,observe,artifact}=tr
  assert.equal(test('receipt.mjs','pin',s,id),0)
  if(name==='rejected'){
   const wrong=Buffer.from('mismatch\n')
   tr.artifact=async()=>wrong
   tr.observe=async(...args)=>{const v=await observe(...args);return v.status==='COMPLETED'?{...v,count:wrong.length,digest:sha(wrong)}:v}
   assert.equal((await drive(s,scope,tr)).states.at(-1),'REJECTED')
  }else if(name==='download'){
   tr.artifact=async()=>{throw Error('download interrupted')}
   await assert.rejects(drive(s,scope,tr),/interrupted/)
   assert.equal(status(s),'COMPLETED')
   const before=op(s,'handoff',id)
   tr.observe=tr.submit=async()=>{throw Error('forbidden transport call')}
   tr.artifact=async()=>Buffer.from('changed')
   await assert.rejects(resume(s,scope,tr,turn))
   await assert.rejects(resume(s,scope,tr,'other'))
   assert.deepEqual(op(s,'handoff',id),before)
   tr.artifact=artifact
   assert.equal((await resume(s,scope,tr,turn)).states.at(-1),'WAIT_OWNER')
   assert.deepEqual(op(s,'handoff',id).events.slice(0,before.events.length),before.events)
  }else if(name==='lost'){
   let receipt
   tr.submit=async(...args)=>{receipt=await submit(...args);throw Error('lost')}
   await assert.rejects(drive(s,scope,tr),/lost/)
   await assert.rejects(resume(s,scope,tr,turn))
   await assert.rejects(reconcile(s,scope,async()=>({...receipt,target:'other'})))
   assert.equal(status(s),'UNCERTAIN')
   await reconcile(s,scope,async()=>receipt)
   await assert.rejects(reconcile(s,scope,async()=>receipt))
   assert.equal((await resume(s,scope,tr,turn)).states.at(-1),'WAIT_OWNER')
  }else if(name==='witness'){
   assert.equal((await drive(s,scope,tr)).states.at(-1),'CANDIDATE')
   assert.throws(()=>op(s,'review',id));assert.equal(status(s),'CANDIDATE')
  }else{
   tr.submit=async(...args)=>({...await submit(...args),[name]:'other'})
   await assert.rejects(drive(s,scope,tr));assert.equal(status(s),'UNCERTAIN')
  }
  assert.equal(test('receipt.mjs','pin',s,id),2)
  await assert.rejects(drive(s,scope,tr))
  assert.equal(tr.sends,1)
  console.log('PASS',name,'one claim, no late PIN')
 }
 const s=join(tmp,'lock');prepare(s)
 const p=spawn(process.execPath,['operate.mjs','plan',s,'Example','fixture-worker','-'],{timeout:4000})
 p.stdin.on('error',()=>{})
 const exit=once(p,'exit');p.stdin.write(Buffer.alloc(16385))
 assert.equal((await exit)[0],2)
 console.log('PASS stdin refused at 16385 without EOF')
 const db=new DatabaseSync(join(s,'registry.sqlite'))
 const host=spawn(process.execPath,['server.mjs',s],{stdio:['ignore','pipe','inherit']})
 try{
  const u=new URL(await firstLine(host.stdout))
  const post=async language=>fetch(u.origin+'/api',{method:'POST',headers:{origin:u.origin,'Content-Type':'application/json',authorization:'Bearer '+u.hash.slice(1)},body:JSON.stringify({op:'language',language}),signal:AbortSignal.timeout(8500)})
  db.exec('BEGIN IMMEDIATE')
  setTimeout(()=>db.exec('COMMIT'),650)
  assert.equal((await post('en')).status,200)
  chmodSync(s,0o755)
  assert.equal((await post('zh')).status,409)
  chmodSync(s,0o700)
  const link=join(s,'unsafe')
  symlinkSync(join(s,'registry.sqlite'),link)
  assert.equal((await post('zh')).status,409)
  rmSync(link)
  assert.equal(op(s,'board').language,'en')
  console.log('PASS held writer 650ms, unsafe permissions and symbolic link denied')
 }finally{const ended=once(host,'exit');host.kill();await ended}
 db.exec('BEGIN IMMEDIATE')
 const child=spawn(process.execPath,['upgrade.mjs','down',s])
 setTimeout(()=>db.exec('COMMIT'),650)
 assert.equal((await once(child,'exit'))[0],0)
 db.close()
 assert.equal(migrate(s,'up'),1)
 assert.throws(()=>migrate(s,'down',()=>{throw Error('stop')}))
 assert.equal(migrate(s,'status'),1)
 const path=join(s,op(s,'inspect',id).route.slot)
 renameSync(path,path+'.away')
 assert.throws(()=>migrate(s,'down'))
 assert.equal(migrate(s,'status'),1)
 renameSync(path+'.away',path)
 const before=op(s,'handoff',id)
 assert.equal(migrate(s,'down'),0);assert.deepEqual(op(s,'handoff',id),before)
 console.log('PASS index contention, interrupted rollback, missing route refusal and restored route recovery')
 const race=await Promise.all([1,2].map(async()=>{const proc=spawn(process.execPath,['operate.mjs','claim',s,id]);return (await once(proc,'exit'))[0]}))
 assert.deepEqual(race.sort(),[0,2])
 console.log('PASS concurrent claims, one winner. Suite ms',Date.now()-begin)
}finally{rmSync(tmp,{recursive:true,force:true})}
