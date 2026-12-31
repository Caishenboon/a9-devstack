const paths={
 task:'M4 4h16v16H4z M8 9l2 2 5-5 M8 16h8',
 link:'M9 15l6-6 M10 6l2-2a6 6 0 018 8l-3 3 M14 18l-2 2a6 6 0 01-8-8l3-3',
 cube:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7 5l9 5',
 db:'M3 6a9 4 0 1018 0 9 4 0 10-18 0v12a9 4 0 0018 0V6 M3 12a9 4 0 0018 0',
 clock:'M21 12a9 9 0 11-18 0 9 9 0 0118 0 M12 7v5l4 2',
 ok:'M5 12l4 4 10-10',warn:'M12 6v7 M12 17v1',dim:'M6 12h12',blue:'M6 12h12',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 11-6 0 3 3 0 016 0',
 branch:'M6 3v12 M9 18a3 3 0 11-6 0 3 3 0 016 0 M21 6a3 3 0 11-6 0 3 3 0 016 0 M18 9q0 6-10 7',
 view:'M3 4h18v16H3z M15 4v16',close:'M6 6l12 12M18 6L6 18',arrow:'M9 6l6 6-6 6',
 file:'M5 2h10l4 4v16H5z M14 2v6h5M9 13h6M9 17h5',shield:'M12 2l9 4v6q-1 6-9 10-8-4-9-10V6z M8 12l3 3 5-6',
 pc:'M3 4h18v13H3z M12 17v4M8 21h8', steps:'M3 5h8v6H3zM13 14h8v6h-8zM7 11v6h6',
 sun:'M17 12a5 5 0 11-10 0 5 5 0 0110 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2',
 down:'M12 3v12M7 10l5 5 5-5 M4 16v5h16v-5',up:'M12 16V3M7 8l5-5 5 5 M4 16v5h16v-5',hash:'M5 9h14M4 15h14M11 3L7 21M17 3l-4 18'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
'use strict'
const $=id=>document.getElementById(id)
const esc=v=>String(v??'—').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
let key=location.hash.slice(1)
try{
 if(key)sessionStorage.setItem('local-key',key)
 else key=sessionStorage.getItem('local-key')||''
 if(localStorage.getItem('scheme')==='light')document.body.dataset.theme='light'
}catch{}
if(location.hash)history.replaceState(null,'','/')
let lang=navigator.language.toLowerCase().startsWith('zh')?'zh':'en'
const t=(zh,en)=>lang==='zh'?zh:en
let labels,next,pages,hints
function localize(){
 document.documentElement.lang=t('zh-CN','en')
 document.title=t('A9 DevStack｜A9 开发工具链','A9 DevStack')
 const put=(q,v)=>{document.querySelector(q).textContent=v}
 put('[data-op=bind]',t('登记项目','Register'))
 put('[data-op=plan]',t('＋ 新任务','＋ New task'))
 put('footer span:last-child',t('手动刷新 · 上游时效未核实','Manual refresh · Upstream freshness unknown'))
 put('aside h3',t('交接与证据','Handoff and evidence'))
 put('#editor .actions button',t('取消','Cancel'))
 put('#submit',t('保存','Save'))
 $('search').placeholder=t('查找任务或目标','Find task or target')
 $('search').setAttribute('aria-label',$('search').placeholder)
 $('toggle').setAttribute('aria-label',t('切换详情','Toggle details'))
 for(const id of ['close','dismiss'])$(id).setAttribute('aria-label',t('关闭','Close'))
 labels={READY:t('待领取','Ready'),UNCERTAIN:t('投递待对账','Unconfirmed'),ADMITTED:t('已受理','Admitted'),RUNNING:t('执行中','Running'),UNKNOWN:t('状态未知','Unknown'),COMPLETED:t('待收件','Awaiting file'),CANDIDATE:t('待核验','Check due'),WAIT_OWNER:t('待裁决','Decision due'),FAILED:t('失败','Failed'),CANCELLED:t('已取消','Cancelled'),REJECTED:t('验收拒绝','Rejected'),UNVERIFIED:t('缺少证据','Unverified')}
next={READY:t('由授权宿主领取并投递一次。','The authorized host can claim and send once.'),UNCERTAIN:t('先对账。核对目标、请求和受理回执，禁止重发。','Match the target, request and admission receipt. Do not resend.'),ADMITTED:t('按受理返回的精确执行 ID 观察。','Observe only the execution ID from admission.'),RUNNING:t('等待上游终态，不重复投递。','Wait for a terminal status. Do not resend.'),UNKNOWN:t('只核对原执行 ID，禁止另起任务。','Reconcile the original execution ID. Do not start another task.'),COMPLETED:t('由宿主核对实际文件与终态摘要，再冻结字节。','The host must check the file against the terminal digest before freezing it.'),CANDIDATE:t('由宿主执行预先冻结的验证器。','Have the host apply the frozen rule.'),WAIT_OWNER:t('核对验收范围及独立审查。Owner 尚未裁决，禁止发布。','Check the verification scope and independent review. The owner has not approved release.'),REJECTED:t('保留拒绝记录，修正后使用新任务。','Keep the rejection. Use a new task for the correction.'),FAILED:t('核对上游错误及影响范围。','Check the upstream error and affected tasks.'),CANCELLED:t('保留回执，确认资源归属。','Keep the receipt and confirm resource ownership.'),UNVERIFIED:t('恢复匹配版本及完整原账本。','Restore the matching version and complete original ledger.')}
pages=[t('工程任务','Tasks'),t('异常对账','Reconcile'),t('交接与核验','Handoffs'),t('签发待决','Decisions'),t('项目与目标','Projects and targets')]
hints=[t('按优先级排列。新建任务仅写入计划，投递由授权宿主执行。','Ordered by priority. New tasks are plans. Only the authorized host can send them.'),t('先核对不确定投递与缺失记录。阻断只拦截新领取。','Resolve uncertain deliveries and missing records. Holds block new claims only.'),t('逐项核对终态、制品字节和验收范围。','Compare terminal observations, artifact bytes and verification scope.'),t('仅展示已达人工门的任务。发布及批准接口均关闭。','These tasks require a human decision. Approval and release are disabled.'),t('登记只建立目标映射，不代表上游在线或权限已验证。','Registration records a route. Availability and permission remain unverified.')]
 $('title').textContent=pages[0]
 $('group').textContent=t('任务列表','Task list')
}
localize()
$('notice').textContent=t('正在读取操作账本…','Loading ledger…')
let view=null,selected='',page=0,project='',filter=0,epoch=0,current=null,form=null,rows=[],connected=false
const anomaly=r=>!!r.notes.blocker||!r.pinned||['UNKNOWN','UNCERTAIN','FAILED','REJECTED','UNVERIFIED'].includes(r.status)
const classify=(r,p)=>[true,anomaly(r),['COMPLETED','CANDIDATE','WAIT_OWNER','REJECTED'].includes(r.status),r.status==='WAIT_OWNER',false][p]
const tone=r=>['FAILED','REJECTED'].includes(r.status)?'bad':anomaly(r)||r.status==='WAIT_OWNER'?'warn':['ADMITTED','RUNNING'].includes(r.status)?'blue':'dim'
const badge=r=>'<span class="state '+tone(r)+'"><i class="point"></i>'+esc(labels[r.status])+'</span>'
const when=x=>x?new Date(x).toLocaleString(t('zh-CN','en-GB'),{hour12:false,timeZone:'UTC'})+' UTC':'—'
const btn=(op,t)=>'<button type="button" class="act" data-op="'+op+'">'+t+'</button>'
const pairs=data=>'<dl>'+data.map(([a,b])=>'<div><dt>'+a+'</dt><dd><code>'+esc(b)+'</code></dd></div>').join('')+'</dl>'
async function api(q){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(q),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(28000)}).catch(()=>{throw Error(t('宿主未响应。若刚保存，请先刷新核对，勿重复提交。','Host did not respond. Refresh to check any pending save. Do not resubmit.'))})
 if(!r.ok)throw Error(r.status===403?t('连接已失效，请使用本次启动地址。','Session expired. Open the latest startup URL.'):t('请求被拒绝或状态已变化。请刷新核对，勿重复提交。','Request refused or ledger changed. Refresh before proceeding. Do not resubmit.'))
 return r.json()
}
function keepFocus(){
 const e=document.activeElement
 if(!e)return ()=>{}
 const k=['page','id','op','filter'].find(k=>k in e.dataset)
 const sel=e.id?'#'+CSS.escape(e.id):k?'[data-'+k+'="'+CSS.escape(e.dataset[k])+'"]':null
 return ()=>{if(sel&&document.activeElement===document.body)(document.querySelector(sel)||$('toggle')).focus({preventScroll:true})}
}
function shell(){
 const restore=keepFocus()
 const projects=[...new Set(view.routes.map(r=>r.project))]
 const source=view.rows.filter(r=>!project||r.project===project)
 const logo=view.brand?'<img class="darkmark" alt="A9 DevStack" src="/white.svg"><img class="lightmark" alt="A9 DevStack" src="/black.svg">':'<strong class="hero">A9 DevStack</strong>'
 document.title=t('A9 DevStack｜A9 开发工具链',view.brand)+' · '+view.version+' · '+pages[page]
 $('nav').innerHTML='<div class="brand">'+logo+'</div><label>'+t('工作区','Workspace')+'</label>'+pages.map((v,i)=>'<button data-page="'+i+'" class="'+(page===i?'chosen':'')+'">'+icon(['task','shield','link','cube','db'][i])+v+'<span class="num">'+(i===4?view.routes.filter(r=>!project||r.project===project).length:source.filter(r=>classify(r,i)).length)+'</span></button>').join('')+
 '<label>'+t('操作范围','Scope')+'</label><div class="railitem">'+icon('pc')+t('本地账本','Local ledger')+'</div><div class="railitem">'+icon('branch')+t('网页不派单','No browser dispatch')+'</div><div class="railitem">'+icon('shield')+t('发布关闭','Release disabled')+'</div><div class="navfoot"><button data-op="language">'+icon('link')+t('English','中文')+'</button><button data-op="theme">'+icon('sun')+(document.body.dataset.theme==='light'?t('切换石墨','Use graphite'):t('切换银白','Use silver'))+'</button><small>'+esc(view.version)+' · '+t('构建号见发行清单','Build ID in manifest')+'</small><a href="/THIRD_PARTY.md" target="_blank" rel="noopener">'+t('字体与许可','Font notices')+'</a></div>'
 $('header').innerHTML=icon('cube')+'<select id="project" aria-label="'+t('项目筛选','Filter by project')+'"><option value="">'+t('全部项目','All projects')+'</option>'+projects.map(x=>'<option '+(x===project?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select><div class="push flex">'+icon('clock')+'<time>'+t('本地快照 ','Local snapshot ')+esc(when(view.observed))+'</time><button class="act" data-op="refresh">'+t('刷新账本','Refresh')+'</button></div>'
 $('title').textContent=pages[page];$('subtitle').textContent=(view.routes.some(r=>r.provider==='fixture')?t('含本地示例 · 模拟服务回执。','Local fixture · simulated provider receipts. '):'')+hints[page]
 $('toggle').innerHTML=icon('view');$('close').innerHTML=$('dismiss').innerHTML=icon('close')
 $('search').hidden=page===4
 $('group').textContent=page===4?t('已登记目标','Registered targets'):t('任务列表','Task list')
 $('segment').hidden=page===4
 $('segment').innerHTML=[t('全部','All'),t('高优先','P0 and P1'),t('已阻断','On hold')].map((x,i)=>'<button data-filter="'+i+'" class="'+(filter===i?'sel':'')+'">'+x+'</button>').join('')
 const q=$('search').value.toLowerCase().trim()
 rows=source.filter(r=>classify(r,page)&&(!filter||(filter===1?r.notes.priority<='P1':r.notes.blocker))&&[r.request,r.goal,r.target].some(x=>x.toLowerCase().includes(q))).sort((a,b)=>a.notes.priority.localeCompare(b.notes.priority)||String(b.updated).localeCompare(String(a.updated)))
 const exampleOnly=view.routes.length===1&&view.routes[0].provider==='fixture'&&view.routes[0].target==='fixture-worker'
 if(!rows.some(r=>r.request===selected)){
  const focus=exampleOnly&&rows.find(r=>page===0?r.status==='WAIT_OWNER'&&r.notes.priority==='P1':page===1&&r.status==='UNCERTAIN')
  selected=focus?.request||rows[0]?.request||''
 }
 const routes=view.routes.filter(r=>!project||r.project===project)
 $('total').textContent=page===4?routes.length+t(' 个目标',routes.length===1?' target':' targets'):rows.length+t(' 项任务',rows.length===1?' task':' tasks')
 $('list').innerHTML=page===4?routes.map(r=>'<div class="route">'+esc(r.project)+'　·　'+esc(r.provider)+'<small>'+esc(r.target)+'　/　'+t('运行状态未探测','Runtime not probed')+'</small></div>').join('')||'<div class="empty">'+t('请先登记目标。','Register a target first.')+'</div>':rows.length?'<div class="row head"><span>'+t('优先','Pri.')+'</span><span>'+t('任务 / 目标说明','Task / Goal')+'</span><span>'+t('项目 / 执行目标','Project / Target')+'</span><span>'+t('阶段','Status')+'</span><span>'+t('阻断','Hold')+'</span><span></span></div>'+rows.map((r,i)=>'<button data-row="'+i+'" data-id="'+esc(r.request)+'" class="row '+(r.request===selected?'selected':'')+'"><span class="priority '+r.notes.priority.toLowerCase()+'">'+r.notes.priority+'</span><span><b>'+esc(r.request)+'</b><small>'+esc(r.goal)+'</small></span><span class="source">'+esc(r.project)+'<small>'+esc(r.target)+'</small></span>'+badge(r)+'<span class="clip '+(r.notes.blocker?'warn':'dim')+'">'+esc(r.notes.blocker||(!r.pinned?t('版本不符','Pin mismatch'):'—'))+'</span>'+icon('arrow')+'</button>').join(''):'<div class="empty">'+t('此范围暂无任务。可更改筛选或创建计划。','No matching tasks. Change filters or create a plan.')+'</div>'
 for(const b of document.querySelectorAll('[data-page]'))if(b.classList.contains('chosen'))b.setAttribute('aria-current','page')
 for(const b of document.querySelectorAll('[data-filter],[data-row]'))b.setAttribute('aria-pressed',String(b.matches('.sel,.selected')))
 restore()
}
function draw(r,h){
 const s=h.evidence,trail=h.events.map(x=>x.status)
 const stages=[[t('计划','Plan'),'READY'],[t('受理','Admission'),'ADMITTED'],[t('终态','Completion'),'COMPLETED'],[t('冻结','Freeze'),'CANDIDATE'],[t('核验','Check'),'WAIT_OWNER'],[t('人工裁决','Decision'),'OWNER']]
 $('pipeline').innerHTML='<div class="top"><h3>'+t('任务证据链','Task evidence')+'</h3><code>'+esc(selected)+'</code></div><div class="track">'+stages.map(([name,k])=>{
  const present=trail.includes(k),failed=(k==='COMPLETED'&&['FAILED','CANCELLED'].includes(s.status))||(k==='WAIT_OWNER'&&s.status==='REJECTED')
  const tone=failed?'bad':present?'ok':k==='OWNER'&&s.status==='WAIT_OWNER'?'warn':'dim'
  return '<div class="node '+tone+'"><span class="halo">'+icon(tone==='bad'?'close':tone)+'</span><strong>'+name+'</strong><small>'+(failed?labels[s.status]:present?(k==='WAIT_OWNER'?t('契约通过','Rule passed'):t('已记录','Recorded')):tone==='warn'?t('待裁决','Decision due'):t('未记录','No record'))+'</small></div>'
 }).join('')+'</div>'
 $('detail').innerHTML=badge(r)+'<h2>'+esc(r.request)+'</h2><p>'+esc(r.goal)+'</p><div class="actions">'+btn('triage',t('优先级与阻断','Priority and hold'))+btn('export',t('导出交接','Export handoff'))+'</div><div class="note"><b>'+t('下一步','Next step')+'</b>'+esc((!r.pinned?t('版本不符，恢复原代码。','Restore the pinned code.')+'\n':'')+(r.notes.blocker?t('阻断原因 · ','On hold · ')+r.notes.blocker+'\n':'')+(r.notes.blocker&&r.status==='READY'?t('先解除阻断。','Clear the hold before claiming.'):next[r.status]))+'</div><h3>'+t('候选身份','Candidate')+'</h3>'+pairs([[t('来源','Source'),h.provider],[t('项目','Project'),h.project],[t('目标','Target'),h.target],[t('执行 ID','Run ID'),s.turn],[t('规则','Rule'),h.rule.kind],[t('声明 HEAD','Claimed HEAD'),s.terminalRecord?.claimedHead],[t('冻结摘要','File SHA-256'),s.artifact],[t('审查对象','Subject'),s.subject],[t('仓库复核','Repository'),t('未验证','Unverified')],[t('发布','Release'),t('关闭','Disabled')]])+'<h3>'+t('操作记录','History')+'</h3><div class="trail">'+h.events.slice().reverse().map(x=>'<div class="event"><b>'+esc(labels[x.status])+'</b><small>'+esc(when(x.at))+'</small></div>').join('')+'</div><details><summary>'+t('交接原始字段','Raw handoff')+'</summary><pre>'+esc(JSON.stringify(h,null,2))+'</pre></details>'
}
async function render(){
 const ticket=++epoch
 current=null;shell()
 $('pipeline').innerHTML='<div class="zero"><b>'+(selected?t('读取证据中…','Loading evidence…'):t('未选中任务','No task selected'))+'</b><p>'+t('授权宿主核对实际执行目标，网页不派单、不审批。','The host verifies the target. This page cannot send or approve tasks.')+'</p></div>'
 $('detail').textContent=page===4?t('目标由受信操作员登记，未自动读取任何会话。','Targets are registered by a trusted operator. No sessions are scanned.'):t('无可显示的证据。','No evidence to show.')
 if(!selected)return
 const r=rows.find(x=>x.request===selected)
 if(r.status==='UNVERIFIED'){$('detail').textContent=next.UNVERIFIED;$('pipeline').textContent=t('证据不可用','Evidence unavailable');return}
 try{
  const h=await api({op:'handoff',request:selected})
  if(ticket!==epoch)return
  if(h.evidence.revision!==r.revision||h.notes.seq!==r.notes.seq)throw Error(t('读数已变化，刷新账本以对账。','Ledger changed. Refresh to reconcile.'))
  current=h;draw(r,h)
 }catch(e){if(ticket===epoch){$('pipeline').textContent=t('证据不可用','Evidence unavailable');$('detail').textContent=e.message}}
}
async function sync(){
 const ticket=++epoch,restore=keepFocus()
 current=null;connected=false;$('app').inert=true
 try{
  const fresh=await api({op:'board'})
  if(ticket!==epoch)return
  for(const e of document.querySelectorAll('#app :disabled'))e.disabled=false
  view=fresh;lang=fresh.language||lang;localize();document.body.dataset.theme=view.theme;connected=true;$('notice').textContent=''
  await render()
 }catch(e){if(ticket===epoch){$('notice').textContent=t('未连接，禁止操作。','Disconnected. Actions disabled. ')+e.message;$('detail').textContent=t('证据不可用','Evidence unavailable');$('pipeline').textContent=t('读数已失效','Stale data');for(const el of document.querySelectorAll('#app button,#app select,#app input'))el.disabled=true
 $('header').textContent=t('连接中断 · 旧快照已停用','Disconnected · Snapshot disabled')
 $('total').textContent='—'
 $('list').innerHTML='<button class="act" data-op="refresh">'+t('重试连接','Reconnect')+'</button>'}}
 finally{$('app').inert=false;if(connected){restore();checkFonts()}else document.querySelector('#list button')?.focus()}
}
async function checkFonts(){
 const failed=await Promise.allSettled(['A9 Geist','A9 Geist Mono','A9 Source Han'].map(async family=>{
  if(!(await document.fonts.load('500 12px "'+family+'"',family==='A9 Source Han'?'工程':'123')).length)throw Error()
 }))
 $('fontWarning').textContent=failed.some(r=>r.status!=='fulfilled')?t('字体加载失败，正在使用备用字体。请核对安装包并重新载入。','Font load failed. Fallback active. Verify the package and reload.'):''
}
function modal(kind){
 const r=current
 if(kind==='triage'&&!r)return
 $('submit').disabled=false
 if(kind==='plan'&&!view.routes.length){$('notice').textContent=t('请先登记项目和精确目标。','Register the project and exact target first.');return}
 form={kind,r}
 $('formTitle').textContent={bind:t('登记项目与目标','Register project and target'),plan:t('新建任务计划','Plan a task'),triage:t('优先级与阻断','Priority and hold')}[kind]
 $('formError').textContent=''
 $('inputs').innerHTML=kind==='bind'?'<label>'+t('项目 ID','Project ID')+'<input required name="project" maxlength="76" placeholder="sandbox"></label><label>'+t('目标类型','Target type')+'<select name="provider"><option>host</option><option>thread</option><option>fixture</option></select></label><label>'+t('精确目标 ID','Exact target ID')+'<input required name="target" maxlength="151"></label><label><span><input type="checkbox" required> '+t('已核对目标授权及投递、观察、收件能力','I verified authorization, delivery, observation and artifact access.')+'</span></label><p>'+t('只写入本地绑定，不访问外部服务。','Local binding only. No external service is contacted.')+'</p>':kind==='plan'?'<label>'+t('项目与目标','Projects and targets')+'<select name="route" required><option value="">'+t('选择已核对的精确目标','Select a verified target')+'</option>'+view.routes.map((a,i)=>'<option value="'+i+'" ' +''+'>'+esc(a.project+' / '+a.target)+'</option>').join('')+'</select></label><label>'+t('唯一任务 ID','Unique task ID')+'<input name="request" required maxlength="76"></label><label>'+t('工程目标','Goal')+'<textarea rows="4" name="goal" required maxlength="3000"></textarea></label><label>'+t('验收规则','Verification rule')+'<select name="kind" id="kind"><option value="bytes/1">'+t('指定 SHA-256','Expected SHA-256')+'</option><option value="layers/1">'+t('依赖批次','Dependency batches')+'</option><option value="witness/1">'+t('外部签名审查','External witness')+'</option></select></label><label><span id="policyLabel">'+t('预先核准的 64 位小写十六进制摘要','Approved digest in 64 lowercase hex characters')+'</span><textarea name="rule" rows="3" required></textarea></label><p>'+t('新任务仅登记，人工门不可跳过。请勿录入密钥或敏感数据。','Planning only. A human decision is required. Never enter secrets.')+'</p>':'<p>'+esc(r.request)+'</p><label>'+t('优先级','Priority')+'<select name="priority">'+['P0','P1','P2','P3'].map(p=>'<option '+(r.notes.priority===p?'selected':'')+'>'+p+'</option>').join('')+'</select></label><label>'+t('阻断原因，清空解除','Hold reason (clear to remove)')+'<textarea rows="3" maxlength="180" name="blocker">'+esc(r.notes.blocker)+'</textarea></label><p>'+t('阻断拦截后续领取。已发送的工作不会被暂停或取消。','A hold blocks new claims. It cannot pause or cancel delivered work.')+'</p>'
 $('editor').noValidate=true
 $('modal').showModal()
}
$('modal').oncancel=e=>{if(form?.pending)e.preventDefault()}
$('editor').onsubmit=async e=>{
 e.preventDefault()
 if(!connected||$('submit').disabled||form.pending||form.uncertain)return
 form.pending=true
 const d=Object.fromEntries(new FormData(e.currentTarget)),{kind,r}=form
 $('submit').disabled=true
 try{
  let q
  if(!$('editor').checkValidity())throw Error(t('请填写所有必填项并核对授权。','Complete all required fields and confirm any required authorization.'))
  if(kind==='bind')q={op:kind,...d}
  if(kind==='triage')q={op:kind,request:r.request,revision:r.evidence.revision,seq:r.notes.seq,...d}
  if(kind==='plan'){
   if(!d.route)throw Error(t('请选择目标。','Choose a target.'))
   const route=view.routes[Number(d.route)]
   const rule={kind:d.kind}
   if(d.kind==='layers/1')rule.nodes=JSON.parse(d.rule)
   else if(d.kind==='bytes/1')rule.sha256=d.rule.trim()
   else rule.publicKey=d.rule.trim()
   q={op:kind,project:route.project,target:route.target,spec:{request:d.request,goal:d.goal,rule,gate:'OWNER_REQUIRED'}}
  }
  try{await api(q)}catch(err){form.uncertain=true;throw Error(err.message+' '+t('请关闭窗口并刷新账本。','Close this dialog and refresh the ledger.'))}
  $('modal').close()
  if(kind!=='triage'){page=kind==='bind'?4:0;project=q.project;selected=d.request||'';filter=0;$('search').value=''}
  await sync()
  if(connected)$('notice').textContent=t('已保存到本地账本。','Saved to the local ledger.')
 }catch(err){$('formError').textContent=err instanceof SyntaxError?t('请输入有效的依赖 JSON。','Enter valid dependency JSON.'):err.message}
 finally{form.pending=false;$('submit').disabled=!!form.uncertain}
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b)return
 const {op}=b.dataset
 if(op==='dismiss')return form?.pending?undefined:$('modal').close()
 if(op==='refresh')return sync()
 if(!connected)return
 if(op==='language'){
  try{
   b.disabled=true
   await api({op:'language',language:t('en','zh')})
   await sync()
  }catch{b.disabled=false;$('notice').textContent=t('语言保存失败，请刷新。','Could not save language. Refresh.')}
  return
 }
 if(op==='theme'){
  const theme=document.body.dataset.theme==='light'?'dark':'light'
  b.disabled=true
  try{await api({op:'theme',theme});document.body.dataset.theme=theme;try{localStorage.setItem('scheme',theme)}catch{};shell();document.querySelector('[data-op=theme]').focus()}
  catch{b.disabled=false;$('notice').textContent=t('主题保存未确认，请刷新核对。','Theme save unconfirmed. Refresh to check.')}
  return
 }
 if(op==='close'||op==='toggle'){
  const hidden=$('app').classList.toggle('wide',op==='close'||!$('app').classList.contains('wide'))
  $('toggle').setAttribute('aria-expanded',String(!hidden));$('toggle').focus();return
 }
 if(['plan','bind','triage'].includes(op))return modal(op)
 if(op==='export'&&current){
  const fresh=await api({op:'handoff',request:current.request}).catch(()=>null)
  if(!fresh||!current||fresh.request!==current.request||fresh.evidence.revision!==current.evidence.revision||fresh.notes.seq!==current.notes.seq){$('notice').textContent=t('状态变化或读取失败。请刷新后再导出。','Data changed or unavailable. Refresh before exporting.');return}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(fresh,null,2)],{type:'application/json'}));a.download=fresh.request+'-handoff-'+lang+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);return
 }
 if('page'in b.dataset){page=Number(b.dataset.page);filter=0;$('search').value=''}
 else if('row'in b.dataset)selected=b.dataset.id
 else if('filter'in b.dataset)filter=Number(b.dataset.filter)
 else return
 $('app').classList.remove('wide');$('toggle').setAttribute('aria-expanded','true');$('detail').parentElement.scrollTop=0;await render()
})
document.addEventListener('change',e=>{
 if(connected&&e.target.id==='project'){project=e.target.value;render()}
 if(e.target.id==='kind')$('policyLabel').textContent={'layers/1':t('依赖 JSON，如 ','Dependency JSON, e.g. ')+'[["build",[]],["test",["build"]]]','bytes/1':t('预先核准的 64 位小写十六进制摘要','Approved digest in 64 lowercase hex characters'),'witness/1':t('可信审查者的 Ed25519 公钥 PEM','Trusted reviewer Ed25519 public key in PEM format')}[e.target.value]
})
$('search').oninput=()=>{if(connected)render()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').open&&!e.target.matches('input,textarea,select')&&connected)$('close').click()})
sync()
