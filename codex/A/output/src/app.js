const money = cents => (cents / 100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const safe = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stateNames = {draft:'草稿',pending:'待采购主管审核',finance:'待财务复核',rejected:'已驳回',issued:'已下达'};
const names = {buyer:'采购员',supervisor:'采购主管',finance:'财务',supplier:'供应商'};
const roleName = p => p.supplier || names[p.role];
const needsFinance = order => Model.total(order.rows) > Model.limitCents;
const btn = (action,label,icon='',cls='btn soft')=>`<button type="button" class="${cls}" data-action="${action}">${icon?ic(icon,16):''}${label}</button>`;
const dialog = document.getElementById('dialog');
const toastBox = document.getElementById('toast');
let store, person, selected, selectedTask, pendingCommand, toastTimer;
const receipts = new Map();
const order = ()=>store.orders.find(d=>d.id===selected);
function toast(message) {
  clearTimeout(toastTimer);
  toastBox.textContent=message;
  toastBox.classList.add('show');
  toastTimer=setTimeout(()=>toastBox.classList.remove('show'),3300);
}
function clearTransient() {
  if (dialog.open) dialog.close();
  pendingCommand=null;
  dialog.replaceChildren();
  clearTimeout(toastTimer);
  toastBox.textContent='';
  toastBox.classList.remove('show');
}
function render() {
  const content=person.role==='supplier' ? supplierScreen(person,Model.tasksFor(store,person),selectedTask) : orderScreen(order(),person);
  document.getElementById('app').innerHTML=pageShell(person,content);
}
function start(mode) {
  clearTransient();
  store=Model.create(mode);
  person=Model.people[mode==='start'?'buyer':'supervisor'];
  selected='CG-002';
  selectedTask=null;
  receipts.clear();
  render();
}
function switchRole(id) {
  if (!Object.hasOwn(Model.people,id)) return;
  clearTransient();
  person=Model.people[id];
  selectedTask=null;
  render();
}
function openDialog(title,body,footer='',wide=false) {
  dialog.classList.toggle('wide',wide);
  dialog.innerHTML=`<div class="modalhead"><h2 id="dialog-title">${title}</h2><button type="button" class="iconbtn" data-action="close" aria-label="关闭">${ic('x')}</button></div>
    <div class="modalbody">${body}</div>${footer?`<div class="modalfoot">${footer}</div>`:''}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
}
function roles() {
  const groups=[
    ['内部人员',[Model.people.buyer,Model.people.supervisor,Model.people.finance]],
    ['供应商',[Model.people.supplierA,Model.people.supplierB]]
  ];
  openDialog('切换演示角色',groups.map(([label,list])=>`<div class="role-group"><h3>${label}</h3>${list.map(p=>`<button class="identityrow ${p.id===person.id?'chosen':''}" data-role="${p.id}">
    <span class="avatar">${p.name[0]}</span><span><b>${roleName(p)}</b><small>${p.name}</small></span>${p.id===person.id?`<em>当前角色</em>${ic('check',16)}`:ic('right',15)}</button>`).join('')}</div>`).join(''));
}
function resetDialog() {
  const choice=(mode,title,desc,icon)=>`<button class="startchoice" data-mode="${mode}"><i>${ic(icon,23)}</i><span><b>${title}</b><small>${desc}</small></span>${ic('right',16)}</button>`;
  openDialog('重置演示',`<p class="dialogintro">选择起点后，本次操作记录与任务将清空。</p>
    ${choice('review','恢复主管审核现场','采购主管视角，两笔采购单均已提交。','shield')}
    ${choice('start','从采购提交开始','采购员视角，两笔采购单均待提交。','send')}`);
}
function orderPicker() {
  openDialog('切换采购单',store.orders.map(d=>`<button class="pickrow ${selected===d.id?'selected':''}" data-order="${d.id}">
    <span><b class="num">${d.id}</b><small>${d.source} · V${d.version} · ${stateNames[d.state]}</small></span><strong class="num">¥${money(Model.total(d.rows))}</strong>${ic(selected===d.id?'check':'right',16)}</button>`).join(''));
}
function orderRef(d) {
  return `<div class="decisionref"><span><b>${d.id}</b> <small>V${d.version}</small></span><strong class="num">¥${money(Model.total(d.rows))}</strong></div>`;
}
function audit(d) {
  const events=d.events.slice().reverse().map(e=>`<div class="record"><span class="recorddot"></span><div><strong>${safe(e.title)} <em class="ver">V${e.version}</em></strong>
    <small>${safe(e.who)}　·　${safe(e.time)}</small><p>${safe(e.detail)}</p></div></div>`);
  const archive=d.versions.length?`<h3 class="modsection">驳回原版</h3>${d.versions.map(v=>`<button class="archive" data-version="${v.version}">
    <b>V${v.version} · ${v.stage==='finance'?'财务':'主管'}驳回</b><span>查看原版 ${ic('right',14)}</span></button>`).join('')}`:'';
  openDialog('审批记录',`<div class="modalref">${d.id}　·　当前版本 V${d.version}</div>${events.join('')||'<p class="muted">尚无审批记录。</p>'}${archive}`);
}
function archived(d,version) {
  const v=d.versions.find(item=>item.version===version);
  if (!v) return;
  openDialog('驳回原版',`<div class="decisionref"><b>${d.id}　V${v.version}</b><strong>¥${money(v.totalCents)}</strong></div>
    <div class="archmeta">${safe(v.who)} · ${safe(v.time)}<p><b>驳回原因</b> ${safe(v.reason)}</p></div>
    ${lineTable(v.rows)}<div class="archmeta">到货仓库　${safe(v.warehouse)}　·　要求到货日　${safe(v.delivery)}
    ${v.note?`<p>原版备注　${safe(v.note)}</p>`:''}</div>`,btn('history','返回审批记录','back'),true);
}
function facts(d) {
  const gap=!!d.rows[0].sourceLine;
  const details=d.rows.map(r=>{
    const source=gap ? `${safe(r.sourceLine)} · 报价可供 ${r.quoteLimit} ${r.unit}` : `有效供货条件价 ¥${money(r.unitCents)} / ${r.unit} · 起订 ${r.minimum} ${r.unit}`;
    const reserved=gap?`<div class="holdline"><span>报价待审占用 <b>${r.heldQuantity} ${r.unit}</b></span><span>缺口待审占用 <b>${r.heldQuantity} ${r.unit}</b></span><span>已下达 <b>${d.state==='issued'?r.quantity:0} ${r.unit}</b></span></div>`:'';
    return `<div class="evidence"><div class="between"><b>${safe(r.name)}</b><span>${safe(r.supplier)}</span></div><p>${source}</p>${reserved}</div>`;
  });
  const basis = !gap ? '手动补库按有效供货条件核价，无关联销售单。' :
    d.state==='rejected' ? '本版已驳回，未生效的报价额度及缺口占用已逐行释放。' :
    d.state==='issued' ? '本版已下达，待审占用已转为对应行的已下达量。' :
    '按销售来源行核对报价额度及未采购余额，数量沿用各行单位。';
  openDialog('采购依据',`${orderRef(d)}<p class="dialogintro">${basis}</p>
    ${details.join('')}<div class="archmeta">到货仓库　${d.warehouse}　·　要求到货日　${d.delivery}${d.note?`<p>采购备注　${safe(d.note)}</p>`:''}</div>`);
}
function taskResults(d) {
  if(d.state!=='issued')return;
  const tasks=store.tasks.filter(t=>t.orderId===d.id && t.version===d.version);
  openDialog('任务下达结果',`${orderRef(d)}${tasks.map(t=>`<div class="evidence"><div class="between"><b>${t.supplier} · ${t.id}</b>
    <strong>¥${money(Model.total(t.rows))}</strong></div><p>${t.rows.length} 行明细　·　${t.warehouse}　·　${t.delivery} 到货</p>
    <button data-handoff="${t.supplier==='甲供方'?'supplierA':'supplierB'}" class="textbtn">以该供方身份查看 ${ic('right',14)}</button></div>`).join('')}`);
}
function nodeInfo(d,id) {
  const s=steps(d).find(n=>n.id===id);
  if(!s)return;
  const descriptions={
    submit:d.id==='CG-001'&&d.version===1?'销售缺口复核完成后，系统自动提交采购主管审核。':'采购员核对供方、数量、含税采购价及到货要求后提交。',
    pending:'主管按整单含税金额审核。金额不超过 50,000.00 元时，通过即可下达。',
    finance:'整单超过 50,000.00 元，须由另一名财务人员复核。复核完成前供方看不到任务。',
    issued:'最终下达前逐行复核报价、供货资格和交期，再按供方、到货仓和交货时间拆发明细。'
  };
  openDialog(s.title,`${orderRef(d)}<div class="node-info"><b>${s.who}</b><span>${stepLabels[stepState(d,id)]}</span></div><p>${descriptions[id]}</p>`,btn('history','查看审批记录','hist'));
}
function reviseForm(d) {
  const fields=d.rows.map((r,i)=>`<label class="editrow"><span><b>${r.name}</b><small>${r.supplier} · ¥${money(r.unitCents)} / ${r.unit}</small></span>
    <input type="number" data-qty="${i}" aria-label="${r.name}采购数量" step="1" min="${r.minimum}" ${r.quoteLimit==null?'':'max="'+r.quoteLimit+'"'} value="${r.quantity}"><span>${r.unit}</span></label>`).join('');
  return `<div class="modalref">${d.id}　·　V${d.version} → V${d.version+1}</div><div class="rejectreason"><strong>上版驳回原因</strong><p>${safe(d.versions.at(-1).reason)}</p></div>
    <h3 class="modsection">修订采购数量</h3>${fields}<div class="revtotal"><span>修订后整单含税金额</span><strong id="revision-total">¥${money(Model.total(d.rows))}</strong></div>
    <small class="routehint" id="revision-route">${needsFinance(d)?'主管审核 → 财务复核 → 任务下达':'主管审核 → 任务下达'}</small>
    <label for="note">修订说明 <small class="muted">选填</small></label><textarea id="note" placeholder="记录本次修订内容">${safe(d.note)}</textarea>`;
}
function actionDialog(action) {
  const d=order();
  if (!Model.allowed(d,person).includes(action)) return;
  pendingCommand={orderId:d.id,version:d.version,stage:d.state,action};
  const auto=d.id==='CG-001' && action==='submit';
  const finalCheck=d.state==='finance'||(d.state==='pending'&&!needsFinance(d));
  let title,body,confirm;
  if (action==='submit') {
    title=auto?'模拟缺口复核完成':'提交采购单';
    body=orderRef(d)+`<p>${auto?'演示销售缺口已复核的事件。系统核对来源行与未采购余额，占用对应报价额度并自动提交主管审核。':'按有效供货条件核对采购行后提交主管审核。供方在最终下达后收到本方任务。'}</p>`;
    confirm=auto?'触发自动提交':'确认提交';
  } else if(action==='approve') {
    title=d.state==='finance'?'财务复核通过？':'主管审核通过？';
    body=orderRef(d)+`<p>${finalCheck?'将逐行复核报价、供货资格与交期。校验全部通过后，按供方、到货仓和交货时间下达任务。':'整单金额超过 50,000.00 元。本次通过后转交另一名财务人员复核，供方任务仍不可见。'}</p>`;
    confirm=finalCheck?'通过并下达':'通过并转财务';
  } else if(action==='reject') {
    title='驳回采购单';
    body=orderRef(d)+`<label for="reason">驳回原因 <span class="required">必填</span></label>
      <textarea id="reason" required placeholder="说明需要采购员修订的内容"></textarea><p class="muted">${d.id==='CG-001'?'保留原版，释放未生效的报价额度及缺口占用。':'保留驳回原因和原版明细，退回采购员修订。'}</p>`;
    confirm='确认驳回';
  } else {
    title='修订并重提';
    body=reviseForm(d);
    confirm=`提交 V${d.version+1} 审核`;
  }
  openDialog(title,body+'<p id="error" role="alert"></p>',btn('close','取消')+btn('confirm',confirm,action==='reject'?'':'check',action==='reject'?'btn danger':'btn primary'));
  if(action==='reject')document.getElementById('reason').focus();
}
function quantities() {
  return [...dialog.querySelectorAll('[data-qty]')].map(el=>el.value===''?NaN:el.valueAsNumber);
}
function updatePreview() {
  const values=quantities();
  const cents=values.reduce((a,v,i)=>a+v*order().rows[i].unitCents,0);
  const valid=values.every(q=>Number.isSafeInteger(q)&&q>0)&&Number.isSafeInteger(cents);
  document.getElementById('revision-total').textContent=valid?'¥'+money(cents):'—';
  document.getElementById('revision-route').textContent=valid?(cents>Model.limitCents?'主管审核 → 财务复核 → 任务下达':'主管审核 → 任务下达'):'请填写有效的采购数量。';
}
function confirmAction() {
  if(!pendingCommand||!dialog.open||person.role==='supplier') return;
  const cmd={...pendingCommand};
  if(cmd.action==='reject')cmd.reason=document.getElementById('reason').value;
  if(cmd.action==='resubmit') {
    cmd.quantities=quantities();
    cmd.note=document.getElementById('note').value;
  }
  const result=Model.run(store,cmd,person);
  if(!result.ok) {
    document.getElementById('error').textContent=result.message;
    if(cmd.action==='reject')document.getElementById('reason').focus();
    return;
  }
  receipts.set(cmd.orderId,{command:cmd,person});
  clearTransient();
  render();
  toast(result.message);
}
function retry() {
  const receipt=receipts.get(selected);
  if(receipt?.person.id!==person.id)return;
  const result=Model.run(store,receipt.command,person);
  toast((result.repeated?'已返回原结果 · ':'')+result.message);
}
document.addEventListener('input',e=>{if (e.target.matches('[data-qty]'))updatePreview()});
document.addEventListener('click',e=>{
  const el=e.target.closest('button');
  if(!el)return;
  const {action,role,mode,handoff,node,task,version}=el.dataset;
  if(action==='close'){clearTransient();return}
  if(role||handoff){
    const taskMatch=handoff&&order()?.state==='issued' ? store.tasks.find(t=>t.orderId===selected&&t.supplier===Model.people[handoff]?.supplier) : null;
    switchRole(role||handoff);
    if(taskMatch){selectedTask=taskMatch.id;render()}
    return;
  }
  if(action==='roles'){roles();return}
  if(action==='reset'){resetDialog();return}
  if(mode==='review'||mode==='start'){start(mode);toast('已恢复所选演示起点');return}
  if(action==='work'){clearTransient();selectedTask=null;render();return}
  if(person.role==='supplier') {
    if(task && Model.tasksFor(store,person).some(t=>t.id===task)){selectedTask=task;render()}
    return;
  }
  if(el.dataset.order && store.orders.some(d=>d.id===el.dataset.order)) {
    clearTransient();selected=el.dataset.order;render();return;
  }
  if(node){nodeInfo(order(),node);return}
  if(version){archived(order(),Number(version));return}
  switch(action){
    case 'orders':orderPicker();break;
    case 'history':audit(order());break;
    case 'facts':facts(order());break;
    case 'tasks':taskResults(order());break;
    case 'submit':case 'approve':case 'reject':case 'resubmit':actionDialog(action);break;
    case 'confirm':confirmAction();break;
    case 'retry':retry();break;
  }
});
dialog.addEventListener('cancel',()=>{pendingCommand=null});
start('review');

