// Optional pure projections. No network, process launch, deletion or dispatch.
export {webcodex} from './agent.mjs'
export function noodle(tag,s){
 const base={write:false,merge:false,schedule:false,displayOnly:true}
 if(tag!=='v0.1.5'||!['running','paused','draining','idle'].includes(s?.loop_state)||
 ![s.orders,s.active,s.pending_reviews].every(Array.isArray)||s.pending_review_count!==s.pending_reviews.length)
  return {...base,status:'UNKNOWN'}
 return {...base,status:'UNVERIFIED_INPUT',loop:s.loop_state,orders:s.orders.length,active:s.active.length,pending:s.pending_reviews.length}
}
export function agentRinse(a){
 const base={clean:false,reclaimed:null,displayOnly:true}
 if(a?.schemaVersion!==1||![a.probes,a.findings,a.diagnostics].every(Array.isArray))return {...base,status:'UNKNOWN'}
 return {...base,status:'UNVERIFIED_INPUT',probes:a.probes.length,findings:a.findings.length,diagnostics:a.diagnostics.length}
}
export const layerFS=Object.freeze({status:'UNAVAILABLE',mount:false,restore:false})

