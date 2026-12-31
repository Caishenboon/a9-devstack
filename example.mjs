// In-process fixture only. Requires a NEW, dedicated sibling state root.
import {drive,operator} from './driver.mjs'
import {migrate} from './upgrade.mjs'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import {check,sha} from './agent.mjs'
export const project='Example',target='fixture-worker'
export function prepare(root){
 check(process.platform==='linux','Linux fixture only')
 operator(root,'init')
 migrate(root,'up')
 operator(root,'bind',project,'fixture',target,'submit,observe,artifact')
 const {request,fingerprint}=operator(root,'plan',project,target,fileURLToPath(new URL('example.json',import.meta.url)))
 return {project,provider:'fixture',target,request,fingerprint}
}
export function fixture(){
 const data=Buffer.from('{"v":1,"layers":[["build","lint"],["test"]]}\n')
 let sends=0,polls=0
 const base={project,provider:'fixture',target,request:'example-001',turn:'fixture-run-1'}
 return {
  get sends(){return sends},
  async submit(context,message){
   check(context.provider==='fixture'&&context.target===target&&context.request===base.request&&message.length>0)
   check(++sends===1)
   return {...base,status:'ADMITTED'}
  },
  async observe(){return ++polls===1?{...base,status:'RUNNING'}:
    {...base,status:'COMPLETED',head:head,digest:sha(data),count:data.length}},
  async artifact(){return Buffer.from(data)}
 }
}
export const head='6ab0a679a0ff76e6a98b1b3c2261949a9681d96c'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
export async function demo(root,lang='en'){
 const scope=prepare(root),report=await drive(root,scope,fixture())
 check(report.states.at(-1)==='WAIT_OWNER'&&!report.release)
 const data=await fixture().artifact(),work=mkdtempSync(resolve(tmpdir(),'demo-'))
 const op=(...args)=>operator(root,...args)
 const L=(en,zh)=>lang==='zh'?zh:en
 try{
  const rows=[
   ['DOC-108',L('Review the rollback instructions','复核回退操作说明'),'READY'],
   ['QA-107',L('Check the frozen dependency plan','核对已冻结的依赖计划'),'WAIT_OWNER'],
   ['REL-106',L('Check the release inventory','检查交付清单'),'CANDIDATE'],
   ['QA-104',L('Verify language persistence','验证语言偏好持久化'),'RUNNING'],
   ['OPS-105',L('Reconcile the missing admission','核对丢失的受理回执'),'UNCERTAIN']]
  const file=resolve(work,'data')
  for(const [id,goal,status] of rows){
   writeFileSync(file,JSON.stringify({request:id,goal,rule:{kind:'bytes/1',sha256:sha(data)},gate:'OWNER_REQUIRED'}))
   const {fingerprint}=op('plan',project,target,file)
   if(status==='READY'){op('triage',id,'0','0','P0',L('Awaiting migration review','等待迁移复核'));continue}
   if(status==='WAIT_OWNER')op('triage',id,'0','0','P1','')
   if(status==='UNCERTAIN'){
    const tr=fixture()
    let calls=0
    tr.submit=async()=>{calls++;throw Error('fixture timeout')}
    try{await drive(root,{...scope,request:id,fingerprint},tr)}catch(e){check(e.message==='fixture timeout')}
    check(calls===1&&op('inspect',id).state.status==='UNCERTAIN')
    continue
   }
   op('claim',id)
   const event=(...args)=>op('event',id,target,'fixture-'+id,...args)
   event('ADMITTED');event('RUNNING')
   if(status==='RUNNING')continue
   event('COMPLETED',head,sha(data),String(data.length))
   writeFileSync(file,data)
   op('freeze',id,file)
   if(status==='WAIT_OWNER')op('review',id)
  }
  return op('board').rows.map(({request,status,release})=>({request,status,release}))
 }finally{rmSync(work,{recursive:true,force:true})}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const lang=process.argv[2]||'en'
  check(process.argv.length<=3&&['zh','en'].includes(lang))
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'../a9-devstack-demo')
  console.log('Local fixtures only / 本地示例',JSON.stringify(await demo(root,lang)))
  console.log('Open / 查看: sh START.sh ../a9-devstack-demo')
 }catch{console.error('Stopped. Inspect existing state. / 已停止，请核对原账本。');process.exitCode=2}
}
