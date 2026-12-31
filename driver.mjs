// A trusted host imports this module. No discovery, arbitrary modules or command strings.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fields,content,hash,label} from './rules.mjs'
import {sha,check,encode} from './agent.mjs'
export function operator(root,command,...args){
 return JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('operate.mjs',import.meta.url)),command,root,...args],
  {encoding:'utf8',timeout:25000,stdio:['ignore','pipe','pipe']}))
}
const identity=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:._-]{0,150}$/.test(x)
// Only a verified native admission, never message text. No submission on this path.
export async function reconcile(root,scope,lookup){
 check(typeof lookup==='function')
 return advance(root,scope,{lookup},undefined)
}
export const drive=(root,scope,transport)=>advance(root,scope,transport,null)
export async function resume(root,scope,transport,turn){
 check(identity(turn),'exact turn required')
 return advance(root,scope,transport,turn)
}
async function advance(root,scope,transport,prior){
 fields(scope,['project','provider','target','request','fingerprint'])
 const {project,provider,target,request,fingerprint}=scope
 check(label(project)&&label(request)&&identity(target)&&hash(fingerprint))
 const call=(cmd,...args)=>operator(root,cmd,request,...args)
 const {route,state}=call('inspect')
 check(route.project===project&&route.target===target&&route.provider===provider&&state.fingerprint===fingerprint,'scope')
 const summary=()=>call('summary')
 check(call('handoff').pinned,'restore pinned code')
 const context=Object.freeze({...scope})
 function accept(e,turn){
  const complete=e.status==='COMPLETED'
  fields(e,['project','provider','request','target','turn','status',...(complete?['head','digest','count']:[])])
  check(e.project===project&&e.provider===provider&&e.request===request&&e.target===target&&identity(e.turn),'wrong identity')
  check(turn?e.turn===turn&&['RUNNING','COMPLETED','FAILED','CANCELLED','UNKNOWN'].includes(e.status):e.status==='ADMITTED','wrong observation')
  if(complete)check(typeof e.head==='string'&&/^[0-9a-f]{40}$/.test(e.head)&&hash(e.digest)&&Number.isSafeInteger(e.count)&&e.count>0&&e.count<=16384)
  call('event',target,e.turn,e.status,...(complete?[e.head,e.digest,String(e.count)]:[]))
 }
 let turn=prior
 if(prior===undefined){
  check(state.status==='UNCERTAIN'&&!state.turn,'reconcile only an unconfirmed claim')
  const admission=await transport.lookup(context)
  accept(admission)
  return summary()
 }
 if(prior===null){
  check(state.status==='READY','reconcile first')
  const {intent,fingerprint:actual}=call('claim')
  check(actual===fingerprint&&intent.request===request&&intent.target===target&&intent.provider===provider)
  const receipt=await transport.submit(context,intent.message)
  accept(receipt)
  turn=receipt.turn
 }else check(state.turn===prior&&['ADMITTED','UNKNOWN','RUNNING','COMPLETED'].includes(state.status),'turn not resumable')
 async function finish(){
  const {state:s,events}=call('inspect')
  const m=s.terminalRecord
  check(s.status==='COMPLETED'&&s.turn===turn&&m&&m.turn===turn&&m.target===target&&m.status==='COMPLETED'&&sha(encode(m))===s.terminal&&sha(encode(events.at(-1).data.record))===s.terminal,'terminal binding')
  const data=await transport.artifact(context,turn)
  check(Buffer.isBuffer(data)&&data.length===m.count&&sha(data)===m.digest,'unmatched artifact')
  content(data)
  const tmp=mkdtempSync(join(tmpdir(),'review-'))
  try{
   const file=join(tmp,'artifact')
   writeFileSync(file,data,{flag:'wx',mode:0o600})
   call('freeze',file)
  }finally{rmSync(tmp,{recursive:true,force:true})}
  if(call('inspect').spec.rule.kind!=='witness/1'){
   try{call('review')}catch(e){
    if(e.status!==3)throw e
    const rejected=summary()
    check(rejected.states.at(-1)==='REJECTED'&&rejected.release===false,'unverified rejection')
    return rejected
   }
  }
  return summary()
 }
 if(state.status==='COMPLETED')return finish()
 for(let i=0;i<3;i++){
  const event=await transport.observe(context,turn)
  accept(event,turn)
  if(event.status==='RUNNING')continue
  return event.status==='COMPLETED'?finish():summary()
 }
 return summary()
}
