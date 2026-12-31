import {execFileSync} from 'node:child_process'
import {readFileSync,lstatSync,existsSync,statfsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {probe,defaultState,assertNode} from './platform.mjs'
import assert from 'node:assert/strict'
const dir=dirname(fileURLToPath(import.meta.url))
for(const sub of ['docs','.github','.github/workflows'])assert(lstatSync(join(dir,sub)).isDirectory())
const seen=new Set()
const lines=readFileSync(join(dir,'SHA256SUMS'),'utf8').trim().split(/\r?\n/)
for(const line of lines){
 const m=/^([a-f0-9]{64})  ((?:\.gitattributes|\.gitignore|(?:docs\/|\.github\/workflows\/)?[A-Za-z0-9][A-Za-z0-9._-]*))$/.exec(line)
 assert(m&&!seen.has(m[2])&&lstatSync(join(dir,m[2])).isFile(),'Invalid file list')
 const p=join(dir,m[2])
 seen.add(m[2])
 assert.equal(createHash('sha256').update(readFileSync(p)).digest('hex'),m[1],'Content changed: '+m[2])
}
for(const name of ['doctor.mjs','server.mjs','operate.mjs','agent.mjs','rules.mjs','platform.mjs','windows-acl.ps1','START.cmd','CHECK.cmd','START.sh','index.html','console.js','ui.css','VERSION','LICENSE','driver.mjs','example.mjs','upgrade.mjs','receipt.mjs','install.mjs','mark-black.svg','mark-white.svg','Geist.woff2','GeistMono.woff2','SourceHanSansCN.woff2','Adobe-OFL.txt','Geist-OFL.txt'])assert(seen.has(name),name)
console.log('Package',readFileSync(join(dir,'VERSION'),'utf8').trim(),seen.size,'files verified')
assertNode()
console.log('Node',process.version,process.platform,process.arch)
assert(process.arch==='x64'||process.arch==='arm64','Use a 64-bit runtime')
assert((await import('node:sqlite')).DatabaseSync,'Node SQLite not available')
const db=new (await import('node:sqlite')).DatabaseSync(':memory:')
console.log('SQLite',db.prepare('SELECT sqlite_version() AS v').get().v)
db.close()
if(process.platform==='win32')assert(process.arch==='x64','Windows trial is x64 only')
try{probe()}catch(e){
 const msg=e.stderr?.toString().split(/\r?\n/)[0]
 console.error(msg?.startsWith('ACL_BLOCKED:')?msg:'ACL_BLOCKED: native checks did not complete. Keep existing access policy.')
 process.exit(2)
}
console.log(process.platform==='win32'?'Current profile preflight complete. Full ACL verification also runs on access.':'Native Windows checks not run.')
try{
 const version=execFileSync('git',['--version'],{timeout:4000,encoding:'utf8',windowsHide:true}).trim()
 const m=/git version (\d+)\.(\d+)/.exec(version)
 console.log(m&&(+m[1]>2||(+m[1]===2&&+m[2]>=39))?version:'Optional Git 2.39+ not confirmed')
}catch{console.log('Git unavailable. Workbench does not require Git.')}
try{
 const fs=statfsSync(dirname(defaultState()),{bigint:true})
 console.log('State volume available MiB:',String(fs.bavail*fs.bsize/1048576n))
}catch{console.log('Free disk space unknown')}
console.log('No project opened. No dispatch. No release.')

