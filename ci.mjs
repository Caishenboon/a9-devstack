import firstLine from './first-line.cjs'
import assert from 'node:assert/strict'
import {spawnSync,spawn} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync,appendFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {generateKeyPairSync,sign} from 'node:crypto'
import {sha} from './agent.mjs'
import {migrate} from './upgrade.mjs'
const drill=JSON.parse(readFileSync('docs/index-drill.json'))
assert.equal(sha(readFileSync('docs/index-drill.json')),'9c9a765b2317d60c2905b5d7246ef61f0c58c2b9adbdfd531a6995474fe6fcdf')
assert(process.platform==='linux'&&process.arch==='x64')
const run=(code,...args)=>{
 const p=spawnSync(process.execPath,args,{encoding:'utf8',timeout:25000})
 assert.equal(p.status,code,args[0]+' '+(code?'':p.stderr))
 return p.stdout.trim()
}
console.log(run(0,'doctor.mjs'))
console.log(run(0,'platform-test.mjs'))
const policy=JSON.parse(readFileSync('docs/policy-v2.json'))
for(const [name,hash] of Object.entries(policy.files))assert.equal(sha(readFileSync(name)),hash)
assert.equal(policy.prior,JSON.parse(readFileSync('docs/gate-v1.json')).priorPin)
const old=resolve('.')
assert.equal(process.argv.length,2,'Use compat.mjs for the historical operator')
console.log('Policy v2 only. Registry index drill, no historical runtime involved.')
const t=mkdtempSync(join(tmpdir(),'drill-')),s=join(t,'state'),app=join(t,'release'),r='change-01',target='explicit-worker'
const op=(dir,code,cmd,...args)=>run(code,join(dir,'operate.mjs'),cmd,s,...args)
const a=(...args)=>JSON.parse(op(old,0,...args)),b=(...args)=>JSON.parse(op(app,0,...args))
const up=mode=>run(0,join(app,'upgrade.mjs'),mode,s)
let n=0,start=Date.now()
function pass(){
 const ms=Date.now()-start
 assert(ms<drill.deadlinePerScenarioMs)
 console.log('PASS',n+1,ms+'ms',drill.cases[n++])
 start=Date.now()
}
try{
 run(0,'install.mjs','install',app)
 const k=generateKeyPairSync('ed25519'),file=join(t,'spec'),spec={request:r,goal:'Check release inventory',rule:{kind:'witness/1',publicKey:k.publicKey.export({format:'pem',type:'spki'})},gate:'OWNER_REQUIRED'}
 writeFileSync(file,JSON.stringify(spec))
 a('init');a('bind','Lab','fixture',target,'submit,observe,artifact')
 const plan=['plan','Lab',target,file],initial=a(...plan)
 up('up');assert.deepEqual(b(...plan),initial);assert.equal(b('board').rows.length,1)
 const pin=run(0,'receipt.mjs','pin',s,r)
 pass()
 const hold=b('triage',r,'0','0','P0','hold')
 up('down');assert.deepEqual(a('handoff',r).notes,hold);op(old,2,'claim',r)
 pass()
 run(71,'--input-type=module','-e',"import {migrate} from './upgrade.mjs';migrate(process.argv[1],'up',()=>process.exit(71))",s)
 assert.equal(migrate(s,'status'),0);up('up');assert.deepEqual(b('handoff',r).notes,hold)
 pass()
 b('triage',r,'0',String(hold.seq),'P1','')
 b('claim',r);up('down');op(old,2,'claim',r)
 const uncertain=a('handoff',r)
 assert.equal(uncertain.events.length,2);assert.equal(uncertain.evidence.status,'UNCERTAIN')
 up('up');op(app,2,'claim',r);assert.deepEqual(b('handoff',r),uncertain)
 pass()
 const data=readFileSync('example.json'),ev=(...x)=>b('event',r,target,'turn-1',...x)
 ev('ADMITTED');ev('UNKNOWN');ev('RUNNING')
 ev('COMPLETED','a'.repeat(40),sha(data),String(data.length))
 b('freeze',r,'example.json')
 const w=join(t,'proof'),challenge=b('challenge',r)
 writeFileSync(w,JSON.stringify({outcome:'PASS',signature:'0'.repeat(128)}));op(app,2,'review',r,w)
 writeFileSync(w,JSON.stringify({outcome:'PASS',signature:sign(null,Buffer.from(challenge.pass,'base64'),k.privateKey).toString('hex')}))
 assert.equal(b('review',r,w).status,'WAIT_OWNER')
 const receipt=join(t,'receipt'),raw=run(0,'receipt.mjs','export',s,r)
 writeFileSync(receipt,raw)
 const verify=(code,p=pin,f='example.json',id=r)=>run(code,'receipt.mjs','verify',receipt,id,p,f)
 const v=JSON.parse(verify(0));assert(v.externalWitness&&v.subject===challenge.subject&&v.release===false)
 verify(2,pin,file);verify(2,'0'.repeat(64));verify(2,pin,'example.json','wrong')
 writeFileSync(receipt,raw.replace('Check release','Fake release'));verify(2)
 pass()
 const manifest=join(app,'SHA256SUMS'),orig=readFileSync(manifest)
 appendFileSync(manifest,'bad');run(1,join(app,'doctor.mjs'));run(1,'install.mjs','uninstall',app)
 writeFileSync(manifest,orig)
 const before=b('handoff',r)
 run(0,'install.mjs','uninstall',app);assert(!existsSync(app));assert.deepEqual(a('handoff',r),before)
 pass()
 const host=spawn(process.execPath,['server.mjs',s],{stdio:['ignore','pipe','inherit']})
 try{
 const u=new URL(await firstLine(host.stdout))
 const post=async(op,origin=u.origin,token=u.hash.slice(1))=>(await fetch(u.origin+'/api',{method:'POST',headers:{origin,'Content-Type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify({op}),signal:AbortSignal.timeout(4000)})).status
 assert.equal(await post('board'),200);assert.equal(await post('board','https://invalid.example'),403)
 assert.equal(await post('board',u.origin,''),403)
 for(const name of ['approve','publish','claim','event','execute'])assert.equal(await post(name),409)
 }finally{const exit=once(host,'exit');host.kill();await exit}
 pass()
 if(process.env.DESKTOP==='1'){
 console.log(run(0,'browser-test.cjs','zh'));pass()
 }else console.log('SKIP 8 optional browser')
 console.log(n+'/8, release=false')
}finally{rmSync(t,{recursive:true,force:true})}
