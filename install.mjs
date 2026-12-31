// Run from independently verified distribution, in a private parent.
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,renameSync,unlinkSync,rmdirSync,readFileSync,lstatSync,existsSync,realpathSync,readdirSync,mkdirSync,copyFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {sha} from './agent.mjs'
const src=dirname(fileURLToPath(import.meta.url)),[mode,path]=process.argv.slice(2)
assert(process.platform==='linux'&&process.argv.length===4&&['install','uninstall'].includes(mode))
const dst=resolve(path),parent=dirname(dst),s=lstatSync(parent)
assert(s.isDirectory()&&s.uid===process.getuid()&&!(s.mode&0o077)&&realpathSync(parent)===parent&&dst!==src,'use a trusted private parent')
execFileSync(process.execPath,[join(src,'doctor.mjs')])
const files=['SHA256SUMS',...readFileSync(join(src,'SHA256SUMS'),'utf8').trim().split('\n').map(s=>s.split('  ')[1])]
const dirs=['docs','.github','.github/workflows']
function inspect(dir){
 assert(lstatSync(dir).isDirectory()&&realpathSync(dir)===dir)
 for(const d of dirs)assert(lstatSync(join(dir,d)).isDirectory())
 for(const f of files){
 const p=join(dir,f),stat=lstatSync(p)
 assert(stat.isFile()&&stat.nlink===1&&stat.size===lstatSync(join(src,f)).size&&sha(readFileSync(p))===sha(readFileSync(join(src,f))),'changed file')
 }
 assert.deepEqual(readdirSync(dir,{recursive:true}).sort(),[...files,...dirs].sort(),'unlisted data')
}
if(mode==='install'){
 assert(!existsSync(dst))
 const stage=mkdtempSync(join(parent,'.stage-'))
 for(const d of dirs)mkdirSync(join(stage,d))
 for(const f of files)copyFileSync(join(src,f),join(stage,f))
 inspect(stage)
 assert(!existsSync(dst))
 renameSync(stage,dst)
}else{
 inspect(dst)
 for(const f of files)unlinkSync(join(dst,f))
 for(const d of dirs.reverse())rmdirSync(join(dst,d))
 rmdirSync(dst)
}
console.log(mode,'complete. State is separate.')
