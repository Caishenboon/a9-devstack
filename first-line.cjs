const {createInterface}=require('node:readline')
module.exports=function firstLine(stream){
 return new Promise((resolve,reject)=>{
  const lines=createInterface({input:stream,crlfDelay:Infinity})
  const timer=setTimeout(()=>{lines.close();reject(Error('startup timeout'))},12000)
  lines.once('line',s=>{clearTimeout(timer);resolve(s);lines.close()})
  lines.once('close',()=>{clearTimeout(timer);reject(Error('missing startup line'))})
  lines.once('error',e=>{clearTimeout(timer);reject(e)})
 })
}
