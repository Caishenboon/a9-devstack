// Offline attestation. Authenticate the expected pin before dispatch.
import {execFileSync} from 'node:child_process'
import {readFileSync,lstatSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {verify,createPublicKey} from 'node:crypto'
import {check,encode,envelope,sha} from './agent.mjs'
import {content,decide,validate,fields} from './rules.mjs'
const pin=b=>sha(encode(['receipt/1',b.keys,b.intent]))
const read=(file,max)=>{
 const s=lstatSync(file)
 check(s.isFile()&&s.size>0&&s.size<=max)
 const bytes=readFileSync(file);check(bytes.length===s.size);return bytes
}
function audit(env,expected,id,bytes){
 fields(env,['body','signature'])
 const b=env.body,{keys,intent:i,report:r,route,spec}=b
 check(b.v===1&&pin(b)===expected&&i.request===id&&spec.request===id&&r.request===id)
 const valid=(e,key)=>/^[a-f0-9]{128}$/.test(e.signature)&&verify(null,encode(e.body),key,Buffer.from(e.signature,'hex'))
 check(valid(env,keys[0])&&keys.length===2&&keys[0]!==keys[1])
 validate(spec)
 const s=r.evidence
 check(r.pinned===true&&r.release===false&&s.release===false&&r.approval==='NOT_COLLECTED'&&!r.notes.blocker)
 check(i.policy===sha(encode([route,spec,r.sourceHash]))&&i.policy===r.policy&&sha(encode(i))===s.fingerprint)
 check(r.goal===spec.goal&&JSON.stringify(r.rule)===JSON.stringify(spec.rule)&&r.gate===spec.gate&&r.project===route.project&&r.target===i.target&&r.provider===i.provider)
 const ev=r.events
 check(s.status==='WAIT_OWNER'&&s.revision===ev.length-1&&ev.length>=6&&ev[0].status==='READY'&&ev[0].data.fingerprint===s.fingerprint&&ev[1].status==='UNCERTAIN')
 const subject=sha(encode([s.fingerprint,s.turn,s.terminal,s.artifact,i.policy]))
 check(subject===s.subject&&s.terminalRecord.digest===s.artifact&&s.terminal===sha(encode(s.terminalRecord)))
 for(let n=2;n<ev.length;n++){
 const e=ev[n],a=e.data.event??e.data,p=a.body,k=ev.length-n
 const kind=n===2?'admission':k===1?'review':k===2?'candidate':'observation'
 check(p.kind===kind&&valid(a,keys[Number(kind==='review')])&&p.revision===n-1&&p.turn===s.turn&&p.request===id&&p.fingerprint===s.fingerprint&&p.target===i.target&&p.provider===i.provider)
 if(k===1)check(p.outcome==='PASS'&&e.status==='WAIT_OWNER'&&p.evidence===sha(encode([subject,'PASS'])))
 else if(k===2)check(p.outcome==='RECEIVED'&&e.status==='CANDIDATE'&&p.evidence===s.artifact)
 else{
 const m=e.data.record
 check(m.target===i.target&&m.turn===s.turn&&m.status===p.outcome&&m.status===e.status&&sha(encode(m))===p.evidence)
 check(n===2?m.status==='ADMITTED':k===3?m.status==='COMPLETED'&&s.terminal===p.evidence:['RUNNING','UNKNOWN'].includes(m.status))
 }
 }
 content(bytes)
 check(bytes.length===s.terminalRecord.count&&sha(bytes)===s.artifact&&decide(spec.rule,bytes,subject,ev.at(-1).data.record)==='PASS')
 return {verified:true,request:id,subject,validator:spec.rule.kind,externalWitness:spec.rule.kind==='witness/1',release:false}
}
try{
 const [cmd,base,id,...args]=process.argv.slice(2)
 if(cmd==='verify'){
 check(args.length===2)
 const raw=new TextDecoder('utf-8',{fatal:true}).decode(read(base,4194304)).trim()
 const env=JSON.parse(raw);check(JSON.stringify(env)===raw)
 console.log(JSON.stringify(audit(env,args[0],id,read(args[1],16384))))
 }else{
 check(!args.length&&['pin','export'].includes(cmd))
 const cli=op=>JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('operate.mjs',import.meta.url)),op,base,id],{timeout:25000,maxBuffer:4194304}))
 const {route,spec,state}=cli('inspect'),report=cli('handoff')
 check(report.pinned&&state.revision===report.evidence.revision&&state.fingerprint===report.evidence.fingerprint)
 check(/^[a-f0-9-]{36}$/.test(route.slot))
 const keys=[0,1].map(n=>read(join(base,route.slot,n+'.key'),4096))
 const body={v:1,keys:keys.map(k=>createPublicKey(k).export({format:'pem',type:'spki'})),intent:state.intent,route,spec,report}
 if(cmd==='pin'){check(state.status==='READY'&&state.revision===0,'pin before claim only');console.log(pin(body))}
 else{
 check(state.status==='WAIT_OWNER'&&!report.notes.blocker)
 const out=JSON.stringify(envelope(body,keys[0]))
 check(Buffer.byteLength(out)<4194304)
 console.log(out)
 }
 }
}catch{console.error('Unverified receipt. No authority.');process.exitCode=2}
