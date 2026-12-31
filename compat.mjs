// Requires a separately authenticated RC.7 extraction. No other old code is supported here.
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {execFileSync,spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {sha,encode} from './agent.mjs'
const start=Date.now()
assert.equal(process.argv.length,3)
const a=resolve(process.argv[2]),b=resolve('.'),gate=JSON.parse(readFileSync('docs/gate-v1.json'))
const pin=d=>sha(encode(['agent.mjs','rules.mjs','operate.mjs','platform.mjs','windows-acl.ps1'].map(f=>sha(readFileSync(join(d,f))))))
assert.equal(pin(a),gate.priorPin);assert.notEqual(pin(b),pin(a))
assert.equal(readFileSync(join(a,'VERSION'),'utf8').trim(),'0.1.0-rc.7')
assert.equal(sha(readFileSync(join(a,'upgrade.mjs'))),'b7e875344cdb09cef720848486f9724a29ba65d6d4129b3782de6727f9e167af')
const t=mkdtempSync(join(tmpdir(),'policy-'))
const run=(dir,script,...args)=>execFileSync(process.execPath,[join(dir,script),...args],{timeout:6000,stdio:'pipe',encoding:'utf8'})
const op=(dir,c,s,...args)=>JSON.parse(run(dir,'operate.mjs',c,s,...args))
try{
 const s=join(t,'original'),id='example-001',target='fixture-worker'
 const A=(c,...x)=>op(a,c,s,...x),B=(c,...x)=>op(b,c,s,...x)
 A('init');run(a,'upgrade.mjs','up',s);A('bind','Lab','fixture',target,'submit,observe,artifact')
 A('plan','Lab',target,join(a,'example.json'));A('triage',id,'0','0','P0','Hold')
 const before=A('handoff',id)
 const {pinned,...other}=B('handoff',id)
 assert(!pinned);assert.deepEqual({...other,pinned:true},before)
 for(const [c,...args] of [['claim',id],['language','zh'],['triage',id,'0','1','P1',''],['plan','Lab',target,'example.json']])assert.throws(()=>B(c,...args))
 assert.throws(()=>run(b,'upgrade.mjs','down',s))
 assert.deepEqual(A('handoff',id),before)
 A('triage',id,'0','1','P1','');A('claim',id)
 const claimed=A('handoff',id)
 assert.equal(claimed.evidence.status,'UNCERTAIN')
 assert.deepEqual(B('handoff',id).events,claimed.events)
 assert.throws(()=>B('claim',id));assert.throws(()=>A('claim',id))
 const second=join(t,'current')
 op(b,'init',second);run(b,'upgrade.mjs','up',second)
 op(b,'bind',second,'Lab','fixture','second-worker','submit,observe,artifact')
 op(b,'plan',second,'Lab','second-worker','example.json')
 op(b,'triage',second,id,'0','0','P0','retain me')
 const current=op(b,'handoff',second,id)
 const death=spawnSync(process.execPath,['--input-type=module','-e',"import {migrate} from './upgrade.mjs';migrate(process.argv[1],'down',()=>process.exit(73))",second])
 assert.equal(death.status,73)
 assert.match(run(b,'upgrade.mjs','status',second),/version 1/)
 assert.deepEqual(op(b,'handoff',second,id),current)
 assert.deepEqual(A('handoff',id),claimed)
 const elapsed=Date.now()-start
 assert(elapsed<gate.deadlineMs)
 console.log(JSON.stringify({old:pin(a),current:pin(b),ms:elapsed,oldReadOnly:true,postClaimEvents:claimed.events.length,confirmedEventsLost:0,duplicateClaims:0,providerCalls:0,interruptedDown:'rolled back',release:false}))
}finally{rmSync(t,{recursive:true,force:true})}
