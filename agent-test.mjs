import {open,initialize,sha,envelope,encode,dispatch,webcodex} from './agent.mjs'
import assert from 'node:assert/strict'
import {generateKeyPairSync} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
const key=()=>generateKeyPairSync('ed25519')
const a=key(),b=key(),rogue=key()
const pem=k=>k.publicKey.export({type:'spki',format:'pem'})
const t=mkdtempSync(join(tmpdir(),'dispatch-test-')),dir=join(t,'state')
const config={provider:'fixture',target:'exact',collector:pem(a),reviewer:pem(b)}
const intent={v:1,request:'r1',provider:'fixture',target:'exact',message:'Goal 1',policy:sha('policy')}
const artifact=Buffer.from('agent result')
let n=0,db
function ok(name,test){assert.ok(test);console.log(++n,name)}
function deny(name,f){assert.throws(f);ok(name,true)}
const state=()=>db.inspect(intent.request).state
function event(kind,outcome,k=a,over={}){
 const s=state()
 return envelope({kind,request:intent.request,fingerprint:s.fingerprint,provider:'fixture',target:'exact',
 turn:s.turn??'turn-'+intent.request,revision:s.revision,outcome,
 evidence:kind==='candidate'?sha(artifact):kind==='review'?sha(encode([s.subject,outcome])):sha('raw-'+outcome),...over},k.privateKey)
}
const send=(e,x)=>db.apply(intent.request,e,x)
const start=id=>{intent.request=id;db.plan(intent);db.claim(id);send(event('admission','ADMITTED'))}
try{
 deny('key reuse',()=>initialize(dir,{...config,reviewer:pem(a)}))
 initialize(dir,config)
 db=open(dir)
 deny('target',()=>db.plan({...intent,target:'other'}))
 deny('unsupported provider',()=>db.plan({...intent,provider:'other'}))
 deny('unknown action',()=>db.plan({...intent,publish:true}))
 ok('new',db.plan(intent).status==='READY')
 ok('duplicate plan',db.plan(intent).revision===0)
 deny('key conflict',()=>db.plan({...intent,message:'new'}))
 db.claim('r1');db.close();db=open(dir)
 ok('interrupted before response',state().status==='UNCERTAIN')
 deny('blind resend',()=>db.claim('r1'))
 deny('unsigned',()=>send({body:{kind:'admission'}}))
 deny('forged',()=>send(event('admission','ADMITTED',rogue)))
 deny('wrong target',()=>send(event('admission','ADMITTED',a,{target:'other'})))
 deny('stale revision',()=>send(event('admission','ADMITTED',a,{revision:0})))
 deny('no admission',()=>send(event('observation','COMPLETED')))
 const admission=event('admission','ADMITTED')
 ok('recovered admission',send(admission).status==='ADMITTED')
 ok('receipt dedup',send(admission).revision===2)
 deny('wrong turn',()=>send(event('observation','RUNNING',a,{turn:'other'})))
 deny('invented success',()=>send(event('observation','PASS')))
 ok('running',send(event('observation','RUNNING')).status==='RUNNING')
 deny('replay admission',()=>send(admission))
 ok('unknown',send(event('observation','UNKNOWN')).status==='UNKNOWN')
 deny('retry unknown',()=>db.claim('r1'))
 ok('completed only',send(event('observation','COMPLETED')).status==='COMPLETED')
 deny('terminal regression',()=>send(event('observation','RUNNING')))
 deny('wrong bytes',()=>send(event('candidate','RECEIVED'),Buffer.from('different')))
 ok('frozen',send(event('candidate','RECEIVED'),artifact).status==='CANDIDATE')
 deny('collector self review',()=>send(event('review','PASS'),artifact))
 deny('old subject',()=>send(event('review','PASS',b,{evidence:sha('other')}),artifact))
 deny('changed after review',()=>send(event('review','PASS',b),Buffer.from('x')))
 ok('review',send(event('review','PASS',b),artifact).status==='WAIT_OWNER')
 deny('model approval',()=>send(event('approval','APPROVED',b)))
 ok('release denied',!state().release&&!db.inspect('r1').capabilities.publish)
 for(const status of ['FAILED','CANCELLED']){
  start(status)
  ok(status,send(event('observation',status)).status===status)
  deny(status+' no candidate',()=>send(event('candidate','RECEIVED'),artifact))
 }
 start('reject');send(event('observation','COMPLETED'));send(event('candidate','RECEIVED'),artifact)
 ok('negative review',send(event('review','FAIL',b),artifact).status==='REJECTED')
 intent.request='timeout';db.plan(intent)
 let sent=0
 const r=await dispatch(db,'timeout',()=>{sent++;return new Promise(()=>{})},()=>{},10)
 ok('timeout',r.status==='UNCERTAIN'&&sent===1)
 await assert.rejects(dispatch(db,'timeout',()=>{sent++},()=>{}))
 ok('no duplicate after timeout',sent===1)
 deny('turn reuse',()=>send(event('admission','ADMITTED',a,{turn:'turn-r1'})))
 intent.request='conflict';db.plan(intent)
 const concurrent=()=>new Promise(resolve=>{
  const p=spawn(process.execPath,['--input-type=module','-e',"import {open} from './agent.mjs';const h=open(process.argv[1]);try{h.claim('conflict')}catch{process.exitCode=2}finally{h.close()}",dir])
  p.on('close',resolve)
 })
 ok('two writers one claim',(await Promise.all([concurrent(),concurrent()])).sort().join()==='0,2')
 intent.request='success';db.plan(intent)
 const result=await dispatch(db,'success',async x=>x.intent.request,(raw)=>event('admission','ADMITTED',a,{turn:raw}))
 ok('injected adapter',result.status==='ADMITTED')
 const v=webcodex(null,{})
 ok('missing manifest',!v.send&&v.jobObservation==='BLOCKED')
 ok('no unsupported controls',!v.pause&&!v.cancel&&!v.release)
 console.log('PASS',n)
}finally{db?.close();rmSync(t,{recursive:true,force:true})}
