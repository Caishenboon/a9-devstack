// Trusted operator CLI. Route changes require another binding and a new goal.
import {registryRoot} from './platform.mjs'
import {DatabaseSync} from 'node:sqlite'
import {generateKeyPairSync,randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {openSync,closeSync,fstatSync,readSync,constants,readFileSync,writeFileSync,mkdirSync,lstatSync,realpathSync} from 'node:fs'
import {initialize,open,sha,check,encode,envelope} from './agent.mjs'
import {validate,content,decide,label,hash,challenge,safeText} from './rules.mjs'

const j=JSON.stringify
let output
const emit=x=>{output=j(x)}
function bounded(path){
 check(lstatSync(path).isFile(),'regular file only')
 const fd=openSync(path,constants.O_RDONLY|(constants.O_NOFOLLOW||0)|(constants.O_NONBLOCK||0))
 try{
  const stat=fstatSync(fd)
  check(stat.isFile()&&stat.size>0&&stat.size<=16384,'size')
  const buf=Buffer.alloc(stat.size)
  check(readSync(fd,buf,0,stat.size,0)===stat.size&&fstatSync(fd).size===stat.size,'incomplete read')
  return buf
 }finally{closeSync(fd)}
}
function boundedStdin(){
 const buf=Buffer.alloc(16385)
 let used=0
 while(used<buf.length){
  const n=readSync(0,buf,used,buf.length-used,null)
  if(!n)return buf.subarray(0,used)
  used+=n
 }
 throw Error('oversize stdin')
}
function jsonFile(path){
 const input=path==='-'?boundedStdin():bounded(path)
 check(input.length<=16384,'size')
 const raw=new TextDecoder('utf-8',{fatal:true}).decode(input).trim()
 const v=JSON.parse(raw)
 check(raw===j(v),'use compact JSON with unique keys')
 return v
}
const sourceHash=sha(encode(['agent.mjs','rules.mjs','operate.mjs','platform.mjs','windows-acl.ps1'].map(x=>sha(readFileSync(new URL('./'+x,import.meta.url))))))
const [op,base,...args]=process.argv.slice(2)
const arities={init:[0],language:[1],theme:[1],board:[0],triage:[5],handoff:[1],bind:[4],plan:[3],list:[0],claim:[1],inspect:[1],event:[4,7],freeze:[2],review:[1,2],challenge:[1],summary:[1]}
let registry,db
try{

 check(Object.hasOwn(arities,op)&&arities[op].includes(args.length),'unsupported command or arguments')
 const dir=registryRoot(base,op==='init'),reg=join(dir,'registry.sqlite')
 if(op!=='init')check(lstatSync(reg).isFile()&&lstatSync(reg).nlink===1,'missing registry')
 registry=new DatabaseSync(reg)
 registry.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL')
 const mutation=!['board','inspect','handoff','list','summary'].includes(op)
 if(mutation)registry.exec('BEGIN IMMEDIATE')
 if(mutation&&op!=='init'){
  for(const {item} of registry.prepare('SELECT item FROM goals').iterate())check(JSON.parse(item).sourceHash===sourceHash,'restore pinned operator')
 }
 if(op==='init')registry.exec('CREATE TABLE IF NOT EXISTS preferences(k TEXT PRIMARY KEY,v TEXT); CREATE TABLE IF NOT EXISTS triage(seq INTEGER PRIMARY KEY,request TEXT,priority TEXT,blocker TEXT,updated TEXT);CREATE INDEX IF NOT EXISTS triage_request ON triage(request,seq)')
 const notes=id=>registry.prepare('SELECT seq,priority,blocker,updated FROM triage WHERE request=? ORDER BY seq DESC LIMIT 1').get(id)??{seq:0,priority:'P2',blocker:'',updated:null}
 if(op==='init'){
  registry.exec('CREATE TABLE routes(project TEXT,target TEXT UNIQUE,route TEXT);CREATE TABLE goals(request TEXT PRIMARY KEY,item TEXT)')
  emit({created:true,release:false})
 }else if(op==='bind'){
  const [project,provider,target,permissions]=args
  check(label(project)&&['thread','fixture','host'].includes(provider)&&permissions==='submit,observe,artifact','required capabilities')
  const slot=randomUUID(),path=join(dir,slot)
  const keys=['collector','reviewer'].map(()=>generateKeyPairSync('ed25519'))
  const pub=k=>k.publicKey.export({type:'spki',format:'pem'})
  check(!registry.prepare('SELECT 1 FROM routes WHERE target=?').get(target),'already bound')
  initialize(path,{provider,target,collector:pub(keys[0]),reviewer:pub(keys[1])})
  for(const [n,k] of keys.entries())writeFileSync(join(path,n+'.key'),k.privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600,flag:'wx'})
  const route={project,provider,target,slot,permissions}
  registry.prepare('INSERT INTO routes VALUES(?,?,?)').run(project,target,j(route))
  emit({project,provider,target,permissions,release:false})
 }else if(op==='language'){
  check(['en','zh'].includes(args[0]),'language')
  registry.prepare("INSERT OR REPLACE INTO preferences VALUES('language',?)").run(args[0])
  emit({language:args[0]})
 }else if(op==='theme'){
  check(['dark','light'].includes(args[0]),'theme')
  registry.prepare("INSERT OR REPLACE INTO preferences VALUES('theme',?)").run(args[0])
  emit({theme:args[0]})
 }else if(op==='board'){
  const routes=registry.prepare('SELECT project,target,route FROM routes ORDER BY project,target').all().map(x=>({project:x.project,target:x.target,provider:JSON.parse(x.route).provider}))
  const rows=[]
  registry.exec('BEGIN')
  for(const {request,item} of registry.prepare('SELECT * FROM goals ORDER BY request').all()){
   const {route,spec,intent,sourceHash:pin}=JSON.parse(item)
   const row={project:route.project,target:route.target,request,goal:spec.goal,rule:spec.rule.kind,notes:notes(request),pinned:pin===sourceHash,release:false}
   let h
   try{
    h=open(join(dir,route.slot))
    const {state,events}=h.inspect(request)
    check(sha(encode(intent))===state.fingerprint&&intent.policy===sha(encode([route,spec,pin])),'binding')
    if(state.artifact)check(sha(h.artifact(request))===state.artifact,'artifact')
    rows.push({...row,status:state.status,revision:state.revision,turn:state.turn,updated:events.at(-1).at})
   }catch{rows.push({...row,status:'UNVERIFIED'})}finally{h?.close()}
  }
  registry.exec("COMMIT")
  emit({routes,rows,language:registry.prepare("SELECT v FROM preferences WHERE k='language'").get()?.v??null,theme:registry.prepare("SELECT v FROM preferences WHERE k='theme'").get()?.v??'dark',observed:new Date().toISOString(),release:false})
 }else if(op==='list'){
  const rows=[]
  for(const {request,item} of registry.prepare('SELECT * FROM goals ORDER BY request').all()){
   const {route}=JSON.parse(item)
   let status='UNVERIFIED'
   try{db=open(join(dir,route.slot));status=db.inspect(request).state.status} catch{}finally{db?.close();db=null}
   rows.push({project:route.project,target:route.target,request,status,release:false})
  }
  emit(rows)
 }else{
  let item,request
  if(op==='plan'){
   const [project,target,file]=args
   const row=registry.prepare('SELECT route FROM routes WHERE project=? AND target=?').get(project,target)
   check(row,'route not bound')
   const route=JSON.parse(row.route),spec=jsonFile(file)
   validate(spec)
   request=spec.request
   const message=['Request '+request,'Project '+project,spec.goal,spec.rule.kind==='layers/1'?'Input '+j(spec.rule.nodes):'','No merge, publication, approval or privileged operations.'].filter(Boolean).join('\n')
   check(Buffer.byteLength(message)<=4096,'message limit')
   const intent={v:1,request,provider:route.provider,target,message,policy:sha(encode([route,spec,sourceHash]))}
   item={spec,route,intent,sourceHash}
   registry.prepare('INSERT OR IGNORE INTO goals VALUES(?,?)').run(request,j(item))
   check(registry.prepare('SELECT item FROM goals WHERE request=?').get(request).item===j(item),'global id conflict')
  }else{
   request=args[0]
   item=JSON.parse(registry.prepare('SELECT item FROM goals WHERE request=?').get(request)?.item??'null')
   check(item,'unknown task')
  }
  const {route,spec,intent}=item
  const path=join(dir,route.slot)
  db=open(path)
  if(op==='plan')db.plan(intent)

  const snapshot=db.inspect(request),s=snapshot.state
  if(s.artifact)check(sha(db.artifact(request))===s.artifact,'artifact integrity')
  check(s.fingerprint===sha(encode(intent))&&intent.policy===sha(encode([route,spec,item.sourceHash])),'binding changed')
  if(!['inspect','summary','handoff'].includes(op))check(item.sourceHash===sourceHash,'restore pinned code')
  function attest(kind,turn,outcome,evidence,bytes,record){
   const p={kind,request,fingerprint:s.fingerprint,provider:route.provider,target:route.target,turn,revision:s.revision,outcome,evidence}
   const key=readFileSync(join(path,kind==='review'?'1.key':'0.key'))
   const after=db.apply(request,envelope(p,key),bytes,record)
   emit({request,revision:after.revision,status:after.status,subject:after.subject,release:false})
  }
  if(op==='claim'){
   check(!notes(request).blocker,'blocked')
   const c=db.claim(request)
    emit(c)
  }else if(op==='triage'){
   const [,revision,seq,priority,blocker]=args
   check(String(s.revision)===revision&&String(notes(request).seq)===seq&&/^P[0-3]$/.test(priority)&&blocker.length<=180,'stale metadata')
   if(blocker) safeText(blocker)
   registry.prepare('INSERT INTO triage(request,priority,blocker,updated) VALUES(?,?,?,?)').run(request,priority,blocker,new Date().toISOString())
    emit(notes(request))
  }else if(op==='handoff'){
   const {project,target,provider}=route
   const {intent:unused,...evidence}=s
   emit({schema:'handoff/4',project,target,provider,request,goal:spec.goal,rule:spec.rule,gate:spec.gate,policy:intent.policy,sourceHash:item.sourceHash,pinned:item.sourceHash===sourceHash,evidence,events:snapshot.events,notes:notes(request),changes:registry.prepare('SELECT seq,priority,blocker,updated FROM triage WHERE request=? ORDER BY seq').all(request),release:false,approval:'NOT_COLLECTED',repository:'UNVERIFIED',artifactIncluded:false})
  }
  else if(op==='event'){
   const [,target,turn,status,head,digest,count]=args
   check(target===route.target,'wrong target')
   const record={target,turn,status}
   if(status==='COMPLETED'){
    check(typeof head==='string'&&/^[0-9a-f]{40}$/.test(head)&&hash(digest)&&/^[1-9][0-9]{0,4}$/.test(count)&&Number(count)<=16384,'missing artifact facts')
    Object.assign(record,{claimedHead:head,digest,count:Number(count)})
   }else check(args.length===4,'unexpected evidence')
   attest(status==='ADMITTED'?'admission':'observation',turn,status,sha(encode(record)),undefined,record)
  }else if(op==='freeze'){
   const bytes=bounded(args[1])
   content(bytes)
   const record=s.terminalRecord
   check(record&&s.terminal===sha(encode(record))&&record.digest===sha(bytes)&&record.count===bytes.length,'terminal binding')
   attest('candidate',s.turn,'RECEIVED',sha(bytes),bytes)
  }else if(op==='challenge'){
   check(s.status==='CANDIDATE'&&spec.rule.kind==='witness/1','no witness request')
   emit({subject:s.subject,artifact:s.artifact,pass:challenge(s.subject,'PASS').toString('base64'),fail:challenge(s.subject,'FAIL').toString('base64')})
  }else if(op==='review'){
   check(s.status==='CANDIDATE'&&((spec.rule.kind==='witness/1')===(args.length===2)),'review contract')
   const bytes=db.artifact(request)
   check(sha(bytes)===s.artifact,'frozen bytes changed')
   const witness=args.length===2?jsonFile(args[1]):undefined
   const result=decide(spec.rule,bytes,s.subject,witness)
   attest('review',s.turn,result,sha(encode([s.subject,result])),bytes,witness)
   if(result==='FAIL')process.exitCode=3
  }else if(op==='summary'){
   emit({contract:'dispatch-summary/1',states:snapshot.events.map(e=>e.status),validator:spec.rule.kind,bytes:s.terminalRecord?.count,gate:'OWNER_REQUIRED',release:false})
  }else if(op==='inspect')emit({route,spec,...snapshot})
  else emit({request,status:s.status,fingerprint:s.fingerprint,provider:route.provider,target:route.target,message:intent.message,release:false})
 }
 if(mutation)registry.exec('COMMIT')
 console.log(output)
}catch(e){console.error('Blocked:',e.code||'invalid input or state');process.exitCode=2}
finally{db?.close();registry?.close()}
