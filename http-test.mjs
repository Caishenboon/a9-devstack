import firstLine from './first-line.cjs'
import {spawn,spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import http from 'node:http'
const dir=mkdtempSync(join(tmpdir(),'http-')),root=join(dir,'private')
let child,origin,headers,count=0
const check=(msg,condition)=>{assert.ok(condition,msg);console.log(++count,msg)}
async function start(){
 child=spawn(process.execPath,['server.mjs',root],{stdio:['ignore','pipe','inherit']})
 const url=new URL(await firstLine(child.stdout))
 origin=url.origin
 headers={origin,authorization:'Bearer '+url.hash.slice(1),'content-type':'application/json'}
 check('loopback',url.hostname==='127.0.0.1'&&url.hash.length===65)
}
async function stop(){
 const exit=once(child,'exit');child.kill('SIGTERM');await exit;child=null
}
const post=(q,h={})=>fetch(origin+'/api',{method:'POST',headers:{...headers,...h},body:JSON.stringify(q)})
async function api(q){
 const r=await post(q)
 assert.equal(r.status,200,q.op);return r.json()
}
const cli=(...args)=>spawnSync(process.execPath,['operate.mjs',args[0],root,...args.slice(1)],{encoding:'utf8',timeout:7000})
const board={op:'board'},request='test-one',project='local',target='exact-target'
const artifact=Buffer.from('report\n')
const digest=createHash('sha256').update(artifact).digest('hex')
const spec={request,goal:'Generate <example> text',rule:{kind:'bytes/1',sha256:digest},gate:'OWNER_REQUIRED'}
const plan={op:'plan',project,target,spec}
const bind={op:'bind',project,target,provider:'fixture'}
const handoff={op:'handoff',request}
try{
 await start()
 const home=await fetch(origin)
 check('no secrets in HTML',home.ok&&!(await home.text()).includes(headers.authorization.slice(7)))
 check('CSP and no cache',home.headers.get('content-security-policy').includes("frame-ancestors 'none'")&&home.headers.get('cache-control')==='no-store')
 for(const path of ['/console.js','/ui.css','/Geist.woff2','/GeistMono.woff2','/SourceHanSansCN.woff2','/Adobe-OFL.txt','/Geist-OFL.txt','/THIRD_PARTY.md'])check(path,(await fetch(origin+path)).ok)
 for(const path of ['/api','/server.mjs','/registry.sqlite','/private/0.key','/../operate.mjs','/console.js?x=1'])check('deny '+path,(await fetch(origin+path)).status===404)
 check('host pin',await new Promise(resolve=>http.get(origin,{headers:{host:'example.invalid'}},r=>{r.resume();resolve(r.statusCode===403)})))
 for(const h of [{authorization:''},{origin:'null'},{origin:'http://example.invalid'},{'content-type':'text/plain'},{'sec-fetch-site':'cross-site'}])check('request guard '+Object.keys(h)[0],(await post(board,h)).status===403)
 check('reject oversized request',(await post({op:'board',junk:'x'.repeat(17000)})).status===413)
 for(const op of ['claim','exec','publish','merge','approve','event','freeze','review','stop','delete','file'])check('no HTTP '+op,(await post({op})).status===409)
 check('empty',(await api(board)).rows.length===0)
 check('no unknown target',(await post(plan)).status===409)
 await api(bind)
 check('no duplicate binding',(await post(bind)).status===409)
 check('unknown field',(await post({...plan,role:'admin'})).status===409)
 check('injection',(await post({...plan,spec:{...spec,goal:'<script>alert(1)</script>'}})).status===409)
 check('mandatory gate',(await post({...plan,spec:{...spec,gate:'BYPASS'}})).status===409)
 check('planned',(await api(plan)).status==='READY')
 check('replay',(await api(plan)).status==='READY'&&(await api(board)).rows.length===1)
 const triage={op:'triage',request,priority:'P0',revision:0,seq:0,blocker:'pending input'}
 const race=await Promise.all([post(triage),post(triage)])
 check('optimistic concurrency',race.map(x=>x.status).sort().join()==='200,409')
 check('blocked at CLI',cli('claim',request).status===2)
 check('remember theme',(await api({op:'theme',theme:'light'})).theme==='light')
 check('unknown theme',(await post({op:'theme',theme:'custom'})).status===409)
 const prev=headers.authorization
 await stop()
 await start()
 check('old token invalid',(await post(board,{authorization:prev})).status===403)
 check('theme survived restart',(await api(board)).theme==='light')
 const row=(await api(board)).rows[0]
 check('priority and blocker survive',row.notes.priority==='P0'&&row.notes.blocker==='pending input')
 await api({...triage,seq:row.notes.seq,blocker:''})
 check('claim once',cli('claim',request).status===0&&cli('claim',request).status===2)
 check('uncertain on board',(await api(board)).rows[0].status==='UNCERTAIN')
 check('stale triage denied',(await post({...triage,seq:2})).status===409)
 check('admit',cli('event',request,target,'T','ADMITTED').status===0)
 check('terminal',cli('event',request,target,'T','COMPLETED','1'.repeat(40),digest,String(artifact.length)).status===0)
 const {writeFileSync}=await import('node:fs')
 const path=join(dir,'artifact.txt');writeFileSync(path,artifact)
 check('freeze',cli('freeze',request,path).status===0)
 check('review',cli('review',request).status===0)
 const out=await api(handoff)
 check('export scope',out.evidence.status==='WAIT_OWNER'&&out.evidence.artifact===digest&&out.events.length===6&&out.changes.length===2)
 check('no hidden authority',out.release===false&&out.approval==='NOT_COLLECTED'&&out.repository==='UNVERIFIED'&&!out.artifactIncluded)
 check('no secrets leaked',!JSON.stringify(out).includes('PRIVATE KEY')&&!JSON.stringify(out).includes(root))
 check('bad task refused',(await post({op:'handoff',request:'../'})).status===409)
 const {DatabaseSync}=await import('node:sqlite')
 const {readdirSync}=await import('node:fs')
 const db=new DatabaseSync(join(root,readdirSync(root).find(x=>x.length===36),'agent.db'))
 db.exec('DELETE FROM history WHERE n=3');db.close()
 check('missing evidence not green',(await api(board)).rows[0].status==='UNVERIFIED')
 check('damaged receipt blocks export',(await post(handoff)).status===409)
 await stop()
 console.log('PASS',count,'HTTP checks')
}finally{if(child)await stop();rmSync(dir,{recursive:true,force:true})}
