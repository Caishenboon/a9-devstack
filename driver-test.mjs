import {fixture,prepare} from './example.mjs'
import {drive,resume,operator} from './driver.mjs'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {sha} from './agent.mjs'
assert.equal(sha(readFileSync('docs/gate-v1.json')),'99ddc4c88ab07fe9c7f52057a66ecb4eb0544da5b9e954b2c765b00c4e2eabe8')
const tmp=mkdtempSync(join(tmpdir(),'adapter-'))
try{
 for(const [name,expected] of Object.entries({success:'WAIT_OWNER',lost:'UNCERTAIN',wrongRequest:'UNCERTAIN',wrongTarget:'UNCERTAIN',extra:'UNCERTAIN',wrongTurn:'ADMITTED',badStatus:'ADMITTED',unknown:'UNKNOWN',badDigest:'COMPLETED',failure:'FAILED',cancel:'CANCELLED',bounded:'RUNNING'})){
  const root=join(tmp,name),scope=prepare(root),tr=fixture()
  const {submit,observe}=tr
  await assert.rejects(drive(root,{...scope,fingerprint:'0'.repeat(64)},tr))
  assert.equal(tr.sends,0)
  tr.submit=async(...args)=>{
   const r=await submit(...args)
   if(name==='lost')throw Error('lost after submit')
   return {...r,...({wrongRequest:{request:'other'},wrongTarget:{target:'other'},extra:{approved:true}}[name]||{})}
  }
  tr.observe=async(...args)=>{
   const r=await observe(...args)
   if(name==='bounded')return {project:r.project,provider:r.provider,request:r.request,target:r.target,turn:r.turn,status:'RUNNING'}
   if(name==='badDigest'&&r.status==='COMPLETED')r.digest='0'.repeat(64)
   return {...r,...({wrongTurn:{turn:'other'},badStatus:{status:'GREEN'},unknown:{status:'UNKNOWN'},failure:{status:'FAILED'},cancel:{status:'CANCELLED'},bounded:{status:'RUNNING'}}[name]||{})}
  }
  const action=drive(root,scope,tr)
  if(['success','unknown','failure','cancel','bounded'].includes(name))assert.equal((await action).release,false)
  else await assert.rejects(action)
  const read=()=>operator(root,'summary',scope.request)
  const before=read()
  assert.equal(before.states.at(-1),expected)
  assert.equal(before.release,false)
  await assert.rejects(drive(root,scope,tr))
  assert.deepEqual(read(),before)
  await assert.rejects(resume(root,scope,tr,'other'))
  if(name==='bounded'||name==='unknown'){
   tr.observe=observe
   const resumed=await resume(root,scope,tr,'fixture-run-1')
   assert.equal(resumed.states.at(-1),'WAIT_OWNER')
  }
  assert.equal(tr.sends,1)
  console.log('PASS',name,expected,'one send, replay denied')
 }
}finally{rmSync(tmp,{recursive:true,force:true})}
