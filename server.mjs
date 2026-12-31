import {defaultState} from './platform.mjs'
import {createServer} from 'node:http'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {existsSync,readFileSync,readFile} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {fields,label} from './rules.mjs'

const root=resolve(process.argv[2]||defaultState())
const dir=fileURLToPath(new URL('.',import.meta.url))
const brand='A9 DevStack'
const version=readFileSync(join(dir,'VERSION'),'utf8').trim()
if(!/^\d+\.\d+\.\d+(?:-rc\.\d+)?$/.test(version))throw Error('invalid version')
function cli(...args){
 const input=args[0]==='plan'?args.pop():undefined
 return JSON.parse(execFileSync(process.execPath,[join(dir,'operate.mjs'),args[0],root,...args.slice(1)],{encoding:'utf8',timeout:25000,input,maxBuffer:4*1024*1024,stdio:['pipe','pipe','pipe']}))
}
import {migrate} from './upgrade.mjs'
if(!existsSync(root)){cli('init');migrate(root,'up')}
if(migrate(root,'status')!==1)throw Error('Stop all clients and verify state before node upgrade.mjs up ROOT')
cli('board')
const token=randomBytes(32).toString('hex')
const staticRoutes=new Map([['/',['index.html','text/html; charset=utf-8']],['/console.js',['console.js','application/javascript; charset=utf-8']],['/ui.css',['ui.css','text/css; charset=utf-8']]])
for(const color of ['white','black'])staticRoutes.set('/'+color+'.svg',['mark-'+color+'.svg','image/svg+xml'])
for(const file of ['Geist.woff2','GeistMono.woff2','SourceHanSansCN.woff2'])staticRoutes.set('/'+file,[file,'font/woff2'])
for(const file of ['THIRD_PARTY.md','OFL.txt','Geist-OFL.txt','Adobe-OFL.txt'])staticRoutes.set('/'+file,[file,'text/plain; charset=utf-8'])
function action(q){
 if(q.op==='language'){
  fields(q,['op','language'])
  if(!['zh','en'].includes(q.language))throw Error()
  return cli('language',q.language)
 }
 if(q.op==='theme'){
  fields(q,['op','theme'])
  if(!['dark','light'].includes(q.theme))throw Error()
  return cli('theme',q.theme)
 }
 if(q.op==='board'){
  fields(q,['op'])
  return {...cli('board'),brand,version}
 }
 if(q.op==='handoff'){
  fields(q,['op','request'])
  if(!label(q.request))throw Error()
  return cli('handoff',q.request)
 }
 if(q.op==='bind'){
  fields(q,['op','project','provider','target'])
  if(![q.project,q.provider,q.target].every(x=>typeof x==='string'))throw Error()
  return cli('bind',q.project,q.provider,q.target,'submit,observe,artifact')
 }
 if(q.op==='plan'){
  fields(q,['op','project','target','spec'])
  if(!label(q.project)||typeof q.target!=='string')throw Error()
  return cli('plan',q.project,q.target,'-',JSON.stringify(q.spec))
 }
 if(q.op==='triage'){
  fields(q,['op','request','revision','seq','priority','blocker'])
  if(!label(q.request)||![q.revision,q.seq].every(Number.isSafeInteger)||typeof q.priority!=='string'||typeof q.blocker!=='string')throw Error()
  return cli('triage',q.request,String(q.revision),String(q.seq),q.priority,q.blocker)
 }
 throw Error()
}
let authority
const server=createServer({maxHeaderSize:8192,requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
 const send=(code,body='',mime='application/json')=>{
  res.writeHead(code,{'Content-Type':mime,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"})
  res.end(body)
 }
 const h=req.headers
 if(h.host!==authority||req.socket.remoteAddress!=='127.0.0.1'||(h['sec-fetch-site']&&!['none','same-origin'].includes(h['sec-fetch-site'])))return send(403)
 if(req.method==='GET'&&staticRoutes.has(req.url)){
  const [file,type]=staticRoutes.get(req.url)
  return readFile(join(dir,file),(err,data)=>err?send(404):send(200,data,type))
 }
 if(req.url!=='/api'||req.method!=='POST')return send(404)
 const auth=h.authorization??''
 if(h.origin!=='http://'+authority||h['content-type']!=='application/json'||!/^Bearer [0-9a-f]{64}$/.test(auth)||!timingSafeEqual(Buffer.from(auth.slice(7)),Buffer.from(token)))return send(403)
 if(!h['content-length']||Number(h['content-length'])>16384)return send(413)
 try{
  const parts=[]
  for await(const chunk of req)parts.push(chunk)
  const q=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(parts)))
  send(200,JSON.stringify(action(q)))
 }catch{send(409,'{"error":"REFUSED_OR_STALE"}')}
})
server.listen(0,'127.0.0.1',()=>{
 authority='127.0.0.1:'+server.address().port
 console.log('http://'+authority+'/#'+token)
 if(process.stdin.isTTY){
  console.log('Stop: q + Enter or Ctrl+C')
  process.stdin.setEncoding('utf8')
  process.stdin.on('data',line=>{if(line.trim()==='q')shutdown()})
 }
})
function shutdown(){process.stdin.pause();server.close();server.closeAllConnections()}
for(const sig of ['SIGINT','SIGTERM'])process.once(sig,shutdown)
