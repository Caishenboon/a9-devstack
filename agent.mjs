// One directory per trusted dispatch scope. No network or model credentials.
import {routeRoot} from './platform.mjs'
import { DatabaseSync } from 'node:sqlite'
import { createHash, createPublicKey, verify, sign } from 'node:crypto'
import { join } from 'node:path'
import { mkdirSync, realpathSync, lstatSync } from 'node:fs'

export const sha = bytes => createHash('sha256').update(bytes).digest('hex')
export function check(ok,reason='invalid'){ if(!ok) throw Error(reason) }
const id=x=>typeof x==='string' && /^[a-zA-Z0-9][a-zA-Z0-9:._-]{0,150}$/.test(x)
const digest=x=>typeof x==='string' && /^[a-f0-9]{64}$/.test(x)
const exact=(x,k)=>x && Object.getPrototypeOf(x)===Object.prototype &&
 Object.keys(x).length===k.length && k.every(n=>Object.hasOwn(x,n))
export const encode=x=>Buffer.from('dispatch/1\n'+JSON.stringify(x))
export const envelope=(body,key)=>({body,signature:sign(null,encode(body),key).toString('hex')})
function signed(e,key){
 check(exact(e,['body','signature']) && typeof e.signature==='string' &&
  /^[0-9a-f]{128}$/.test(e.signature) &&
  verify(null,encode(e.body),key,Buffer.from(e.signature,'hex')),'untrusted envelope')
 return e.body
}
export function initialize(root,{provider,target,collector,reviewer}){
 check(['thread','fixture','host'].includes(provider)&&id(target),'unsupported route')
 const a=createPublicKey(collector),b=createPublicKey(reviewer)
 check(a.asymmetricKeyType==='ed25519'&&b.asymmetricKeyType==='ed25519'&&!a.equals(b),'distinct roles')
 const dir=routeRoot(root,true)
 const db=new DatabaseSync(join(dir,'agent.db'))
 try{
  db.exec('CREATE TABLE frozen(id TEXT PRIMARY KEY, bytes BLOB); CREATE TABLE config(value TEXT); CREATE TABLE requests(id TEXT PRIMARY KEY, state TEXT); CREATE TABLE history(n INTEGER PRIMARY KEY, id TEXT, data TEXT); CREATE TABLE turns(turn TEXT PRIMARY KEY, id TEXT UNIQUE)')
  db.prepare('INSERT INTO config VALUES(?)').run(JSON.stringify({dir,provider,target,collector,reviewer}))
 }finally{db.close()}
}
export function open(root){
 const dir=routeRoot(root),file=join(dir,'agent.db')
 check(lstatSync(file).isFile(),'private host required')
 const db=new DatabaseSync(file,{open:true})
 db.exec('PRAGMA synchronous=FULL; PRAGMA busy_timeout=6000')
 const cfg=JSON.parse(db.prepare('SELECT value FROM config').get().value)
 check(cfg.dir===dir,'wrong state root')
 const read=request=>JSON.parse(db.prepare('SELECT state FROM requests WHERE id=?').get(request)?.state??'null')
 function transaction(request,fn){
  check(id(request),'request')
  db.exec('BEGIN IMMEDIATE')
  try{
   const save=(s,data)=>{
    db.prepare('INSERT OR REPLACE INTO requests VALUES(?,?)').run(request,JSON.stringify(s))
    db.prepare('INSERT INTO history(id,data) VALUES(?,?)').run(request,JSON.stringify({at:new Date().toISOString(),status:s.status,data}))
   }
   const result=fn(read(request),save)
   db.exec('COMMIT')
   return result
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 function plan(intent){
  check(exact(intent,['v','request','provider','target','message','policy'])&&intent.v===1&&
   intent.provider===cfg.provider&&intent.target===cfg.target&&digest(intent.policy)&&
   typeof intent.message==='string'&&intent.message.trim().length>0&&Buffer.byteLength(intent.message)<=4096,'invalid intent')
  const fingerprint=sha(encode(intent))
  return transaction(intent.request,(s,save)=>{
   if(s){check(s.fingerprint===fingerprint,'request conflict');return s}
   s={intent,fingerprint,status:'READY',turn:null,revision:0,release:false}
   save(s,{kind:'plan',fingerprint})
   return s
  })
 }
 function claim(request){
  return transaction(request,(s,save)=>{
   check(s?.status==='READY','do not resend')
   s.status='UNCERTAIN'
   s.revision++
   save(s,{kind:'claim'})
   return {intent:s.intent,fingerprint:s.fingerprint}
  })
 }
 function apply(request,event,bytes,record){
  return transaction(request,(s,save)=>{
   check(s,'unknown request')
   const review=event?.body?.kind==='review'
   const p=signed(event,review?cfg.reviewer:cfg.collector)
   check(exact(p,['kind','request','fingerprint','provider','target','turn','revision','outcome','evidence']) &&
    p.request===request&&p.fingerprint===s.fingerprint&&p.provider===cfg.provider&&p.target===cfg.target&&
    id(p.turn)&&digest(p.evidence),'wrong scope')
   if(s.lastSignature===event.signature)return s
   check(s.revision===p.revision,'stale')
   if(p.kind==='admission'){
    check(s.status==='UNCERTAIN'&&p.outcome==='ADMITTED','admission required')
    db.prepare('INSERT INTO turns VALUES(?,?)').run(p.turn,request)
    s.turn=p.turn
    s.status='ADMITTED'
   }else{
    check(s.turn===p.turn,'turn mismatch')
    if(p.kind==='observation'){
     check(['ADMITTED','RUNNING','UNKNOWN'].includes(s.status)&&
       ['RUNNING','COMPLETED','FAILED','CANCELLED','UNKNOWN'].includes(p.outcome),'observation denied')
     s.status=p.outcome
     if(s.status==='COMPLETED'){
      s.terminal=p.evidence
      if(record){check(sha(encode(record))===p.evidence,'terminal metadata');s.terminalRecord=record}
     }
    }else if(p.kind==='candidate'){
     check(s.status==='COMPLETED'&&p.outcome==='RECEIVED'&&Buffer.isBuffer(bytes)&&bytes.length>0&&
       bytes.length<=16384&&sha(bytes)===p.evidence,'invalid candidate')
     db.prepare('INSERT INTO frozen VALUES(?,?)').run(request,bytes)
     s.artifact=p.evidence
     s.subject=sha(encode([s.fingerprint,s.turn,s.terminal,s.artifact,s.intent.policy]))
     s.status='CANDIDATE'
    }else{
     check(review&&s.status==='CANDIDATE'&&['PASS','FAIL'].includes(p.outcome)&&
       Buffer.isBuffer(bytes)&&sha(bytes)===s.artifact&&
       p.evidence===sha(encode([s.subject,p.outcome])),'review mismatch')
     s.status=p.outcome==='PASS'?'WAIT_OWNER':'REJECTED'
    }
   }
   s.lastSignature=event.signature
   s.revision++
   save(s,record?{event,record}:event)
   return s
  })
 }
 function inspect(request){
  return transaction(request,s=>{
   check(s,'unknown request')
   const events=db.prepare('SELECT data FROM history WHERE id=? ORDER BY n').all(request).map(r=>JSON.parse(r.data))
   check(events.length===s.revision+1&&events[0]?.status==='READY'&&events[0]?.data.fingerprint===sha(encode(s.intent))&&s.fingerprint===events[0].data.fingerprint&&s.intent.request===request&&s.intent.provider===cfg.provider&&s.intent.target===cfg.target&&s.release===false,'broken plan')
   if(s.revision>0)check(events[1]?.status==='UNCERTAIN'&&events[1].data.kind==='claim','missing claim')
   for(let i=2;i<events.length;i++){
    const e=events[i],env=e.data.event??e.data
    const body=signed(env,env.body.kind==='review'?cfg.reviewer:cfg.collector)
    check(body.request===request&&body.revision===i-1&&body.turn===s.turn&&body.fingerprint===s.fingerprint&&body.target===cfg.target&&body.provider===cfg.provider,'broken receipt')
    const expected=body.kind==='candidate'?'CANDIDATE':body.kind==='review'?(body.outcome==='PASS'?'WAIT_OWNER':'REJECTED'):body.outcome
    check(e.status===expected,'wrong ledger state')
    if(e.status==='COMPLETED')check(s.terminal===body.evidence&&(!e.data.record||(sha(encode(e.data.record))===s.terminal&&sha(encode(s.terminalRecord))===s.terminal)),'terminal drift')
    if(body.kind==='candidate')check(body.evidence===s.artifact&&s.subject===sha(encode([s.fingerprint,s.turn,s.terminal,s.artifact,s.intent.policy])),'changed subject')
    if(body.kind==='review')check(body.evidence===sha(encode([s.subject,body.outcome])),'review drift')
   }
   check(events.at(-1).status===s.status,'unverified status')
   return {state:s,events,capabilities:{send:s.status==='READY',pause:false,cancel:false,approve:false,publish:false}}
  })
 }
 const artifact=request=>Buffer.from(db.prepare('SELECT bytes FROM frozen WHERE id=?').get(request).bytes)
 return {plan,claim,apply,inspect,artifact,close:()=>db.close()}
}
// The connector is injected by the trusted parent, never by an intent.
export async function dispatch(db,request,send,attest,timeout=5000){
 check(typeof send==='function'&&typeof attest==='function','missing adapter')
 const intent=db.claim(request)
 let timer
 try{
  const raw=await Promise.race([Promise.resolve().then(()=>send(intent)),new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error('timeout')),timeout)
  })])
  return db.apply(request,attest(raw,db.inspect(request).state))
 }catch{return db.inspect(request).state}finally{clearTimeout(timer)}
}
export function webcodex(manifest,refs){
 const m=manifest?.result??{}
 const admitted=(name,mode)=>m[name]?.effect===mode
 return {
  bootstrap:admitted('work_on_project','mutate')?'NON_IDEMPOTENT':'UNKNOWN',
  ledger:admitted('get_session_assignment','observe')&&admitted('complete_session_message','mutate')?'FENCE_REQUIRED':'UNKNOWN',
  jobObservation:id(refs?.job)&&admitted('observe_jobs','observe')?'EXPLICIT_JOB_ONLY':'BLOCKED',
  abort:admitted('stop_job','mutate')?'SEPARATE_CONFIRMATION':'UNKNOWN',
  validation:id(refs?.project)&&id(refs?.session)&&admitted('validation_summary','observe')?'LEDGER_ONLY':'BLOCKED',
  send:false,pause:false,cancel:false,release:false
 }
}
