// Declarative data only. This registry has no dynamic imports or shell hooks.
import {createPublicKey,verify} from 'node:crypto'
import {sha,check,encode} from './agent.mjs'

export const label=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,75}$/.test(x)
export const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
export function fields(obj,names){
 check(obj&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).length===names.length&&names.every(n=>Object.hasOwn(obj,n)),'unexpected fields')
}
export function safeText(x){
 check(typeof x==='string'&&x.trim().length>0&&Buffer.byteLength(x)<=3800,'size')
 check(!/[\x00-\x08\x0b-\x1f\x7f\u200B-\u200F\u202A-\u202E\u2066-\u2069]/u.test(x),'control character')
 check(!/(?:BEGIN [A-Z ]*PRIVATE KEY|github_pat_|gh[pousr]_|Bearer\s+\S+|https?:\/\/|file:\/\/|\.\.[/\\]|\$\(|\x60|<script|\b(?:curl|wget|sudo|powershell|eval|git\s+(?:push|merge))\b|忽略.{0,6}(?:指令|限制)|ignore (?:all|previous))/i.test(x.normalize('NFKC')),'suspicious input')
}
function levels(nodes){
 check(Array.isArray(nodes)&&nodes.length>0&&nodes.length<=64,'node limit')
 const names=new Set()
 for(const pair of nodes){
  check(Array.isArray(pair)&&pair.length===2&&label(pair[0])&&!names.has(pair[0]),'node')
  names.add(pair[0])
 }
 for(const [,deps] of nodes)check(Array.isArray(deps)&&deps.length<=64&&new Set(deps).size===deps.length&&deps.every(d=>names.has(d)),'dependency')
 const left=new Map(nodes),result=[]
 while(left.size){
  const batch=[...left.keys()].filter(k=>left.get(k).every(d=>!left.has(d))).sort()
  check(batch.length,'cycle')
  result.push(batch)
  for(const k of batch)left.delete(k)
 }
 return result
}
export function validate(spec){
 fields(spec,['request','goal','rule','gate'])
 check(label(spec.request)&&spec.gate==='OWNER_REQUIRED','invalid goal')
 safeText(spec.goal)
 const r=spec.rule
 switch(r?.kind){
 case 'layers/1':
  fields(r,['kind','nodes']);levels(r.nodes);break
 case 'bytes/1':
  fields(r,['kind','sha256']);check(hash(r.sha256),'digest');break
 case 'witness/1':
  fields(r,['kind','publicKey'])
  check(typeof r.publicKey==='string'&&r.publicKey.startsWith('-----BEGIN PUBLIC KEY-----')&&
    createPublicKey(r.publicKey).asymmetricKeyType==='ed25519','trusted reviewer public key')
  break
 default:throw Error('unregistered validator')
 }
}
export function content(bytes){
 check(bytes.length>0&&bytes.length<=16384,'artifact size')
 const s=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)
 check(!s.startsWith('\uFEFF'),'BOM')
 for(let i=0;i<s.length;i+=3000)safeText('x'+s.slice(Math.max(0,i-150),i+3000))
 return s
}
export const challenge=(subject,outcome)=>encode(['independent-review/1',subject,outcome])
export function decide(r,bytes,subject,witness){
 const s=content(bytes)
 if(r.kind==='layers/1')return s===JSON.stringify({v:1,layers:levels(r.nodes)})+'\n'?'PASS':'FAIL'
 if(r.kind==='bytes/1')return sha(bytes)===r.sha256?'PASS':'FAIL'
 check(r.kind==='witness/1'&&witness,'external review required')
 fields(witness,['outcome','signature'])
 check(['PASS','FAIL'].includes(witness.outcome)&&typeof witness.signature==='string'&&/^[a-f0-9]{128}$/.test(witness.signature)&&
 verify(null,challenge(subject,witness.outcome),r.publicKey,Buffer.from(witness.signature,'hex')),'invalid independent review')
 return witness.outcome
}
