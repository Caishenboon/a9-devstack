import {execFileSync} from 'node:child_process'
import {resolve,join,dirname,basename,win32} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync,lstatSync,mkdirSync,readdirSync,realpathSync,existsSync} from 'node:fs'

const win=process.platform==='win32'
const ensure=(ok,msg)=>{if(!ok)throw Error(msg)}
export function winRoot(profile){
 ensure(typeof profile==='string'&&/^[A-Za-z]:\\/.test(profile)&&!profile.slice(2).includes(':')&&!profile.includes('/')&&profile.split('\\').slice(1).every(p=>p&&!/[. ]$/.test(p)),'Local profile path required')
 return win32.join(profile,'Workflow-Operator-rc5')
}
export const defaultState=()=>win?winRoot(process.env.LOCALAPPDATA):resolve('../a9-devstack-state')
export function assertNode(){
 ensure(Number(process.versions.node.split('.')[0])===24,'Node.js 24 required')
}
export function aclResponse(output){
 ensure(output.trim()==='ACL_OK_V1','ACL did not confirm')
}
function scan(path){
 const stat=lstatSync(path)
 ensure(!stat.isSymbolicLink(),'no links')
 if(stat.isDirectory())for(const name of readdirSync(path))scan(join(path,name))
 else ensure(stat.isFile()&&stat.nlink===1,'regular private files only')
}
function native(mode){
 assertNode()
 const sys=process.env.SystemRoot
 ensure(typeof sys==='string'&&/^[A-Za-z]:\\Windows$/i.test(sys),'standard Windows directory required')
 const exe=join(sys,'System32','WindowsPowerShell','v1.0','powershell.exe')
 const helper=fileURLToPath(new URL('./windows-acl.ps1',import.meta.url))
 const reply=execFileSync(exe,['-NoLogo','-NoProfile','-NonInteractive','-File',helper,'-Mode',mode],
  {encoding:'utf8',timeout:15000,windowsHide:true,stdio:['ignore','pipe','pipe']})
 aclResponse(reply)
 if(existsSync(defaultState()))scan(defaultState())
}
export function probe(){assertNode();if(win)native('probe')}
let verified
export function registryRoot(path,create=false){
 assertNode()
 const base=resolve(path)
 if(win){
  ensure(base.toLowerCase()===defaultState().toLowerCase(),'Only the per-user state path is permitted')
  native(create?'create':'verify')
  ensure(realpathSync.native(base).toLowerCase()===base.toLowerCase(),'noncanonical state')
 }else{
  ensure(realpathSync(dirname(base))===dirname(base),'canonical private parent required')
  if(create)mkdirSync(base,{mode:0o700})
  scan(base)
 }
 const s=lstatSync(base)
 ensure(s.isDirectory()&&!s.isSymbolicLink()&&(win||(!(s.mode&0o077)&&s.uid===process.getuid())),'unsafe directory')
 const marker=join(base,'operator.version')
 if(create)writeFileSync(marker,'operator-rc5\n',{flag:'wx',mode:0o600})
 const file=lstatSync(marker)
 ensure(file.isFile()&&file.nlink===1&&file.size===13&&readFileSync(marker,'utf8')==='operator-rc5\n','Unrecognized state version')
 verified=realpathSync(base)
 return verified
}
export function routeRoot(path,create=false){
 const base=resolve(path)
 if(win){
  const root=verified||registryRoot(defaultState())
  ensure(dirname(base)===root&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[ab89][a-f0-9]{3}-[a-f0-9]{12}$/.test(basename(base)),'unbound route')
 }
 if(create)mkdirSync(base,{mode:0o700})
 const s=lstatSync(base)
 ensure(s.isDirectory()&&!s.isSymbolicLink()&&(win||(!(s.mode&0o077)&&s.uid===process.getuid())),'private route required')
 return realpathSync(base)
}
