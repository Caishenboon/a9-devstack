import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,symlinkSync,rmSync,chmodSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {winRoot,registryRoot,routeRoot,aclResponse} from './platform.mjs'
const valid='C:\\Users\\Operator\\AppData\\Local'
assert.equal(winRoot(valid),valid+'\\Workflow-Operator-rc5')
for(const path of ['',undefined,'X:folder','\\\\host\\share','\\\\?\\C:\\device','Z:\\foo\\..\\root','C:\\data:stream','C:\\dangling.','C:/users/a'])assert.throws(()=>winRoot(path))
aclResponse('ACL_OK_V1\r\n')
for(const reply of ['','ok','ACL_OK_V1\nwarning','ACL_BLOCKED','ACL_OK_V10'])assert.throws(()=>aclResponse(reply))
if(process.platform==='linux'){
 const temp=mkdtempSync(join(tmpdir(),'private-test-'))
 try{
  const safe=join(temp,'safe'),wrong=join(temp,'open'),link=join(temp,'link')
  registryRoot(safe,true)
  assert.equal(registryRoot(safe),safe)
  const foreign=join(temp,'foreign')
  mkdirSync(foreign,{mode:0o700})
  assert.throws(()=>registryRoot(foreign))
  mkdirSync(wrong);chmodSync(wrong,0o755)
  symlinkSync(safe,link)
  for(const root of [wrong,link]){
   assert.throws(()=>registryRoot(root))
   assert.throws(()=>routeRoot(root))
  }
 }finally{rmSync(temp,{recursive:true,force:true})}
}
console.log('PASS path checks and ACL result parsing. This is not a Windows ACL test.')
