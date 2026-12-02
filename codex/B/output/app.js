const el = id => document.getElementById(id);
const glyph = name => '<svg class="icon" aria-hidden="true"><use href="#' + name + '"/></svg>';
const escapeText = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const main = el('workspace');
const dialog = el('dialog');
let role = 'buyer';
let selected = 'CG-002';
let page = 'work';
let confirmation;
let toastTimer;

const orderNow = () => demo.orders.find(order => order.id === selected);
const external = () => role === 'jia' || role === 'yi';
const workLabel = () => ({ buyer: '采购单', lead: '主管审批', finance: '财务复核' })[role] || '本方任务';

function render() {
  const label = workLabel();
  const links = [['work', label, external() ? 'send' : 'list']];
  if (!external()) links.push(['history', '审批记录', 'clock']);
  el('navigation').innerHTML = links.map(([key, name, icon]) =>
    '<button type="button" class="side-link" data-page="' + key + '" ' +
    (page === key ? 'aria-current="page"' : '') + '>' + glyph(icon) + name + '</button>').join('');
  el('breadcrumb').textContent = (external() ? '供货协作' : '采购管理') + ' / ' + (page === 'history' ? '审批记录' : label);
  if (external()) {
    main.innerHTML = supplierView();
    return;
  }
  const order = orderNow();
  main.innerHTML = heading(page === 'history' ? '审批记录' : label) +
    (page === 'history' ? historyView(order) : routeView(order) +
    '<div class="columns">' + tableView(order.lines, order.date) + workView(order) + '</div>');
}

function heading(title) {
  return '<div class="work-head"><div class="work-name"><h1>' + title + '</h1></div>' +
    '<div class="switchline"><span class="switch-label">切换采购单</span><div class="switcher" role="group" aria-label="切换采购单">' +
    demo.orders.map(order => '<button type="button" data-order="' + order.id + '" aria-pressed="' +
      (order.id === selected) + '">' + order.id + '</button>').join('') + '</div></div></div>';
}

function routeView(order) {
  const amount = total(order.lines);
  const over = amount > threshold;
  const { state } = order;
  const events = order.events.filter(event => event.version === order.version);
  const submitted = state !== 'draft';
  const leadDone = events.some(event => event.action.startsWith('主管审核通过'));
  const last = events.at(-1);
  const rejectedBy = state === 'rejected' ? last.actor : '';
  const nodes = [
    [submitted ? 'done' : 'active', submitted ? 'check' : 'list', '采购提交', submitted ? events[0].actor + ' ' + events[0].time.slice(11) : '林禾待提交'],
    [state === 'lead' ? 'active' : leadDone ? 'done' : '', rejectedBy === '周岚' ? 'x' : 'person', '主管审核', rejectedBy === '周岚' ? '周岚已驳回' : leadDone ? '周岚已通过' : '周岚'],
    [!over ? 'skipped' : state === 'finance' ? 'active' : state === 'issued' ? 'done' : '', rejectedBy === '陈宁' ? 'x' : 'finance', '财务复核', !over ? '本单免加签' : rejectedBy === '陈宁' ? '陈宁已驳回' : '另一名财务人员'],
    [state === 'issued' ? 'done' : '', 'send', '任务下达', state === 'issued' ? '已拆发 ' + order.tasks.length + ' 项' : '按供方、到货地和交货时间拆发']
  ];
  const top = 'M350 24H920';
  const shortcut = 'M350 24H420Q432 24 432 36V84Q432 96 444 96H809Q821 96 821 84V36Q821 24 833 24H920';
  const route = '<svg class="lines" aria-hidden="true" viewBox="0 0 1000 120" preserveAspectRatio="none">' +
    '<path class="inactive" d="' + (over ? shortcut : top) + '"/><path class="' + (state === 'rejected' ? 'inactive' : 'chosen') +
    '" d="' + (over ? top : shortcut) + '"/><path class="' + (submitted ? 'travelled' : 'inactive') + '" d="M80 24H350"/></svg>';
  const arrows = over ? '<i class="flow-arrow" style="left:50%"></i><i class="flow-arrow" style="left:78%"></i>'
    : '<i class="flow-arrow lower" style="left:49%"></i><i class="flow-arrow lower" style="left:77%"></i>';
  const rule = over ? '整单比 ¥50,000.00 门槛高 <strong>¥' + money(amount - threshold) + '</strong>，须经财务复核。'
    : '整单为 ¥' + money(amount) + '，主管通过后直接下达。';
  return '<section class="hero" aria-label="审批路径"><div class="hero-head"><div><div class="order-head">' +
    '<span class="order-type">采购单</span><strong class="order-id">' + order.id + '</strong><span class="version">V' + order.version +
    '</span></div><div class="meta"><span>' + order.source + '</span><span>' + (order.sales ? '来源 ' + order.sales : '无来源销售单') +
    '</span><span>采购员 林禾</span></div></div><div class="hero-total"><div class="small">整单含税金额</div>' +
    '<div class="big-money"><span class="yuan">¥</span>' + money(amount) + '</div></div></div>' +
    '<div class="route-area"><div class="route-caption"><div class="route-title">' + glyph('route') +
    '审批路径</div><span class="route-state ' + (state === 'rejected' ? 'route-rejected' : '') + '">' + states[state] + '</span></div><div class="diagram">' + route +
    (state === 'rejected' ? '' : arrows) + nodes.map(([css, icon, title, sub], index) =>
      '<div class="node n' + (index + 1) + ' ' + css + '"><span class="disc">' + glyph(icon) + '</span><div class="node-title">' +
      title + '</div><div class="node-sub">' + sub + '</div></div>').join('') +
    '<div class="branch-note ' + (!over && state !== 'rejected' ? 'active-branch' : '') + '">≤ ¥50,000.00 直接下达</div></div></div>' +
    '<div class="route-foot">' + glyph('rule') + '<span>' + rule + '</span></div></section>';
}

function tableView(lines, date, task = null) {
  const rows = lines.map(line => '<tr>' + (task ? '' : '<td>' + people[line.supplier].name + '</td>') +
    '<td><div class="product">' + line.name + '</div><div class="spec">' + line.spec +
    '</div></td><td class="numcell qty">' + line.qty + ' <span class="unit">' + line.unit +
    '</span></td><td class="numcell money">' + money(line.price, 4) + '</td><td class="numcell money amount">' +
    money(line.qty * line.price) + '</td></tr>').join('');
  const subtotals = task ? '' : '<div class="subtotals">' + ['jia', 'yi'].map(id => '<span>' +
    people[id].name + '小计 <strong>¥' + money(total(lines.filter(line => line.supplier === id))) + '</strong></span>').join('') + '</div>';
  return '<section class="panel"><div class="panel-head">' + glyph(task ? 'send' : 'list') +
    '<h2>' + (task ? task.id : '采购明细') + '</h2><span class="head-meta">' +
    (task ? '已下达' : '2 家供方，共 ' + lines.length + ' 条明细') +
    '</span></div><div class="table-wrap"><table aria-label="' + (task ? task.id + ' 本方采购明细' : '采购明细') +
    '"><thead><tr>' + (task ? '' : '<th scope="col">供方</th>') +
    '<th scope="col">商品 / 规格</th><th scope="col" class="numcell">数量</th><th scope="col" class="numcell">含税单价（元）</th>' +
    '<th scope="col" class="numcell">含税金额（元）</th></tr></thead><tbody>' + rows +
    '</tbody></table></div><div class="total-row">' + subtotals + '<div class="sum"><span>' +
    (task ? '本方含税合计' : '整单含税合计') + '</span><b>¥' + money(total(lines)) +
    '</b></div></div><div class="delivery"><span>' + glyph('warehouse') + '到货仓 <b>' + (task?.warehouse || warehouse) +
    '</b></span><span>' + glyph('clock') + '要求到货 <b>' + escapeText(date) + ' 08:00</b></span></div></section>';
}

function workView(order) {
  const { state } = order;
  const buyerAction = permission(order, role, 'submit');
  const review = permission(order, role, 'approve');
  const over = total(order.lines) > threshold;
  const title = { buyer: '采购处理', lead: '主管处理', finance: '财务处理' }[role];
  const hints = {
    draft: ['待采购员提交', '提交后由采购主管审核，获批前供方不可见。'],
    lead: [over ? '主管通过后转财务复核' : '主管通过后直接下达',
      over ? '由另一名财务人员复核，期间两家供方均不可见任务。' : '逐行校验有效后，甲乙供方分别收到本方任务。'],
    finance: ['等待财务复核', '主管已通过。财务通过并完成下达校验后，供应商才可见本方任务。'],
    issued: ['已拆发 ' + order.tasks.length + ' 项任务', '甲乙供方各自仅能查看本方明细和采购价。'],
    rejected: ['已退回采购员', (order.events.at(-1)?.note || '') + ' 原版保留，修正后以新版本重提。']
  };
  let controls = '';
  if (buyerAction) {
    controls = '<form id="purchase-form"><label class="entry-label" for="date">要求到货日期 <small>年-月-日</small></label>' +
      '<input id="date" type="text" maxlength="10" aria-describedby="form-error" value="' + order.date + '" required>' +
      '<label class="entry-label" for="purchase-note">提交说明 <small>选填</small></label>' +
      '<textarea id="purchase-note" rows="2" maxlength="300">' + escapeText(order.note) + '</textarea>' +
      '<p class="error" id="form-error" role="alert" hidden></p><div class="actions"><button class="btn primary" type="submit">' +
      (state === 'rejected' ? '提交 V' + (order.version + 1) + ' 复审' : '提交主管审核') + '</button></div></form>';
  } else if (review) {
    controls = '<label class="entry-label" for="opinion">审批意见 <small>驳回时必填</small></label>' +
      '<textarea id="opinion" rows="2" maxlength="300" aria-describedby="form-error" placeholder="填写本次审核意见"></textarea>' +
      '<p class="error" id="form-error" role="alert" hidden></p><div class="actions">' +
      '<button class="btn" data-action="reject" type="button">' + glyph('back') + '驳回</button>' +
      '<button class="btn primary" data-action="approve" type="button">' + glyph('check') +
      (role === 'finance' ? '复核通过并下达' : '通过审核') + '</button></div>';
  }
  const retry = [...demo.results.values()].reverse().find(result =>
    result.orderId === order.id && result.role === role && result.version === order.version && result.action !== 'reject');
  return '<section class="panel process"><div class="panel-head">' + glyph('review') + '<h2>' +
    title + '</h2><span class="state-pill ' + (state === 'rejected' ? 'negative' : 'neutral') + '">' + states[state] +
    '</span></div><div class="process-body"><div class="info">' + glyph('route') + '<div><strong>' +
    hints[state][0] + '</strong><p>' + escapeText(hints[state][1]) + '</p></div></div>' + controls +
    (order.sales ? '<p class="hold">缺口待审占用 <strong>' + (order.held ? '报价额度及未采购余额已占用' : '0') + '</strong></p>' : '') +
    (retry ? '<button class="btn retry" data-retry="' + retry.key + '" type="button">重试' + (retry.action === 'submit' ? '提交' : '通过') +
      '请求</button>' : '') + '</div></section>';
}

function historyView(order) {
  const records = [...order.events].reverse().map(event => '<li><div><strong>' + event.action + '</strong><span class="event-version">V' +
    event.version + '</span></div><small>' + event.actor + '　' + event.time + '</small>' +
    (event.note ? '<p>' + escapeText(event.note) + '</p>' : '') + '</li>').join('');
  return '<section class="panel history"><div class="panel-head">' + glyph('clock') + '<h2>' + order.id +
    ' 审批记录</h2><span class="head-meta">' + order.events.length + ' 条记录</span></div>' +
    (records ? '<ol class="log">' + records + '</ol>' : '<p class="empty-note">提交主管审核后，操作记录将在这里显示。</p>') + '</section>';
}

function supplierView() {
  const tasks = demo.orders.flatMap(order => order.tasks.filter(task => task.supplier === role));
  return '<div class="work-head"><h1>本方任务</h1><span class="head-meta">' + people[role].name + ' · ' + tasks.length + ' 项已下达</span></div>' +
    (tasks.length ? '<div class="task-list">' + tasks.map(task => tableView(task.lines, task.date, task)).join('') + '</div>'
      : '<section class="panel empty"><div class="empty-icon">' + glyph('send') +
      '</div><h2>暂无已下达任务</h2><p>采购审批完成后，本方获派的任务将在这里显示。</p></section>');
}

function announce(message) {
  clearTimeout(toastTimer);
  const toast = el('feedback');
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4500);
}

function confirmAction(title, message, label, run) {
  confirmation = run;
  el('dialog-title').textContent = title;
  el('dialog-copy').textContent = message;
  el('confirm').textContent = label;
  dialog.showModal();
  el('cancel').focus();
}

function runAction(order, action, fields) {
  const result = act(order, role, action, fields);
  if (result.error) {
    announce(result.error);
    return;
  }
  if (!result.repeated) render();
  if (!result.repeated) main.focus({ preventScroll: true });
  announce((result.repeated ? '返回原结果。' : '') + result.message);
}

el('navigation').addEventListener('click', event => {
  const button = event.target.closest('[data-page]');
  if (!button) return;
  page = button.dataset.page;
  render();
  main.focus();
});

el('role').addEventListener('change', event => {
  role = event.target.value;
  page = 'work';
  el('feedback').hidden = true;
  render();
});

main.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.order) {
    selected = button.dataset.order;
    render();
    main.querySelector('[aria-pressed="true"]').focus();
    return;
  }
  const order = orderNow();
  if (button.dataset.retry) {
    const original = demo.results.get(button.dataset.retry);
    runAction(order, original.action, { retryKey: original.key });
  }
  if (!button.dataset.action) return;
  const action = button.dataset.action;
  const note = el('opinion').value.trim();
  if (action === 'reject' && !note) {
    el('opinion').setAttribute('aria-invalid', 'true');
    el('form-error').textContent = '请填写驳回原因，以便采购员修正后重新提交。';
    el('form-error').hidden = false;
    el('opinion').focus();
    return;
  }
  const reject = action === 'reject';
  const financeNext = role === 'lead' && total(order.lines) > threshold;
  confirmAction(reject ? '驳回采购单' : '通过审核',
    order.id + ' V' + order.version + '，整单含税 ¥' + money(total(order.lines)) + '。' +
    (reject ? '驳回后保留原因与原版，释放未生效占用。' :
      financeNext ? '主管通过后转财务复核。' : '通过后逐行校验，校验有效即向各供方下达。'),
    reject ? '确认驳回' : '确认通过', () => runAction(order, action, { note }));
});

main.addEventListener('input', event => {
  if (event.target.id === 'opinion' && event.target.value.trim()) {
    event.target.removeAttribute('aria-invalid');
    el('form-error').hidden = true;
  }
  if (event.target.id === 'date') {
    event.target.removeAttribute('aria-invalid');
    el('form-error').hidden = true;
  }
});

main.addEventListener('submit', event => {
  if (event.target.id !== 'purchase-form') return;
  event.preventDefault();
  const order = orderNow();
  const date = el('date').value.trim();
  const error = checkLines(order, date);
  if (error) {
    el('form-error').textContent = error;
    el('form-error').hidden = false;
    el('date').setAttribute('aria-invalid', 'true');
    el('date').focus();
    return;
  }
  runAction(order, 'submit', { date, note: el('purchase-note').value.trim() });
});

el('confirm').closest('form').addEventListener('submit', event => {
  event.preventDefault();
  dialog.close();
  confirmation();
});
for (const id of ['close', 'cancel']) el(id).onclick = () => dialog.close();
el('reset').onclick = () => confirmAction('重置演示', '本次操作与记录将清除，返回林禾的 CG-002 草稿。', '确认重置', () => {
  demo = newDemo();
  role = el('role').value = 'buyer';
  page = 'work';
  selected = 'CG-002';
  render();
  main.focus();
  announce('已恢复初始状态。');
});

render();
