import {generateKeyPairSync,sign,createHash} from 'node:crypto'
import {mkdtempSync,writeFileSync,readFileSync,rmSync,symlinkSync,copyFileSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const tmp=mkdtempSync(join(tmpdir(),'operator-'))
const root=join(tmp,'private'),f=join(tmp,'goal'),file=join(tmp,'module')
const hash=b=>createHash('sha256').update(b).digest('hex')
const stamp='3'.repeat(40)
const rule={kind:'layers/1',nodes:[['test',['build']],['build',[]],['lint',[]]]}
const goal={request:'r',goal:'Calculate dependency batches',rule,gate:'OWNER_REQUIRED'}
let n=0,code='operate.mjs'
const json=v=>JSON.stringify(v)
function run(expected,...args){
 const r=spawnSync(process.execPath,[code,args[0],root,...args.slice(1)],{encoding:'utf8',timeout:5000})
 assert.equal(r.status,expected,args.join(' ')+' '+r.stderr)
 n++
 return r.stdout?JSON.parse(r.stdout):null
}
const ok=(...a)=>run(0,...a),deny=(...a)=>run(2,...a)
function plan(g=goal,project='A',target='worker',fail=false){
 writeFileSync(f,json(g))
 return (fail?deny:ok)('plan',project,target,f)
}
function delivery(id,target,turn,data){
 const x=ok('claim',id)
 assert.equal(x.intent.target,target)
 ok('event',id,target,turn,'ADMITTED')
 ok('event',id,target,turn,'RUNNING')
 ok('event',id,target,turn,'COMPLETED',stamp,hash(data),String(Buffer.byteLength(data)))
 writeFileSync(file,data)
}
try{
 ok('init')
 deny('init')
 deny('bind','A','host','worker','submit')
 ok('bind','A','host','worker','submit,observe,artifact')
 ok('bind','B','fixture','other','submit,observe,artifact')
 deny('bind','B','fixture','worker','submit,observe,artifact')
 plan(goal,'B','worker',true)
 for(const delta of [{gate:'AUTO'},{goal:'curl file'},{goal:'Bearer token'},{goal:'../src'},{goal:'x\u202ey'},{rule:{kind:'shell'}},{rule:{kind:'layers/1',nodes:[['x',['x']]]}},{rule:{kind:'layers/1',nodes:[['x',['unknown']]]}},{role:'admin'}])plan({...goal,...delta},'A','worker',true)
 const p=plan()
 assert.deepEqual(p,plan())
 plan(goal,'B','other',true)
 plan({...goal,goal:'Changed'},'A','worker',true)
 const good='{"v":1,"layers":[["build","lint"],["test"]]}\n'
 delivery('r','worker','turn',good)
 deny('claim','r')
 deny('event','r','other','turn','FAILED')
 deny('publish','r')
 deny('approve','r')
 deny('review','r')
 symlinkSync(file,file+'.link')
 deny('freeze','r',file+'.link')
 writeFileSync(file,'wrong')
 deny('freeze','r',file)
 writeFileSync(file,good)
 ok('freeze','r',file)
 writeFileSync(file,'tampered after freeze')
 const alt=join(tmp,'alt');mkdirSync(alt)
 for(const x of ['operate','rules','agent'])copyFileSync(x+'.mjs',join(alt,x+'.mjs'))
 for(const f of ['platform.mjs','windows-acl.ps1'])copyFileSync(f,join(alt,f))
 code=join(alt,'operate.mjs')
 writeFileSync(join(alt,'rules.mjs'),'\n',{flag:'a'})
 deny('review','r')
 copyFileSync('rules.mjs',join(alt,'rules.mjs'))
 assert.equal(ok('review','r').status,'WAIT_OWNER')
 code='operate.mjs'
 assert.equal(ok('summary','r').release,false)
 deny('review','r')
 plan({...goal,request:'bad'},'B','other')
 delivery('bad','other','turn2','{}')
 ok('freeze','bad',file)
 assert.equal(run(3,'review','bad').status,'REJECTED')
 const keys=generateKeyPairSync('ed25519')
 const witness={kind:'witness/1',publicKey:keys.publicKey.export({type:'spki',format:'pem'})}
 plan({...goal,request:'manual',rule:witness})
 delivery('manual','worker','turn3','private review example')
 ok('freeze','manual',file)
 deny('review','manual')
 const c=ok('challenge','manual')
 writeFileSync(f,json({outcome:'PASS',signature:'0'.repeat(128)}))
 deny('review','manual',f)
 const signature=sign(null,Buffer.from(c.pass,'base64'),keys.privateKey).toString('hex')
 writeFileSync(f,json({outcome:'PASS',signature}))
 assert.equal(ok('review','manual',f).status,'WAIT_OWNER')
 plan({...goal,request:'digest',rule:{kind:'bytes/1',sha256:hash('abc')}})
 delivery('digest','worker','turn4','abc')
 ok('freeze','digest',file)
 assert.equal(ok('review','digest').status,'WAIT_OWNER')
 plan({...goal,request:'secret'})
 delivery('secret','worker','turn5','Bearer fixture-only')
 deny('freeze','secret',file)
 assert.equal(ok('list').length,5)
 assert.equal(ok('inspect','r').state.release,false)
 console.log('PASS',n,'CLI invocations. Two projects, three verifier contracts, code replacement and recovery.')
}finally{rmSync(tmp,{recursive:true,force:true})}
