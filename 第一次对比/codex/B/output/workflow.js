/* Local fixtures and state transitions for AC-023-04. All money uses integer cents. */
const states = {
  draft: '草稿', lead: '待采购主管审核', finance: '待财务复核',
  rejected: '已驳回', issued: '已下达'
};

const people = {
  buyer: { name: '林禾', title: '采购员' },
  lead: { name: '周岚', title: '采购主管' },
  finance: { name: '陈宁', title: '财务' },
  jia: { name: '甲供方', title: '供应商' },
  yi: { name: '乙供方', title: '供应商' }
};
const threshold = 5_000_000;
const warehouse = '徐州中心仓';

function newDemo() {
  const rice = { supplier: 'jia', name: '籼米', spec: '25 kg/袋', unit: '袋', qty: 300, price: 10000 };
  const soybean = { supplier: 'yi', name: '大豆油', spec: '5 L/桶，4 桶/箱', unit: '箱', price: 20000 };
  const rapeseed = { ...soybean, name: '菜籽油', price: 20001, qty: 1 };
  const common = { applicant: 'buyer', version: 1, date: '2026-12-05', note: '', tasks: [], leadActor: null };
  return {
    orders: [
      { ...common, id: 'CG-002', source: '手动补库采购', sales: null, state: 'draft', held: false,
        lines: [rice, { ...soybean, qty: 99 }, rapeseed], events: [] },
      { ...common, id: 'CG-001', source: '自动缺口采购', sales: 'XS-017', state: 'lead', held: true,
        lines: [rice, { ...soybean, qty: 100 }],
        events: [{ actor: '系统', action: '销售缺口自动提交', version: 1, time: '2026-12-03 09:00', note: '要求到货 2026-12-05 08:00。已占用报价额度及未采购余额。' }] }
    ],
    results: new Map(),
    minute: 15
  };
}
let demo = newDemo();

const total = lines => lines.reduce((sum, line) => sum + line.qty * line.price, 0);
const money = (cents, digits = 2) =>
  (cents / 100).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

function checkLines(order, date) {
  // The simulated catalog has active supplier eligibility and quotes through December 12.
  if (!/^2026-12-[0-9]{2}$/.test(date) || date < '2026-12-04' || date > '2026-12-12') return '所选到货日不在模拟供货条件有效期内。请选择 12 月 4 日至 12 日。';
  if (order.lines.some(line => !people[line.supplier] || line.qty < 1 || line.price <= 0 || line.valid === false)) {
    return '有采购行的报价、供货资格或交货条件失效。';
  }
  return '';
}

function addEvent(order, actor, action, note) {
  const time = new Date(Date.UTC(2026, 11, 3, 9, demo.minute++))
    .toISOString().slice(0, 16).replace('T', ' ');
  order.events.push({ actor, action, version: order.version, time, note });
}

function permission(order, role, action) {
  if (role === 'buyer') {
    return action === 'submit' && role === order.applicant && ['draft', 'rejected'].includes(order.state);
  }
  if (!['approve', 'reject'].includes(action) || role === order.applicant) return false;
  return (role === 'lead' && order.state === 'lead') ||
    (role === 'finance' && order.state === 'finance' && role !== order.leadActor);
}

function requestKey(order, role, action) {
  const version = order.version + Number(action === 'submit' && order.state === 'rejected');
  return [order.id, version, role, action].join('/');
}

function act(order, role, action, fields = {}) {
  const key = fields.retryKey || requestKey(order, role, action);
  const original = demo.results.get(key);
  if (original && original.role === role && original.orderId === order.id && original.action === action) {
    return { ...original, repeated: true };
  }
  if (!permission(order, role, action) || fields.retryKey) return { error: '当前角色或状态无法执行该操作。' };

  const person = people[role].name;
  let message;
  if (action === 'submit') {
    const error = checkLines(order, fields.date);
    if (error) return { error };
    if (order.state === 'rejected') order.version += 1;
    order.date = fields.date;
    order.note = fields.note;
    order.leadActor = null;
    order.state = 'lead';
    order.held = Boolean(order.sales);
    addEvent(order, person, order.version === 1 ? '提交采购单' : '按新版本重新提交',
      ['要求到货 ' + order.date + ' 08:00。', order.note, order.held && '已占用报价额度及未采购余额。'].filter(Boolean).join(' '));
    message = '已提交，等待采购主管审核。';
  } else {
    if (action === 'reject' && !fields.note?.trim()) return { error: '请填写驳回原因。' };
    const needsFinance = role === 'lead' && total(order.lines) > threshold;
    const validation = action === 'approve' && !needsFinance ? checkLines(order, order.date) : '';
    if (action === 'reject' || validation) {
      const release = order.held ? '已释放未生效的报价额度及未采购余额。' : '待审批占用为零。';
      order.held = false;
      order.state = 'rejected';
      addEvent(order, validation ? '系统' : person, validation ? '下达校验退回' : '驳回',
        (validation || fields.note.trim()) + ' ' + release);
      message = '采购单已退回。' + release;
    } else if (needsFinance) {
      order.leadActor = role;
      order.state = 'finance';
      addEvent(order, person, '主管审核通过', '转另一名财务人员复核。' + (fields.note ? ' ' + fields.note : ''));
      message = '主管已通过，等待财务复核。';
    } else {
      const groups = new Map();
      for (const line of order.lines) {
        const group = [line.supplier, warehouse, order.date + ' 08:00'].join('/');
        if (!groups.has(group)) groups.set(group, { supplier: line.supplier, warehouse, date: order.date, lines: [] });
        groups.get(group).lines.push({ ...line });
      }
      order.tasks = [...groups.values()].map((task, index) => ({
        ...task, id: 'RW-' + order.id.slice(3) + '-' + String(index + 1).padStart(2, '0')
      }));
      order.held = false;
      order.state = 'issued';
      addEvent(order, person, role === 'finance' ? '财务复核通过并下达' : '主管审核通过并下达',
        '逐行校验通过，已拆发 ' + order.tasks.length + ' 项供方任务。' + (fields.note ? ' ' + fields.note : ''));
      message = '已下达，已拆发 ' + order.tasks.length + ' 项供方任务。';
    }
  }
  const result = { key, role, orderId: order.id, action, version: order.version, message };
  demo.results.set(key, result);
  return result;
}
