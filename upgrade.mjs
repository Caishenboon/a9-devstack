import {DatabaseSync} from 'node:sqlite'
import {registryRoot} from './platform.mjs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createPublicKey} from 'node:crypto'
import {lstatSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
export function migrate(path,mode,hook=()=>{}){
 assert(['status','up','down'].includes(mode))
 const root=registryRoot(path),file=join(root,'registry.sqlite')
 assert(lstatSync(file).isFile()&&lstatSync(file).nlink===1)
 const db=new DatabaseSync(file,{readOnly:mode==='status'})
 try{
 db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL')
 if(mode!=='status')db.exec('BEGIN IMMEDIATE')
 const version=()=>db.prepare('PRAGMA user_version').get().user_version
 const before=version()
 assert([0,1].includes(before),'unknown schema')
 assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
 const index=()=>db.prepare("SELECT sql FROM sqlite_master WHERE name='triage_by_goal_desc'").get()?.sql
 const sql='CREATE INDEX triage_by_goal_desc ON triage(request,seq DESC,priority,blocker,updated)'
 assert.equal(index(),before?sql:undefined)
 if(mode==='status')return before
 const board=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('operate.mjs',import.meta.url)),'board',root],{timeout:25000,maxBuffer:4194304}))
 for(const route of db.prepare('SELECT * FROM routes').all()){
  const r=JSON.parse(route.route)
  assert(r.project===route.project&&r.target===route.target&&/^[a-f0-9-]{36}$/.test(r.slot))
  const path=join(root,r.slot)
  assert(lstatSync(path).isDirectory())
  for(const file of ['agent.db','0.key','1.key'])assert(lstatSync(join(path,file)).isFile())
  const ledger=new DatabaseSync(join(path,'agent.db'),{readOnly:true})
  try{
   ledger.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL')
   assert.equal(ledger.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
   const cfg=JSON.parse(ledger.prepare('SELECT value FROM config').get().value)
   assert(cfg.dir===path&&cfg.target===r.target&&cfg.provider===r.provider)
   for(const [n,k] of ['collector','reviewer'].entries())assert.equal(createPublicKey(readFileSync(join(path,n+'.key'))).export({type:'spki',format:'pem'}),cfg[k])
   const goals=db.prepare('SELECT request,item FROM goals').all().filter(x=>JSON.parse(x.item).route.slot===r.slot)
   for(const goal of goals)assert.deepEqual(JSON.parse(goal.item).route,r)
   assert.deepEqual(ledger.prepare('SELECT id FROM requests').all().map(x=>x.id).sort(),goals.map(x=>x.request).sort())
  }finally{ledger.close()}
 }
 for(const row of board.rows)assert(board.routes.some(r=>r.project===row.project&&r.target===row.target))
 assert(board.rows.every(x=>x.pinned&&x.status!=='UNVERIFIED'),'restore original pinned runtime')
 assert.equal(version(),before)
 const after=Number(mode==='up')
 if(before!==after)db.exec((after?sql:'DROP INDEX triage_by_goal_desc')+'; PRAGMA user_version='+after)
 hook()
 db.exec('COMMIT')
 return version()
 }finally{if(db.isTransaction)db.exec('ROLLBACK');db.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 assert.equal(process.argv.length,4)
 console.log('Registry version',migrate(process.argv[3],process.argv[2]))
}
