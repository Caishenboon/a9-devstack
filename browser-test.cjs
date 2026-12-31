const firstLine=require('./first-line.cjs')
// Optional Playwright dev harness. An isolated local dataset, no external transport.
const {chromium}=(()=>{try{return require('playwright-core')}catch{return require('playwright')}})(),{spawn,execFileSync}=require('node:child_process')
const {join,resolve}=require('node:path'),{mkdtempSync,readFileSync,rmSync,writeFileSync}=require('node:fs')
const {once}=require('node:events'),{tmpdir}=require('node:os'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const t=mkdtempSync(join(tmpdir(),'desktop-')),state=join(t,'a9-devstack-demo'),copy=join(t,'demo-source')
require('node:fs').mkdirSync(copy)
for(const f of ['example.json','example.mjs','agent.mjs','operate.mjs','platform.mjs','driver.mjs','upgrade.mjs','rules.mjs','windows-acl.ps1'])require('node:fs').copyFileSync(f,join(copy,f))
const sha=x=>createHash('sha256').update(x).digest('hex')
const cli=(op,...a)=>JSON.parse(execFileSync(process.execPath,['operate.mjs',op,state,...a],{encoding:'utf8'}))
let host,b,pg
const en=process.argv[2]==='en',lang=en?'en':'zh',L=(a,b)=>en?b:a
const screen=process.env.SHOTS||t
const start=async()=>{
 host=spawn(process.execPath,['server.mjs',state],{stdio:['ignore','pipe','inherit']})
 const u=new URL(await firstLine(host.stdout))
 pg=await b.newPage({viewport:{width:1920,height:1440},locale:L('zh-CN','en-US'),timezoneId:'UTC',acceptDownloads:true})
 pg.setDefaultTimeout(5000)
 pg.on('pageerror',e=>{throw e})
 await pg.route('**/*',r=>new URL(r.request().url()).origin===u.origin?r.continue():r.abort())
 await pg.goto(u.href)
 await pg.waitForSelector('#project')
 assert(!pg.url().includes('#'))
}
const stop=async()=>{if(host){const done=once(host,'exit');host.kill();await done;host=null}}
const click=a=>pg.click('[data-op="'+a+'"]')
const fill=(k,v)=>pg.fill('[name="'+k+'"]',v)
const wait=()=>pg.waitForFunction(()=>!document.querySelector('dialog').open&&!document.querySelector('#app').inert)
const snap=async n=>{
 await pg.evaluate(()=>document.fonts.ready)
 const c=await pg.context().newCDPSession(pg)
 await c.send('DOM.enable');await c.send('CSS.enable')
 const {root}=await c.send('DOM.getDocument')
 for(const [selector,family] of [['h1',en?'Geist':'Source Han Sans CN VF'],['.row b','Geist'],['dd code','Geist Mono']]){
  const {nodeId}=await c.send('DOM.querySelector',{nodeId:root.nodeId,selector})
  const {fonts}=await c.send('CSS.getPlatformFontsForNode',{nodeId})
  assert(fonts.some(x=>x.familyName===family&&x.isCustomFont&&x.glyphCount>0),selector+': '+family)
 }
 await c.detach()
 assert(await pg.evaluate(()=>{
  const s=document.createElement('span');s.className='num';document.body.append(s)
  const width=text=>{s.textContent=text;return s.getBoundingClientRect().width}
  const ok=width('111111')===width('888888')&&getComputedStyle(s).fontVariantNumeric.includes('tabular-nums')
  s.remove()
  return ok&&document.querySelector('.act').offsetHeight===32&&getComputedStyle(document.querySelector('h1')).lineHeight==='28px'
 }))
 assert(await pg.evaluate(()=>{
  const logos=[...document.querySelectorAll('.brand img')].filter(i=>i.offsetWidth)
  return document.documentElement.scrollWidth<=innerWidth&&logos.length===1&&logos[0].naturalWidth>0&&logos[0].getAttribute('src')===(document.body.dataset.theme==='light'?'/black.svg':'/white.svg')
 }))
 if(en)assert(!/[一-龥]/.test((await pg.innerText('body')).replace('中文','')),'Untranslated UI')
 await pg.screenshot({path:join(screen,lang+'-'+n+'.png'),animations:'disabled'})
 // Exercise the same layout at short and wide desktop boundaries.
 for(const [width,height] of [[1440,900],[2560,1080]]){
  await pg.setViewportSize({width,height})
  await pg.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  const metrics=await pg.evaluate(()=>{
   const element=s=>document.querySelector(s)
   const rect=s=>element(s).getBoundingClientRect()
   const visible=s=>{
    const r=rect(s),x=r.left+r.width/2,y=r.top+r.height/2
    return r.top>=0&&r.bottom<=innerHeight&&element(s).contains(document.elementFromPoint(x,y))
   }
   const overflow=['html','main','nav','aside','header','#list','.row.selected','.row.head','.track'].filter(s=>element(s).scrollWidth>element(s).clientWidth+1)
   const obscured=['.row.head','.row.selected','button.row:last-child','[data-op=export]','#close','[data-op=refresh]'].filter(s=>!visible(s))
   return {overflow,obscured,columns:['nav','main','aside'].map(s=>rect(s).width),detail:rect('aside').right,rows:document.querySelectorAll('button.row').length}
  })
  console.log('desktop',lang,n,width,height,JSON.stringify(metrics))
  assert.deepEqual(metrics.overflow,[])
  assert.deepEqual(metrics.obscured,[])
  const [rail,main,panel]=metrics.columns
  assert(rail===232&&main>panel&&panel>=336&&panel<=464&&Math.abs(metrics.detail-width)<=1)
  assert.equal(metrics.rows,n==='graphite'?6:2)
  if(process.env.BOUNDARY_SHOTS)await pg.screenshot({path:join(process.env.BOUNDARY_SHOTS,[lang,n,width,height].join('-')+'.png'),animations:'disabled'})
  await pg.locator('aside summary').scrollIntoViewIfNeeded()
  assert(await pg.evaluate(()=>document.querySelector('aside summary').getBoundingClientRect().bottom<=innerHeight))
  await pg.evaluate(()=>{document.querySelector('aside').scrollTop=0})
 }
 await pg.setViewportSize({width:1920,height:1440})

}
;(async()=>{
 try{
 b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--disable-gpu','--disable-dev-shm-usage','--disable-background-networking']})
 execFileSync(process.execPath,['example.mjs',lang],{cwd:copy})
 await start()
 const project='Example'
 assert.equal(await pg.getAttribute('html','lang'),L('zh-CN','en'))
 assert.equal(await pg.locator('button.row').count(),6)

 await pg.waitForSelector('#detail h2:has-text("QA-107")')
 assert.equal(await pg.locator('.node.ok').count(),5)
 assert((await pg.innerText('#detail')).includes('6ab0a679a0ff76e6a98b1b3c2261949a9681d96c'))
 assert((await pg.innerText('#subtitle')).includes(L('本地示例','fixture')))
 await snap('graphite')
 const [download]=await Promise.all([pg.waitForEvent('download'),click('export')])
 const data=JSON.parse(readFileSync(await download.path()))
 assert(data.request==='QA-107'&&data.evidence.status==='WAIT_OWNER'&&!data.release)
 await pg.click('[data-page="1"]')

 await pg.waitForSelector('#detail h2:has-text("OPS-105")')
 assert.equal(await pg.locator('button.row').count(),2)
 assert((await pg.innerText('#detail')).includes(L('禁止重发','Do not resend')))
 await click('theme')
 await pg.waitForFunction(()=>localStorage.getItem('scheme')==='light')
 await snap('silver')
 await pg.click('[data-page="0"]')
 await fillSearch()
 async function fillSearch(){
  await pg.fill('#search','zz-no-task')
  await pg.waitForSelector('.empty')
  await pg.fill('#search','')
 }
 await click('bind')
 await pg.keyboard.press('Escape')
 assert.equal(await pg.evaluate(()=>document.activeElement.dataset.op),'bind')
 await click('bind')
 await pg.click('#submit')
 assert((await pg.innerText('#formError')).includes(L('请填写','Complete all')))
 await fill('project','Other');await fill('target','other-target')
 await pg.selectOption('[name=provider]','fixture');await pg.check('input[type=checkbox]');await pg.click('#submit')
 await pg.waitForSelector('.route')
 await click('plan');await pg.selectOption('[name=route]',{label:'Other / other-target'})
 await fill('request','new-1');await fill('goal','Test');await fill('rule',sha(readFileSync('example.json')))
 await pg.click('#submit');await pg.waitForSelector('[data-op=triage]')
 await click('triage');await fill('blocker','hold');await pg.click('#submit')
 await pg.waitForSelector('#detail .note:has-text("hold")')
 await click('language')
 await pg.waitForSelector('html[lang="'+L('en','zh-CN')+'"] #project')
 await pg.waitForFunction(()=>!document.querySelector('#app').inert)
 await pg.close();await stop();await start()
 assert.equal(await pg.getAttribute('html','lang'),L('en','zh-CN'))
 assert((await pg.innerText('#list')).includes('hold'))
 await click('language')
 await pg.waitForSelector('html[lang="'+L('zh-CN','en')+'"] #project')
 await pg.waitForFunction(()=>!document.querySelector('#app').inert)
 assert((await pg.innerText('#list')).includes('hold'))
 assert.equal(await pg.getAttribute('body','data-theme'),'light')
 assert.equal(await pg.locator('button.row').count(),7)
 await pg.route('**/SourceHanSansCN.woff2',r=>r.abort())
 await pg.reload();await pg.waitForSelector('#fontWarning:visible')
 await pg.unroute('**/SourceHanSansCN.woff2')
 await pg.reload();await pg.waitForSelector('#detail h2');await pg.waitForFunction(()=>[...document.fonts].every(x=>x.status==='loaded'))
 assert(await pg.evaluate(()=>[...document.fonts].every(x=>x.status==='loaded')&&!document.querySelector('#fontWarning').textContent))
 await pg.route('**/api',r=>r.abort());await click('refresh');await pg.waitForSelector('#list [data-op=refresh]')
 assert(await pg.isDisabled('[data-op=plan]'))
 await pg.unroute('**/api');await pg.click('#list [data-op=refresh]');await pg.waitForSelector('#detail h2')
 await pg.focus('[data-page="1"]');await pg.keyboard.press('Enter')
 assert.equal(await pg.evaluate(()=>document.activeElement.dataset.page),'1')
 console.log('PASS offline fonts, equal digits, font failure and recovery, disconnect, keyboard focus')
 console.log('PASS',lang,'empty, errors, language switch, retained original content, Chromium',b.version(),'1920x1440, bind, plan, priority, block, refresh, select, scheme, download, reconcile, restart')
 }finally{await b?.close();await stop();rmSync(t,{recursive:true,force:true})}
})().catch(e=>{console.error(e.message.replace(/#[0-9a-f]{64}/g,'#REDACTED'));process.exitCode=1})
