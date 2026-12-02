function railButton(action, icon, title, active = false) {
  return `<button class="railbtn ${active ? 'active' : ''}" data-action="${action}" title="${title}" aria-label="${title}">${ic(icon,21)}</button>`;
}
function pageShell(person, content) {
  const supplier = person.role === 'supplier';
  const navigation = supplier ? railButton('work','box','我的供货任务',true) :
    railButton('work','route','审批流程台',true) + railButton('orders','files','采购单据') + railButton('history','hist','审批记录');
  return `<div class="capp"><aside class="rail"><span class="cmark">${brand(28)}</span><div class="railrule"></div>
    <nav aria-label="业务导航">${navigation}</nav><div class="railbottom" title="${supplier ? safe(person.supplier) : '徐州运营中心'}">${ic('building',23)}</div></aside>
    <div class="cmain"><header class="cbar"><div class="cbrand"><strong>徐州供应链</strong><i></i><span>${supplier ? '供应商工作台' : '采购管理'}</span></div>
    <div class="ctools">${btn('reset','重置演示','reset','resetbtn')}
    <button data-action="roles" class="identity rolepicker" aria-label="切换角色，当前${roleName(person)}${safe(person.name)}">
      <span class="avatar">${safe(person.name[0])}</span><span>${safe(person.name)}<small>${roleName(person)}</small></span><span class="rolehint">切换角色 ${ic('down',13)}</span></button></div></header>
    ${content}</div></div>`;
}
function steps(d) {
  const auto = d.id === 'CG-001' && d.version === 1;
  return [
    {id:'submit',title:'采购提交',who:auto ? '系统自动提交' : '采购员 · 吴桐',icon:'send'},
    {id:'pending',title:'主管审核',who:'采购主管 · 林珂',icon:'shield'},
    ...(needsFinance(d) ? [{id:'finance',title:'财务复核',who:'财务 · 沈晴',icon:'wallet'}] : []),
    {id:'issued',title:'任务下达',who:'按供方拆发',icon:'box'}
  ];
}
function stepState(d, id) {
  const order = steps(d).map(s=>s.id);
  if (d.state === 'issued') return 'done';
  if (d.state === 'rejected') {
    if (id === d.rejectedAtStage) return 'declined';
    return order.indexOf(id) < order.indexOf(d.rejectedAtStage) ? 'done' : 'stopped';
  }
  const at = d.state === 'draft' ? 'submit' : d.state;
  return at === id ? 'now' : order.indexOf(id) < order.indexOf(at) ? 'done' : 'later';
}
const stepLabels = {now:'进行中',done:'已完成',later:'待流转',declined:'已驳回',stopped:'未流转'};
function mapView(d) {
  const node = s => {
    const state = stepState(d,s.id);
    return `<button data-node="${s.id}" class="node ${state}"><span class="nodecap"><i>${ic(s.icon,19)}</i>
      <small>${state==='now' ? '<b></b>' : ''}${stepLabels[state]}</small></span><strong>${s.title}</strong><span class="nodewho">${s.who}</span></button>`;
  };
  const time = d.submittedAt ? `${safe(d.submittedAt.slice(-5))} 提交` : '待提交';
  return `<section class="map" aria-label="采购单审批路径"><div class="maphead"><div><div class="mapid"><h2>${d.id}</h2>
    <span class="status ${d.state}"><i></i>${stateNames[d.state]}</span></div>
    <div class="mapmeta">${d.source}<i></i>版本 V${d.version}<i></i>${time}</div></div>
    <div class="maptotal"><span>整单含税金额（元）</span><strong><em>¥</em>${money(Model.total(d.rows))}</strong></div></div>
    <div class="nodes">${steps(d).map(node).join(`<span class="linkline">${ic('right',11)}</span>`)}</div></section>`;
}
function lineTable(rows) {
  const lines = rows.map((r,i)=>`<tr><td><div class="product"><span class="lineid">${String(i+1).padStart(2,'0')}</span>
    <span><b>${safe(r.name)}</b><small>${safe(r.spec)}</small></span></div></td><td>${safe(r.supplier)}</td>
    <td class="r">${r.quantity} ${safe(r.unit)}</td><td class="r num">${money(r.unitCents)}</td><td class="r num lineprice">${money(r.quantity*r.unitCents)}</td></tr>`);
  return `<table><caption class="sr">采购明细，含税单价与金额以人民币元计</caption><thead><tr><th scope="col">商品 / 规格</th>
    <th scope="col">供应商</th><th scope="col" class="r">采购数量</th><th scope="col" class="r">含税单价</th><th scope="col" class="r">含税金额</th></tr></thead>
    <tbody>${lines.join('')}</tbody></table>`;
}
function lineCard(d) {
  const suppliers = [...new Set(d.rows.map(r=>r.supplier))];
  const splits = suppliers.map((s,i)=>`<div class="splititem"><i class="supplierIcon s${i}">${safe(s[0])}</i><span>${safe(s)}</span>
    <strong class="num">¥${money(Model.total(d.rows.filter(r=>r.supplier===s)))}</strong></div>`);
  return `<article class="cpanel datacard"><div class="sectionhead"><div class="sectitle">${ic('files',20)}<h2>采购明细</h2><span class="number">${d.rows.length} 行</span></div>
    <div class="data-tools"><small>单位：人民币元</small>${btn('facts',d.id==='CG-001'?'采购依据与占用':'采购依据','list','textbtn')}</div></div>
    ${lineTable(d.rows)}<div class="csplit"><div class="sectionhead"><h3>${ic('split',15)} 供方拆分${d.state==='issued'?'结果':'预览'}</h3>
    <small>${d.state==='issued'?'已按本方明细下达':'最终获批后下达'}</small></div><div class="splititems">${splits.join('')}</div></div></article>`;
}
function decisionMessage(d) {
  const extra=Model.total(d.rows)-5000000;
  const delta=extra===0?'恰好等于 50,000.00 元门槛。':extra>0?`较 50,000.00 元门槛高 ${money(extra)} 元。`:`低于 50,000.00 元门槛。`;
  switch(d.state) {
    case 'draft': return [d.id==='CG-001'?'缺口复核后自动提交':'待采购员提交',d.id==='CG-001'?'按销售缺口与报价可用数量校验本单。':'核对供方、采购数量及到货要求。'];
    case 'pending': return [needsFinance(d)?'通过后，转财务复核':'通过后，拆发供方任务',`整单金额${delta}`];
    case 'finance': return ['待独立财务复核','主管已通过；财务复核通过后才拆发供方任务。'];
    case 'issued': return ['已拆发本方明细','按供方、到货仓和要求到货日生成任务。'];
    default: return [`${d.rejectedAtStage==='finance'?'财务':'主管'}已驳回`,d.versions.at(-1)?.reason || '请采购员修订后重提。'];
  }
}
function focusCard(d, person) {
  const allowed = Model.allowed(d,person);
  const [heading,body] = decisionMessage(d);
  let actions;
  if (allowed.includes('approve')) {
    actions=btn('reject','驳回','','btn reject')+btn('approve',d.state==='finance'?'复核通过':'审核通过','check','btn primary');
  } else if (allowed.includes('submit')) {
    actions=btn('submit',d.id==='CG-001'?'模拟缺口复核并自动提交':'提交主管审核','send','btn primary');
  } else if (allowed.includes('resubmit')) {
    actions=btn('resubmit','修订并重提','pen','btn primary');
  } else if (d.state==='issued') {
    actions=btn('tasks','查看下达结果','box','btn soft');
  } else {
    const next={pending:'supervisor',finance:'finance',rejected:'buyer',draft:'buyer'}[d.state];
    actions=`<button class="btn soft nexthandoff" data-handoff="${next}">${ic('switch',16)}切换为${roleName(Model.people[next])}</button>`;
  }
  const who=d.state==='draft'?'待提交':d.id==='CG-001'&&d.version===1?'系统自动提交':'吴桐 · 采购员';
  const tag={draft:'采购提交',pending:'主管审核',finance:'财务复核',issued:'下达完成',rejected:'退回采购'}[d.state];
  return `<aside class="cpanel focuscard"><div class="sectionhead"><div class="sectitle">${ic('shield',20)}<h2>当前处理</h2></div><span class="focustag">${tag}</span></div>
    <div class="currentnote ${d.state}"><i>${ic(d.state==='rejected'?'back':d.state==='issued'?'check':'route',19)}</i><div><strong>${heading}</strong><p>${safe(body)}</p></div></div>
    <dl class="focusinfo"><div><dt>提交人</dt><dd>${who}</dd></div><div><dt>到货仓库</dt><dd>${safe(d.warehouse)}</dd></div>
    <div><dt>要求到货日</dt><dd>${safe(d.delivery)}</dd></div></dl>
    <div class="focusfoot"><div class="actions">${actions}</div></div></aside>`;
}
function activity(d,person) {
  const e=d.events.at(-1);
  const receipt=receipts.get(d.id);
  const retry=receipt?.person.id===person.id && receipt.command.version+(receipt.command.action==='resubmit'?1:0)===d.version;
  return `<section class="activity"><span class="acticon">${ic('hist',18)}</span><strong>最近动态</strong><span class="actline"></span>
    <span class="acttime">${e?safe(e.time.slice(-5)):'—'}</span><span class="actdesc">${e?`${safe(e.who)} · ${safe(e.title)} · V${e.version}`:'等待采购提交'}</span>
    <div class="activitytools">${retry?btn('retry','重试上次操作','reset','textbtn'):''}${btn('history','查看记录','right','textbtn')}</div></section>`;
}
function orderScreen(d,person) {
  return `<main data-state="${d.state}"><div class="ctitle"><div><h1>审批流程台</h1><p>徐州运营中心 <i></i> 采购审批与下达</p></div>
    ${btn('orders','切换采购单','switch','btn soft')}</div>${mapView(d)}
    <div class="cgrid">${lineCard(d)}${focusCard(d,person)}</div>${activity(d,person)}</main>`;
}

