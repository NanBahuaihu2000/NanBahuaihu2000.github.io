(() => {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* 基础数据：两笔虚构采购单，业务规则以 spec 为准                      */
  /* ------------------------------------------------------------------ */
  const SUPPLIERS = {
    A: { id: 'A', key: '甲', name: '徐州绿源农产品有限公司', short: '绿源', contact: '王磊', avatar: '王' },
    B: { id: 'B', key: '乙', name: '徐州恒丰食品有限公司', short: '恒丰', contact: '赵强', avatar: '赵' }
  };

  const ROLES = {
    buyer: { key: 'buyer', person: '陈昱', label: '采购员', dept: '采购部', avatar: '陈', scope: '本组织授权的采购单' },
    supervisor: { key: 'supervisor', person: '周敏', label: '采购主管', dept: '采购部', avatar: '周', scope: '本组织授权的采购单 / 待我审批' },
    finance: { key: 'finance', person: '李倩', label: '财务', dept: '财务核算', avatar: '李', scope: '本核算组织 / 待我复核' },
    supplier: { key: 'supplier', label: '供应商', scope: '仅本方已下达任务' }
  };

  const STATUS = {
    draft: { label: '草稿', cls: 'draft', q: 'draft' },
    pending_supervisor: { label: '待主管审核', cls: 'pending', q: 'pending' },
    pending_finance: { label: '待财务复核', cls: 'pending-finance', q: 'finance' },
    dispatched: { label: '已下达', cls: 'done', q: 'done' },
    rejected: { label: '已驳回', cls: 'rejected', q: 'rejected' }
  };

  const LINE_HTML = [
    { no: 1, product: '冷鲜猪前腿肉', spec: '10kg/箱 / 当日冷链', qty: 150, unit: '箱', price: 200.0000, rate: 9, warehouse: '云龙仓', source: '补库维护' }
  ];
  const LINE_HTML_B = [
    { no: 2, product: '鲜鸡蛋', spec: '15kg/箱 / 无药残检测', qty: 300, unit: '箱', price: 60.0000, rate: 9, warehouse: '云龙仓', source: '补库维护' },
    { no: 3, product: '冷鲜牛腩', spec: '称重 / 当日冷链', qty: 66.667, unit: 'kg', price: 30.0000, rate: 9, warehouse: '云龙仓', source: '补库维护' }
  ];

  function makeSeed() {
    return {
      role: 'buyer',
      supplierId: 'A',
      clock: 9 * 60,
      selected: 'CG-002',
      busy: false,
      orders: {
        'CG-001': {
          id: 'CG-001',
          source: '自动缺口',
          sourceDetail: '销售缺口 / SO-2026-1201-018',
          auto: true,
          statusKey: 'pending_supervisor',
          version: 1,
          submittedBy: '陈昱',
          createdAt: '2026-12-03 08:42',
          submittedAt: '2026-12-03 08:42',
          supervisorAt: null,
          financeAt: null,
          dispatchedAt: null,
          rejectedAt: null,
          rejectedBy: null,
          rejectedStep: null,
          rejectReason: null,
          reserved: 50000.00,
          warehouse: '云龙仓',
          requiredAt: '2026-12-05 06:30',
          reason: '云龙区 3 所学校 12 月 5 日早餐缺口，按审核后的缺口自动提交',
          suppliers: [
            {
              id: 'A', qualified: true, requiredAt: '2026-12-05 06:30',
              lines: [
                { no: 1, product: '一级粳米', spec: '25kg/袋 / 苏北产', qty: 400, unit: '袋', price: 75.0000, rate: 9, warehouse: '云龙仓', source: 'SO-2026-1201-018 行 1' }
              ]
            },
            {
              id: 'B', qualified: true, requiredAt: '2026-12-05 06:30',
              lines: [
                { no: 2, product: '非转基因大豆油', spec: '5L/桶 / 一级', qty: 200, unit: '桶', price: 100.0000, rate: 9, warehouse: '云龙仓', source: 'SO-2026-1201-018 行 2' }
              ]
            }
          ],
          history: [
            { time: '2026-12-03 08:42', actor: '陈昱', role: '采购员', type: 'submit', label: '提交主管审核', note: '自动缺口提交；整单含税 ¥50,000.00', version: 1, amount: 50000.00 }
          ]
        },
        'CG-002': {
          id: 'CG-002',
          source: '手动补库',
          sourceDetail: '云龙仓安全库存补库 / 无销售单',
          auto: false,
          statusKey: 'draft',
          version: 1,
          submittedBy: '陈昱',
          createdAt: '2026-12-03 09:00',
          submittedAt: null,
          supervisorAt: null,
          financeAt: null,
          dispatchedAt: null,
          rejectedAt: null,
          rejectedBy: null,
          rejectedStep: null,
          rejectReason: null,
          reserved: 0,
          warehouse: '云龙仓',
          requiredAt: '2026-12-06 06:30',
          reason: '周末学校餐标临时上调，冻品与蛋类低于安全库存；两家供方合并下单',
          suppliers: [
            {
              id: 'A', qualified: true, requiredAt: '2026-12-06 06:30',
              lines: [
                { no: 1, product: '冷鲜猪前腿肉', spec: '10kg/箱 / 当日冷链', qty: 150, unit: '箱', price: 200.0000, rate: 9, warehouse: '云龙仓', source: '补库维护' }
              ]
            },
            {
              id: 'B', qualified: true, requiredAt: '2026-12-06 06:30',
              lines: [
                { no: 2, product: '鲜鸡蛋', spec: '15kg/箱 / 无药残检测', qty: 300, unit: '箱', price: 60.0000, rate: 9, warehouse: '云龙仓', source: '补库维护' },
                { no: 3, product: '冷鲜牛腩', spec: '称重 / 当日冷链', qty: 66.667, unit: 'kg', price: 30.0000, rate: 9, warehouse: '云龙仓', source: '补库维护' }
              ]
            }
          ],
          history: [
            { time: '2026-12-03 09:00', actor: '陈昱', role: '采购员', type: 'draft', label: '创建草稿', note: '手动补库 / 无销售单；尚未提交', version: 1, amount: 50000.01 }
          ]
        }
      }
    };
  }

  const state = makeSeed();

  /* ------------------------------------------------------------------ */
  /* 工具                                                               */
  /* ------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const fmt = (n) => Number(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtQty = (line) => line.unit === 'kg' ? Number(line.qty).toFixed(3) : String(Math.round(Number(line.qty)));
  const lineAmount = (line) => round2(Number(line.qty) * Number(line.price));
  const supplierSubtotal = (s) => round2(s.lines.reduce((a, l) => a + lineAmount(l), 0));
  const orderTotal = (o) => round2(o.suppliers.reduce((a, s) => a + supplierSubtotal(s), 0));
  const totalLines = (o) => o.suppliers.reduce((a, s) => a + s.lines.length, 0);
  const diffOf = (o) => round2(orderTotal(o) - 50000);
  const financeRequired = (o) => orderTotal(o) > 50000;
  const supplierGroup = (o, id = state.supplierId) => o.suppliers.find((s) => s.id === id) || null;
  const supplierOwnLines = (o) => { const g = supplierGroup(o); return g ? g.lines.length : 0; };
  const supplierOwnTotal = (o) => { const g = supplierGroup(o); return g ? supplierSubtotal(g) : 0; };
  const statusOf = (o) => STATUS[o.statusKey] || STATUS.draft;

  function currentRole() { return state.role; }
  function currentSupplier() { return SUPPLIERS[state.supplierId]; }
  function roleInfo() {
    if (state.role === 'supplier') {
      const s = currentSupplier();
      return { name: s.contact, avatar: s.avatar, label: '供应商', position: `供应商 / ${s.short}`, scope: '仅本方已下达任务' };
    }
    const r = ROLES[state.role];
    return { name: r.person, avatar: r.avatar, label: r.label, position: `${r.label} / ${r.dept}`, scope: r.scope };
  }
  function actor() {
    if (state.role === 'supplier') return { name: currentSupplier().contact, role: '供应商' };
    const r = ROLES[state.role];
    return { name: r.person, role: r.label };
  }
  function now() {
    const h = Math.floor(state.clock / 60), m = state.clock % 60;
    return `2026-12-03 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  function advance(min) { state.clock += min; }

  function pushHistory(o, { type, label, note, amount }) {
    const a = actor();
    o.history.push({ time: now(), actor: a.name, role: a.role, type, label, note, version: o.version, amount: amount == null ? orderTotal(o) : amount });
  }

  function visibleOrders() {
    const ids = ['CG-002', 'CG-001'];
    if (state.role === 'supplier') {
      return ids.filter((id) => {
        const o = state.orders[id];
        return o && o.statusKey === 'dispatched' && !!supplierGroup(o);
      });
    }
    return ids.filter((id) => !!state.orders[id]);
  }
  function actionableCount() {
    const ids = visibleOrders();
    if (state.role === 'buyer') return ids.filter((id) => ['draft', 'rejected'].includes(state.orders[id].statusKey)).length;
    if (state.role === 'supervisor') return ids.filter((id) => state.orders[id].statusKey === 'pending_supervisor').length;
    if (state.role === 'finance') return ids.filter((id) => state.orders[id].statusKey === 'pending_finance').length;
    return ids.length;
  }
  function defaultOrder() {
    const ids = visibleOrders();
    if (!ids.length) return null;
    if (state.role === 'buyer') return ids.includes('CG-002') ? 'CG-002' : ids[0];
    if (state.role === 'supervisor') return ids.find((id) => state.orders[id].statusKey === 'pending_supervisor') || ids[0];
    if (state.role === 'finance') return ids.find((id) => state.orders[id].statusKey === 'pending_finance') || ids[0];
    return ids[0];
  }
  function selectedOrder() {
    if (!state.selected) return null;
    const o = state.orders[state.selected];
    if (!o) return null;
    if (state.role === 'supplier' && (o.statusKey !== 'dispatched' || !supplierGroup(o))) return null;
    return o;
  }

  /* ------------------------------------------------------------------ */
  /* 样式/文本块                                                        */
  /* ------------------------------------------------------------------ */
  function statusChip(o) {
    const s = statusOf(o);
    return `<span class="status-chip ${s.cls}">${s.label}</span>`;
  }
  function chipFor(label, cls) { return `<span class="status-chip ${cls}">${label}</span>`; }

  function quotaText(o) {
    if (o.reserved > 0) return `¥${fmt(o.reserved)}`;
    if (o.statusKey === 'rejected') return '已释放';
    if (o.statusKey === 'dispatched') return '已转已下达';
    return '未占用';
  }
  function quotaClass(o) {
    if (o.statusKey === 'rejected') return 'ok';
    if (o.reserved > 0) return 'warn';
    return '';
  }
  function splitNote(o) {
    return o.suppliers.map((s) => `${s.key} ${SUPPLIERS[s.id].short} ¥${fmt(supplierSubtotal(s))}`).join(' / ');
  }

  function overLine(o) {
    const d = diffOf(o);
    if (d > 0) return { cls: 'warn', text: `超过审批线 ¥${fmt(d)}，需财务复核` };
    if (d === 0) return { cls: 'ok', text: '恰好等于审批线，无需财务复核' };
    return { cls: 'ok', text: `未超过审批线 ¥${fmt(Math.abs(d))}，无需财务复核` };
  }

  function kvRows(rows) {
    return rows.map((r) => `<div class="rail-kv"><span>${r[0]}</span><b class="${r[2] || ''}">${r[1]}</b></div>`).join('');
  }

  function checksHTML() {
    const check = `<span class="check-icon"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 4 4L19 6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
    return `<div class="checks" aria-label="系统校验">
      <div class="check">${check}<span>供方资质有效 <b>2 / 2</b></span></div>
      <div class="check">${check}<span>报价未失效、未超报价上限</span></div>
      <div class="check">${check}<span>交期满足 <b>12-06 06:30</b></span></div>
      <div class="check">${check}<span>来源无重复、未重复占用额度</span></div>
    </div>
    <div class="compact-checks">系统校验：供方资质 <b>2 / 2</b>、报价有效、交期满足、来源无重复</div>`;
  }

  function flowHTML(rows) {
    return `<div class="flow">${rows.map((r) => `<div class="flow-row"><span class="fi">${r.icon || ''}</span><span>${r.text}</span></div>`).join('')}</div>`;
  }

  const flowRight = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 12h14m0 0-5-5m5 5-5 5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const flowX = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 6l12 12M18 6 6 18" stroke-linecap="round"/></svg>`;

  /* ------------------------------------------------------------------ */
  /* 顶部、页头、角色菜单                                               */
  /* ------------------------------------------------------------------ */
  function topText() {
    if (state.role === 'supplier') {
      const n = visibleOrders().length;
      return n ? `本方任务 ${n}` : '暂无任务';
    }
    const n = actionableCount();
    if (state.role === 'buyer') return n ? `待提交 ${n}` : '暂无待办';
    if (state.role === 'supervisor') return n ? `待我审批 ${n}` : '暂无待办';
    return n ? `待我复核 ${n}` : '暂无待办';
  }

  function pageTitleText() {
    if (state.role === 'supplier') return '我的供货任务';
    if (state.role === 'buyer') return '采购单';
    if (state.role === 'finance') return '财务复核';
    return '采购审批';
  }
  function pageSubText() {
    if (state.role === 'buyer') return '采购员陈昱 / 我的采购单';
    if (state.role === 'supervisor') return '采购主管周敏 / 待我审批';
    if (state.role === 'finance') return '财务李倩 / 待我复核';
    const s = currentSupplier();
    return `供应商${s.short} / ${s.contact} / 仅本方任务`;
  }

  function renderTop() {
    const r = roleInfo();
    $('#roleAvatar').textContent = r.avatar;
    $('#rolePerson').textContent = r.name;
    $('#rolePosition').textContent = r.position;
    $('#topCount').textContent = topText();
    $('#pageTitle').textContent = pageTitleText();
    $('#pageSub').textContent = pageSubText();
    $('#thresholdChip').hidden = state.role === 'supplier';
    $('#supplierSwitch').hidden = state.role !== 'supplier';
    if (state.role === 'supplier') {
      $$('#supplierSwitch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.supplier === state.supplierId)));
    }
    $('#breadcrumb').innerHTML = state.role === 'supplier'
      ? '<span>供应商作业</span><span class="sep">/</span><strong>我的任务</strong>'
      : '<span>采购管理</span><span class="sep">/</span><strong>采购审批</strong>';
    $$('.role-item').forEach((el) => {
      const active = el.dataset.role === state.role;
      el.classList.toggle('active', active);
      el.setAttribute('aria-current', active ? 'true' : 'false');
    });
    $('#roleBtn').disabled = state.busy;
  }

  function openMenu() {
    const menu = $('#roleMenu');
    menu.hidden = false;
    $('#roleBtn').setAttribute('aria-expanded', 'true');
    const active = $('.role-item.active', menu) || $('.role-item', menu);
    if (active) setTimeout(() => active.focus(), 10);
  }
  function closeMenu(returnFocus) {
    const menu = $('#roleMenu');
    if (menu.hidden) return;
    menu.hidden = true;
    $('#roleBtn').setAttribute('aria-expanded', 'false');
    if (returnFocus) $('#roleBtn').focus();
  }
  function toggleMenu() {
    if (!$('#roleMenu').hidden) { closeMenu(true); return; }
    openMenu();
  }

  function setRole(role) {
    if (state.busy) { toast('操作正在处理中，请稍候。'); return; }
    if (role === state.role) { closeMenu(true); return; }
    state.role = role;
    state.selected = defaultOrder();
    closeMenu(false);
    renderAll();
  }
  function setSupplier(id) {
    if (state.busy) { toast('操作正在处理中，请稍候。'); return; }
    if (id === state.supplierId) return;
    state.supplierId = id;
    state.selected = defaultOrder();
    renderAll();
  }

  /* ------------------------------------------------------------------ */
  /* 队列                                                               */
  /* ------------------------------------------------------------------ */
  function renderQueue() {
    const visible = visibleOrders();
    if (state.role === 'supplier') {
      if (!visible.includes(state.selected)) state.selected = visible[0] || null;
    } else if (!visible.includes(state.selected)) {
      state.selected = defaultOrder();
    }
    $('#queueCount').innerHTML = `${visible.length}<span>单</span>`;
    $('#queueKicker').textContent = state.role === 'buyer' ? '我的采购单' : (state.role === 'supervisor' ? '待我审批' : (state.role === 'finance' ? '待我复核' : '我的任务'));

    if (state.role === 'buyer') {
      const counts = {};
      visible.forEach((id) => { const k = state.orders[id].statusKey; counts[k] = (counts[k] || 0) + 1; });
      const bits = [];
      if (counts.draft) bits.push(`草稿 ${counts.draft}`);
      if (counts.pending_supervisor) bits.push(`待主管审核 ${counts.pending_supervisor}`);
      if (counts.pending_finance) bits.push(`待财务复核 ${counts.pending_finance}`);
      if (counts.rejected) bits.push(`已驳回 ${counts.rejected}`);
      if (counts.dispatched) bits.push(`已下达 ${counts.dispatched}`);
      $('#queueNote').textContent = bits.join(' / ') || '暂无采购单';
    } else if (state.role === 'supervisor') {
      $('#queueNote').textContent = `其中待我审批 ${actionableCount()}`;
    } else if (state.role === 'finance') {
      $('#queueNote').textContent = `其中待我复核 ${actionableCount()}`;
    } else {
      $('#queueNote').textContent = '仅显示本方已下达任务';
    }

    const list = $('#queueList');
    if (!visible.length) {
      list.innerHTML = `<div class="queue-empty">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke-linecap="round"/></svg>
        <span>${state.role === 'supplier' ? '<b>暂无已下达任务</b> / 获批前供方不可见' : '<b>暂无采购单</b>'}</span>
      </div>`;
      return;
    }

    list.innerHTML = visible.map((id) => {
      const o = state.orders[id];
      const s = statusOf(o);
      const supplier = state.role === 'supplier';
      const g = supplier ? supplierGroup(o) : null;
      const total = supplier ? supplierSubtotal(g) : orderTotal(o);
      const lines = supplier ? g.lines.length : totalLines(o);
      const d = diffOf(o);
      const over = !supplier && d > 0;
      const exact = !supplier && d === 0;
      const side = supplier
        ? `拆发 ${o.dispatchedAt ? o.dispatchedAt.slice(11) : ''}`
        : (o.statusKey === 'draft' ? `创建 ${o.createdAt.slice(11)}` : (o.statusKey === 'rejected' ? `驳回 ${o.rejectedAt ? o.rejectedAt.slice(11) : ''}` : `提交 ${o.submittedAt ? o.submittedAt.slice(11) : ''}`));
      return `<button class="qcard" type="button" data-order="${id}" aria-current="${id === state.selected}">
        <span class="qcard-top">
          <span class="qid">${o.id}</span>
          <span class="qtag">${supplier ? '本方任务' : o.source}</span>
          <span class="qstatus ${s.q}"><span class="dot"></span>${s.label}</span>
        </span>
        <span class="qcard-main">
          <span>
            <span class="qamount num">¥${fmt(total)}<small>${supplier ? '本方含税' : '含税'}</small></span>
            <span class="qmeta">${supplier ? `${lines} 行 / 本方` : `${o.suppliers.length} 家 / ${lines} 行`}</span>
          </span>
          <span class="qside">${side}${over ? `<b>超线 ¥${fmt(d)}</b>` : (exact ? '<b class="ok">恰好 50,000</b>' : '')}</span>
        </span>
      </button>`;
    }).join('');

    $$('#queueList [data-order]').forEach((btn) => {
      btn.addEventListener('click', () => { state.selected = btn.dataset.order; renderAll(); });
    });
  }

  /* ------------------------------------------------------------------ */
  /* 单据详情                                                           */
  /* ------------------------------------------------------------------ */
  function supplierRows(s) {
    const rows = s.lines.map((l) => `<tr class="line-row">
      <td><span class="product">${esc(l.product)}<span class="spec">${esc(l.spec)} / ${esc(l.source)}</span></span></td>
      <td class="num">${fmtQty(l)} <span style="color:var(--faint);font-size:11px">${l.unit}</span></td>
      <td class="num price">¥${Number(l.price).toFixed(4)}</td>
      <td class="num" style="color:var(--sub)">${l.rate}%</td>
      <td class="num amount-cell">¥${fmt(lineAmount(l))}</td>
      <td><span class="dest">${esc(l.warehouse)}<small>要求 ${s.requiredAt.slice(5, 10)} ${s.requiredAt.slice(11)}</small></span></td>
    </tr>`).join('');
    return `<tr class="group-row"><td colspan="6"><div class="group-inner">
      <span class="supplier-key">${SUPPLIERS[s.id].key}</span>
      <span class="supplier-name">${esc(SUPPLIERS[s.id].name)}</span>
      ${s.qualified ? '<span class="qual">资质有效</span>' : '<span class="qual" style="color:var(--red);border-color:#ECCBC6;background:var(--red-soft)">资质待核</span>'}
      <span class="group-sub">要求到货 ${s.requiredAt.slice(5, 10)} ${s.requiredAt.slice(11)}<b class="num">¥${fmt(supplierSubtotal(s))}</b></span>
    </div></td></tr>${rows}<tr class="subtotal-row"><td colspan="5">${SUPPLIERS[s.id].key}供方小计</td><td><b class="num">¥${fmt(supplierSubtotal(s))}</b></td></tr>`;
  }

  function stepEl(title, meta, cls) {
    const icon = cls.includes('done')
      ? '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 4 4L19 6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : (cls.includes('wait') || cls.includes('skip') ? '<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="10" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke-linecap="round"/></svg>' : '');
    return `<div class="step ${cls}">
      <span class="step-dot" aria-hidden="true">${icon}</span>
      <span class="step-title">${title}</span>
      <div class="step-meta">${meta}</div>
    </div>`;
  }

  function chainHTML(o) {
    const rejectedStep = o.statusKey === 'rejected' ? o.rejectedStep : null;
    const s1 = o.statusKey === 'draft' ? 'current' : 'done';
    let s2 = 'wait';
    if (o.statusKey === 'pending_supervisor') s2 = 'current';
    else if (rejectedStep === 'supervisor') s2 = 'rejected';
    else if (['pending_finance', 'dispatched'].includes(o.statusKey)) s2 = 'done';
    let s3 = 'wait';
    if (!financeRequired(o)) s3 = 'wait step-skip';
    else if (o.statusKey === 'pending_finance') s3 = 'current';
    else if (o.statusKey === 'dispatched') s3 = 'done';
    else if (rejectedStep === 'finance') s3 = 'rejected';
    const s4 = o.statusKey === 'dispatched' ? 'done' : 'wait';

    const m1 = o.statusKey === 'draft' ? '待提交 / 陈昱' : `${o.submittedBy} / ${o.submittedAt ? o.submittedAt.slice(11) : ''}`;
    let m2 = '提交后进入主管审核';
    if (o.statusKey === 'pending_supervisor') m2 = '待周敏处理 / 进行中';
    else if (rejectedStep === 'supervisor') m2 = '周敏 / 已驳回';
    else if (['pending_finance', 'dispatched'].includes(o.statusKey)) m2 = `周敏 / 已通过${o.supervisorAt ? ' ' + o.supervisorAt.slice(11) : ''}`;
    let m3 = '超过审批线 / 另一名财务';
    if (!financeRequired(o)) m3 = orderTotal(o) === 50000 ? '恰好 50,000 / 免复核' : '未超线 / 免复核';
    else if (o.statusKey === 'pending_finance') m3 = '待李倩 / 另一名财务';
    else if (o.statusKey === 'dispatched') m3 = `李倩 / 已通过${o.financeAt ? ' ' + o.financeAt.slice(11) : ''}`;
    else if (rejectedStep === 'finance') m3 = '李倩 / 已驳回';
    const m4 = o.statusKey === 'dispatched' ? '2 家供方 / 已拆发' : '获批后按供方拆发';

    return `<div class="chain" aria-label="审批流转">
      ${stepEl('采购提交', m1, s1)}
      ${stepEl('主管审核', m2, s2)}
      ${stepEl('财务复核', m3, s3)}
      ${stepEl('下达拆发', m4, s4)}
    </div>`;
  }

  function thresholdHTML(o) {
    const total = orderTotal(o);
    const d = diffOf(o);
    const over = d > 0;
    const exact = d === 0;
    let right;
    if (over) right = `<span>越线金额</span><b>+ ¥${fmt(d)}</b><small>需另一名财务复核</small>`;
    else if (exact) right = `<span>审批线结果</span><b class="ok">¥0.00</b><small>恰好等于 / 仅主管</small>`;
    else right = `<span>低于审批线</span><b class="ok">− ¥${fmt(Math.abs(d))}</b><small>未超线 / 仅主管</small>`;
    return `<div class="threshold-band" aria-label="审批线核对">
      <div class="th-band-title">审批线核对<span>按整单含税合计判断</span></div>
      <div class="th-scale">
        <div class="th-axis"></div>
        <div class="th-tick" style="left:0"><label>¥49,000</label></div>
        <div class="th-tick" style="left:100%"><label>¥51,000</label></div>
        <div class="th-limit"></div>
        <div class="th-limit-label">审批线 ¥50,000.00</div>
        <div class="th-dot"></div>
        <div class="th-dot-label">本单 ¥${fmt(total)}</div>
      </div>
      <div class="th-over">${right}</div>
    </div>`;
  }

  function internalSheetHTML(o) {
    const total = orderTotal(o);
    const d = diffOf(o);
    const over = d > 0;
    const exact = d === 0;
    const s = statusOf(o);
    const lines = totalLines(o);
    const finance = financeRequired(o);
    const headRight = (() => {
      if (o.statusKey === 'draft') return `<b>制单人 ${o.submittedBy}</b>创建于 ${o.createdAt}<br>当前停留在草稿`;
      if (o.statusKey === 'pending_supervisor') return `<b>提交人 ${o.submittedBy}</b>提交于 ${o.submittedAt}<br>当前停留在主管审核`;
      if (o.statusKey === 'pending_finance') return `<b>提交人 ${o.submittedBy}</b>提交于 ${o.submittedAt}<br>主管通过 ${o.supervisorAt || ''}`;
      if (o.statusKey === 'dispatched') return `<b>提交人 ${o.submittedBy}</b>下达于 ${o.dispatchedAt || ''}<br>已按 ${o.suppliers.length} 家供方拆发`;
      return `<b>提交人 ${o.submittedBy}</b>驳回于 ${o.rejectedAt || ''}<br>待采购员修改后重提`;
    })();
    const levelText = finance
      ? `主管 + 财务复核（超出 ¥${fmt(d)}）`
      : (exact ? '仅主管审核（恰好等于审批线）' : '仅主管审核（未超线）');
    const visText = o.statusKey === 'dispatched' ? '已拆发 / 本方可见' : '未生效 / 供方不可见';

    return `
      <div class="sheet-head">
        <div class="sheet-title">
          <div class="doc-kicker">采购单</div>
          <div class="doc-title">
            <h2>${o.id}</h2>
            <span class="source-tag">${o.source}</span>
            ${statusChip(o)}
            <button class="version-btn ${o.statusKey === 'rejected' ? 'rejected' : ''}" id="historyBtn" type="button" aria-haspopup="dialog" title="查看审批记录">
              v${o.version} / 审批记录 ${o.history.length}${o.statusKey === 'rejected' ? '<span class="dot"></span>' : ''}
            </button>
          </div>
          <div class="doc-sub">${o.sourceDetail}</div>
        </div>
        <div class="sheet-head-right">${headRight}</div>
      </div>
      <div class="meta">
        <div class="meta-item"><div class="meta-label">采购来源</div><div class="meta-value">${o.auto ? '销售缺口 / 自动提交' : '手动补库 / 无销售单'}</div></div>
        <div class="meta-item"><div class="meta-label">到货仓</div><div class="meta-value">${o.warehouse}</div></div>
        <div class="meta-item"><div class="meta-label">要求到货</div><div class="meta-value">${o.requiredAt}</div></div>
        <div class="meta-item"><div class="meta-label">整单含税</div><div class="meta-value"><span class="em num">¥${fmt(total)}</span> ${over ? '<span class="red">超线</span>' : (exact ? '<span style="color:var(--green)">恰好 50,000</span>' : '<span style="color:var(--green)">未超线</span>')}</div></div>
        <div class="meta-item"><div class="meta-label">供方 / 行数</div><div class="meta-value">${o.suppliers.length} 家 / ${lines} 行</div></div>
        <div class="meta-item"><div class="meta-label">审批层级</div><div class="meta-value">${levelText}</div></div>
        <div class="meta-item"><div class="meta-label">供方可见性</div><div class="meta-value">${visText}</div></div>
        <div class="meta-item"><div class="meta-label">备注</div><div class="meta-value" title="${esc(o.reason)}">${esc(o.reason)}</div></div>
      </div>
      ${chainHTML(o)}
      ${thresholdHTML(o)}
      <div class="lines-wrap">
        <div class="table-note"><div class="left"><span>含税价；单价保留 4 位小数，行金额四舍五入到分</span></div><span>${o.suppliers.length} 家供方 / ${lines} 行</span></div>
        <table class="lines">
          <colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"><col class="c6"></colgroup>
          <thead><tr><th>商品 / 规格</th><th>数量</th><th>含税单价</th><th>税率</th><th>含税金额</th><th>到货仓 / 要求</th></tr></thead>
          <tbody>${o.suppliers.map(supplierRows).join('')}</tbody>
        </table>
        <div class="total-row">
          <div class="total-left"><b>${o.suppliers.length} 家供方 / ${lines} 行</b><br>整单含税合计；税率按农产品 9% 快照</div>
          <div class="total-right"><div class="total-label">整单含税合计</div><div class="total-value num">¥${fmt(total)}<small>CNY</small></div></div>
        </div>
      </div>`;
  }

  function supplierSheetHTML(o) {
    const g = supplierGroup(o);
    if (!g) return emptySheetHTML();
    const total = supplierSubtotal(g);
    return `
      <div class="sheet-head">
        <div class="sheet-title">
          <div class="doc-kicker">采购任务</div>
          <div class="doc-title"><h2>${o.id}</h2><span class="source-tag">本方明细</span>${chipFor('已下达', 'done')}</div>
          <div class="doc-sub">由徐州供应链下达 / 请按明细备货</div>
        </div>
        <div class="sheet-head-right"><b>下达于 ${o.dispatchedAt || ''}</b>任务状态：已下达<br>仅限 ${currentSupplier().short} 查看</div>
      </div>
      <div class="meta" style="grid-template-columns:1.1fr 1fr 1.3fr">
        <div class="meta-item"><div class="meta-label">到货仓</div><div class="meta-value">${o.warehouse}</div></div>
        <div class="meta-item"><div class="meta-label">要求到货</div><div class="meta-value">${o.requiredAt}</div></div>
        <div class="meta-item"><div class="meta-label">本方供方</div><div class="meta-value">${currentSupplier().name}</div></div>
        <div class="meta-item"><div class="meta-label">本方含税小计</div><div class="meta-value"><span class="em num">¥${fmt(total)}</span></div></div>
        <div class="meta-item"><div class="meta-label">任务状态</div><div class="meta-value">已下达 / 待备货</div></div>
        <div class="meta-item"><div class="meta-label">拆发时间</div><div class="meta-value">${o.dispatchedAt || ''}</div></div>
      </div>
      <div class="supplier-banner">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke-linecap="round"/></svg>
        <div><b>仅显示本方明细</b><br>其他供方、销售价与内部审批信息不可见；数量或交期有疑问请联系采购员。</div>
      </div>
      <div class="lines-wrap">
        <div class="table-note"><div class="left"><span>含税采购价；单价保留 4 位小数</span></div><span>${g.lines.length} 行 / 本方</span></div>
        <table class="lines">
          <colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"><col class="c6"></colgroup>
          <thead><tr><th>商品 / 规格</th><th>数量</th><th>含税单价</th><th>税率</th><th>含税金额</th><th>到货仓 / 要求</th></tr></thead>
          <tbody>${supplierRows(g)}</tbody>
        </table>
        <div class="total-row supplier-total">
          <div class="total-left"><b>${g.lines.length} 行 / ${currentSupplier().short}</b><br>本方含税小计；不含销售价与客户信息</div>
          <div class="total-right"><div class="total-label">本方含税小计</div><div class="total-value num">¥${fmt(total)}<small>CNY</small></div></div>
        </div>
        <div class="supplier-guide">
          <div class="sg"><span>到货要求</span><b>${o.requiredAt} 前送达 ${o.warehouse}</b></div>
          <div class="sg"><span>随货凭证</span><b>按采购要求提交批次与检测凭证</b></div>
          <div class="sg"><span>变更口径</span><b>数量或交期变更需采购确认</b></div>
        </div>
      </div>`;
  }

  function emptySheetHTML() {
    return `<div class="empty-state">
      <div class="empty-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke-linecap="round"/></svg></div>
      <h2>暂无已下达任务</h2>
      <p>获批前供方不可见任务。采购审批完成并下达后，本方任务会出现在这里。</p>
      <div class="empty-meta">当前身份：${currentSupplier().short} / ${currentSupplier().contact}<br>可见范围：仅本方已下达采购明细</div>
    </div>`;
  }

  function renderSheet() {
    const o = selectedOrder();
    const sheet = $('#sheet');
    if (!o) { sheet.innerHTML = emptySheetHTML(); return; }
    sheet.innerHTML = state.role === 'supplier' ? supplierSheetHTML(o) : internalSheetHTML(o);
    const hb = $('#historyBtn');
    if (hb) hb.addEventListener('click', () => openHistory(o.id));
  }

  /* ------------------------------------------------------------------ */
  /* 右侧操作栏                                                         */
  /* ------------------------------------------------------------------ */
  function supplierRail() {
    const o = selectedOrder();
    if (!o) {
      $('#rail').innerHTML = `<div class="rail-card">
        <div class="rail-head"><span class="rail-title">当前可见范围</span>${chipFor('暂无任务', 'draft')}</div>
        <div class="rail-note" style="margin-top:0;padding-top:0;border-top:0">获批前供方不可见任务。采购审批完成并下达后，本方任务才会出现。</div>
        <div class="rail-rule"></div>
        ${kvRows([['当前供方', `${currentSupplier().short} / ${currentSupplier().contact}`], ['可见范围', '仅本方已下达任务'], ['其他供方', '不可见']])}
      </div>`;
      return;
    }
    const g = supplierGroup(o);
    const own = supplierSubtotal(g);
    $('#rail').innerHTML = `<div class="rail-card">
      <div class="rail-head"><span class="rail-title">任务说明</span>${chipFor('已下达', 'done')}</div>
      <div class="rail-amount num">¥${fmt(own)}<small>本方含税</small></div>
      <div class="rail-over ok"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 4 4L19 6" stroke-linecap="round" stroke-linejoin="round"/></svg>已获批 / 仅显示本方任务</div>
      <div class="rail-rule"></div>
      ${kvRows([
        ['到货仓', o.warehouse],
        ['要求到货', o.requiredAt],
        ['拆发时间', o.dispatchedAt || ''],
        ['任务状态', '已下达 / 待备货', 'ok']
      ])}
      <div class="rail-note"><strong>数据范围</strong><br>仅本方明细可见；其他供方、销售价与内部审批信息不可见。数量或交期变更需采购确认。</div>
      <div class="rail-foot">任务已下达，无需在此确认；请按明细备货。</div>
    </div>`;
  }

  function railShell(o, { title, amount = true, over = true, stateLine = null, kvs = [], checks = false, flows = [], actions = '', note = '', reason = null, foot = '' }) {
    const total = orderTotal(o);
    const d = diffOf(o);
    const ol = overLine(o);
    const status = statusOf(o);
    return `<div class="rail-card">
      <div class="rail-head"><span class="rail-title">${title}</span>${statusChip(o)}</div>
      ${amount ? `<div class="rail-amount num">¥${fmt(total)}<small>含税</small></div>` : ''}
      ${stateLine ? `<div class="rail-over ${stateLine.cls}">${stateLine.cls === 'ok' ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 4 4L19 6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 2.8 20h18.4L12 3Z" stroke-linejoin="round"/><path d="M12 9v5" stroke-linecap="round"/><circle cx="12" cy="17" r=".8" fill="currentColor"/></svg>'}${stateLine.text}</div>` : (over ? `<div class="rail-over ${ol.cls}">${ol.cls === 'ok' ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 4 4L19 6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 2.8 20h18.4L12 3Z" stroke-linejoin="round"/><path d="M12 9v5" stroke-linecap="round"/><circle cx="12" cy="17" r=".8" fill="currentColor"/></svg>'}${ol.text}</div>` : '')}
      ${reason ? `<div class="rail-rejected"><b>驳回原因已记录</b>${esc(reason)}</div>` : ''}
      ${kvs.length ? `<div class="rail-rule"></div>${kvRows(kvs)}` : ''}
      ${checks ? checksHTML() : ''}
      ${flows.length ? flowHTML(flows) : ''}
      ${actions ? `<div class="actions">${actions}</div>` : ''}
      ${note ? `<div class="rail-note">${note}</div>` : ''}
      ${foot ? `<div class="rail-foot">${foot}</div>` : ''}
    </div>`;
  }

  function buyerRail(o) {
    const total = orderTotal(o);
    const d = diffOf(o);
    const finance = financeRequired(o);
    const status = o.statusKey;
    if (status === 'draft') {
      return railShell(o, {
        title: '提交审批',
        kvs: [['审批线', '¥50,000.00'], ['本单差额', `${d >= 0 ? '+' : '−'} ¥${fmt(Math.abs(d))}`, d > 0 ? 'warn' : 'ok'], ['待审占用', '未占用'], ['供方可见性', '不可见']],
        checks: true,
        flows: [
          { icon: flowRight, text: `提交后进入主管审核；${finance ? '通过后转财务复核' : '未超线，主管通过后直接下达'}。` },
          { icon: flowRight, text: '供方在最终获批前不可见任务；重复提交不会重复占用额度。' }
        ],
        actions: `<button class="btn btn-primary" type="button" id="submitBtn" ${state.busy ? 'disabled' : ''}>${state.busy ? '处理中…' : '提交主管审核'}</button>`,
        note: '<strong>审批口径</strong><br>整单含税合计恰好 ¥50,000.00 仅需主管审核；超过则加签另一名财务。',
        foot: '申请人不得自审；提交后审批记录只增不删。'
      });
    }
    if (status === 'pending_supervisor') {
      return railShell(o, {
        title: '流转状态',
        kvs: [['提交时间', o.submittedAt], ['当前处理人', '周敏 / 采购主管'], ['待审占用', quotaText(o), 'warn'], ['供方可见性', '不可见']],
        actions: `<button class="btn btn-quiet" type="button" disabled>等待主管审核</button>`,
        note: '审批通过前供方不可见；主管通过后按审批层级转财务或直接下达。',
        foot: '申请人不得自审；财务复核须另一名财务人员。'
      });
    }
    if (status === 'pending_finance') {
      return railShell(o, {
        title: '流转状态',
        kvs: [['主管审核', `周敏 / ${o.supervisorAt || ''}`], ['复核人', '李倩 / 财务'], ['待审占用', quotaText(o), 'warn'], ['供方可见性', '不可见']],
        actions: `<button class="btn btn-quiet" type="button" disabled>等待财务复核</button>`,
        note: '主管已通过；财务复核通过后才会按供方拆发。',
        foot: '另一名财务人员复核；供方当前不可见。'
      });
    }
    if (status === 'dispatched') {
      return railShell(o, {
        title: '审批结果', over: false, stateLine: { cls: 'ok', text: '已下达 / 供方可见' },
        kvs: [['下达时间', o.dispatchedAt], ['拆发范围', `${o.suppliers.length} 家供方`], ['待审占用', quotaText(o), 'ok'], ['供方可见性', '已拆发 / 本方可见']],
        note: `已下达并拆发：${splitNote(o)}。供方现在可以查看本方任务。`,
        foot: '合格入库、对账进度取原记录；变更需按规格另行审批。'
      });
    }
    return railShell(o, {
      title: '审批结果', over: false, stateLine: { cls: 'warn', text: '已驳回 / 待采购员重提' },
      kvs: [['驳回人', `${o.rejectedBy || ''} / ${o.rejectedStep === 'finance' ? '财务' : '采购主管'}`], ['驳回时间', o.rejectedAt || ''], ['待审占用', quotaText(o), 'ok'], ['供方可见性', '不可见']],
      reason: o.rejectReason,
      actions: `<button class="btn btn-primary" type="button" id="resubmitBtn" ${state.busy ? 'disabled' : ''}>${state.busy ? '处理中…' : '修改并重提'}</button>`,
      note: '重提将生成新版本，原驳回原因和旧版本保留；系统按新合计重新判断审批层级。',
      foot: '驳回或关闭释放未生效部分；供方任务不生成。'
    });
  }

  function supervisorRail(o) {
    const total = orderTotal(o);
    const finance = financeRequired(o);
    if (o.statusKey === 'pending_supervisor') {
      return railShell(o, {
        title: '审批决定',
        kvs: [['审批线', '¥50,000.00'], ['本单差额', `${diffOf(o) >= 0 ? '+' : '−'} ¥${fmt(Math.abs(diffOf(o)))}`, diffOf(o) > 0 ? 'warn' : 'ok'], ['申请人', '陈昱 / 采购员'], ['提交时间', o.submittedAt || '']],
        checks: true,
        flows: [
          { icon: flowRight, text: finance ? `通过：转 <b>财务李倩</b> 复核；供方仍不可见，财务通过后拆发。` : '通过：未超过审批线，直接下达并按供方拆发。' },
          { icon: flowX, text: '驳回：须填原因，保留原版记录，释放待审额度。' }
        ],
        actions: `<button class="btn btn-primary" type="button" id="approveBtn" ${state.busy ? 'disabled' : ''}>${state.busy ? '处理中…' : (finance ? '通过并转财务复核' : '通过并下达')}</button><button class="btn btn-outline" type="button" id="rejectBtn" ${state.busy ? 'disabled' : ''}>驳回</button>`,
        note: finance ? '财务复核须由另一名财务人员办理；供方获批前不可见。' : '本单恰好等于/未超过审批线，主管通过即终审。',
        foot: '申请人不得自审；重复通过返回原结果，不重复下达。'
      });
    }
    if (o.statusKey === 'pending_finance') {
      return railShell(o, {
        title: '已转财务复核',
        kvs: [['主管审核', `周敏 / ${o.supervisorAt || ''}`], ['复核人', '李倩 / 财务'], ['待审占用', quotaText(o), 'warn'], ['供方可见性', '不可见']],
        actions: `<button class="btn btn-quiet" type="button" disabled>等待财务复核</button>`,
        note: '主管已通过；财务复核通过后按供方拆发。',
        foot: '供方当前不可见。'
      });
    }
    if (o.statusKey === 'dispatched') {
      return railShell(o, {
        title: '审批结果', over: false, stateLine: { cls: 'ok', text: '已下达 / 供方可见' },
        kvs: [['下达时间', o.dispatchedAt], ['拆发范围', `${o.suppliers.length} 家供方`], ['供方可见性', '已拆发 / 本方可见']],
        note: finance ? '本单超过审批线，已由财务复核通过后下达。' : '本单恰好等于/未超过审批线，主管通过后直接下达。',
        foot: '重复通过返回原结果，不重复下达。'
      });
    }
    if (o.statusKey === 'rejected') {
      return railShell(o, {
        title: '审批结果', over: false, stateLine: { cls: 'warn', text: '已驳回 / 待采购员重提' },
        kvs: [['驳回人', `${o.rejectedBy || ''} / ${o.rejectedStep === 'finance' ? '财务' : '采购主管'}`], ['驳回时间', o.rejectedAt || ''], ['待审占用', quotaText(o), 'ok'], ['供方可见性', '不可见']],
        reason: o.rejectReason,
        note: '已驳回；采购员修改后可新版本重提，原审批记录保留。',
        foot: '供方任务未生成。'
      });
    }
    return railShell(o, {
      title: '未提交',
      kvs: [['当前状态', '草稿'], ['提交人', '陈昱 / 采购员'], ['供方可见性', '不可见']],
      note: '采购员尚未提交，主管暂不处理。',
      foot: '提交后进入待主管审核。'
    });
  }

  function financeRail(o) {
    const finance = financeRequired(o);
    if (o.statusKey === 'pending_finance') {
      return railShell(o, {
        title: '财务复核',
        kvs: [['申请人', '陈昱 / 采购员'], ['主管审核', `周敏 / ${o.supervisorAt || ''}`], ['复核人', '李倩 / 财务（非申请人）'], ['待审占用', quotaText(o), 'warn']],
        checks: true,
        flows: [
          { icon: flowRight, text: '通过：立即下达，按供方、到货仓与交期拆发；供方开始可见本方任务。' },
          { icon: flowX, text: '驳回：须填原因，释放待审额度，退回采购员修改后重提。' }
        ],
        actions: `<button class="btn btn-primary" type="button" id="approveBtn" ${state.busy ? 'disabled' : ''}>${state.busy ? '处理中…' : '复核通过并下达'}</button><button class="btn btn-outline" type="button" id="rejectBtn" ${state.busy ? 'disabled' : ''}>驳回</button>`,
        note: '复核人须为另一名财务人员；不得与申请人或主管审核人相同。',
        foot: '通过后供方可见；重复通过返回原结果。'
      });
    }
    if (o.statusKey === 'dispatched') {
      return railShell(o, {
        title: '审批结果', over: false, stateLine: { cls: 'ok', text: '已下达 / 供方可见' },
        kvs: [['主管审核', `周敏 / ${o.supervisorAt || ''}`], ['财务复核', finance ? `李倩 / ${o.financeAt || ''}` : '未超线 / 免复核'], ['下达时间', o.dispatchedAt], ['供方可见性', '已拆发 / 本方可见']],
        note: finance ? '本单超过审批线，财务复核已通过并下达。' : '本单未超过 ¥50,000.00，无需财务复核，主管通过后已直接下达。',
        foot: '供方当前可见本方任务。'
      });
    }
    if (o.statusKey === 'pending_supervisor') {
      return railShell(o, {
        title: '待主管审核',
        kvs: [['当前处理人', '周敏 / 采购主管'], ['财务动作', '暂不处理'], ['供方可见性', '不可见']],
        note: '主管审核通过且超过审批线时，才会进入财务复核。',
        foot: '财务只处理超过 ¥50,000.00 的单。'
      });
    }
    if (o.statusKey === 'rejected') {
      return railShell(o, {
        title: '已驳回', over: false, stateLine: { cls: 'warn', text: '已驳回 / 待采购员重提' },
        kvs: [['驳回人', `${o.rejectedBy || ''} / ${o.rejectedStep === 'finance' ? '财务' : '采购主管'}`], ['驳回时间', o.rejectedAt || ''], ['待审占用', quotaText(o), 'ok']],
        reason: o.rejectReason,
        note: '已驳回；采购员修改后可新版本重提。',
        foot: '原审批记录保留。'
      });
    }
    return railShell(o, {
      title: '未提交',
      kvs: [['当前状态', '草稿'], ['申请人', '陈昱 / 采购员'], ['财务动作', '暂不处理']],
      note: '采购员尚未提交，财务暂不处理。',
      foot: '主管通过且超过审批线后才进入财务复核。'
    });
  }

  function renderRail() {
    if (state.role === 'supplier') { supplierRail(); wireRail(); return; }
    const o = selectedOrder();
    if (!o) { $('#rail').innerHTML = ''; return; }
    if (state.role === 'buyer') $('#rail').innerHTML = buyerRail(o);
    else if (state.role === 'supervisor') $('#rail').innerHTML = supervisorRail(o);
    else $('#rail').innerHTML = financeRail(o);
    wireRail();
  }

  function wireRail() {
    const submit = $('#submitBtn'); if (submit) submit.addEventListener('click', () => openSubmit(selectedOrder()));
    const approve = $('#approveBtn'); if (approve) approve.addEventListener('click', () => openApprove(selectedOrder()));
    const reject = $('#rejectBtn'); if (reject) reject.addEventListener('click', () => openReject(selectedOrder()));
    const resubmit = $('#resubmitBtn'); if (resubmit) resubmit.addEventListener('click', () => openResubmit(selectedOrder()));
  }

  /* ------------------------------------------------------------------ */
  /* 弹窗：提交、通过、驳回、重提、重置、审批记录                       */
  /* ------------------------------------------------------------------ */
  const modal = $('#modal');
  const modalTitle = $('#modalTitle');
  const modalSub = $('#modalSub');
  const modalBody = $('#modalBody');
  const modalConfirm = $('#modalConfirm');
  let modalMode = null;
  let modalOrderId = null;

  function openModal({ title, sub, body, confirmText, mode, orderId, wide = false }) {
    modalMode = mode;
    modalOrderId = orderId || state.selected;
    modalTitle.textContent = title;
    modalSub.textContent = sub;
    modalBody.innerHTML = body;
    modalConfirm.textContent = confirmText;
    modalConfirm.disabled = false;
    modal.classList.toggle('wide', wide);
    modal.showModal();
  }

  function closeModal() { if (modal.open) modal.close(); }

  function openSubmit(o) {
    if (state.busy) { toast('操作正在处理中，请稍候。'); return; }
    if (!o) return;
    if (!['draft', 'rejected'].includes(o.statusKey)) { toast('该单已提交，返回原结果，未重复占用额度。'); return; }
    const total = orderTotal(o);
    const finance = financeRequired(o);
    const d = diffOf(o);
    openModal({
      title: o.statusKey === 'rejected' ? '按新版本重提？' : '提交采购单？',
      sub: '提交后将占用待审额度并进入主管审核；供方在最终获批前不可见。',
      mode: 'submit',
      orderId: o.id,
      confirmText: o.statusKey === 'rejected' ? '确认重提' : '确认提交',
      body: `<div class="modal-summary">
        <b>${o.id}</b> / 整单含税 <b class="num">¥${fmt(total)}</b><br>
        审批线 ¥50,000.00，${d > 0 ? `超出 <span class="red">¥${fmt(d)}</span>，主管通过后需财务复核` : '未超过审批线，主管通过后直接下达'}。<br>
        提交后待审占用 <b class="num">¥${fmt(total)}</b>；供方不可见。
      </div>
      <div class="field-hint" style="margin-top:9px">${o.statusKey === 'rejected' ? `本单原 v${o.version} 已驳回；重提将生成 v${o.version + 1}，原驳回原因保留。` : '申请人不得自审；审批记录只增不删。'}</div>`
    });
  }

  function openApprove(o) {
    if (state.busy) { toast('操作正在处理中，请稍候。'); return; }
    if (!o) return;
    const total = orderTotal(o);
    const finance = financeRequired(o);
    const d = diffOf(o);
    const isFinance = state.role === 'finance';
    const title = isFinance ? '确认复核通过？' : '确认通过主管审核？';
    const next = isFinance
      ? '通过后立即下达，按供方、到货仓与交期拆发；供方现在可见本方任务。'
      : (finance ? `通过后转财务李倩复核；供方仍不可见，财务通过后才拆发。` : '本单未超过审批线，通过后直接下达并按供方拆发；供方现在可见。');
    openModal({
      title,
      sub: '操作会记入审批记录；重复操作返回原结果。',
      mode: 'approve',
      orderId: o.id,
      confirmText: isFinance ? '确认复核通过并下达' : (finance ? '确认通过并转财务' : '确认通过并下达'),
      body: `<div class="modal-summary">
        <b>${o.id}</b> / 整单含税 <b class="num">¥${fmt(total)}</b><br>
        审批线 ¥50,000.00，${d > 0 ? `超出 <span class="red">¥${fmt(d)}</span>` : '未超过'}。<br>
        ${next}
      </div>
      <div class="field-hint" style="margin-top:9px">${isFinance ? '复核人李倩；申请人陈昱、主管周敏均非复核人。' : '申请人不得自审；财务复核须另一名财务人员。'}</div>`
    });
  }

  function openReject(o) {
    if (state.busy) { toast('操作正在处理中，请稍候。'); return; }
    if (!o) return;
    const isFinance = state.role === 'finance';
    openModal({
      title: '驳回采购单',
      sub: '驳回后保留原因与原版记录，释放本单未生效额度；供方不会收到任务。',
      mode: 'reject',
      orderId: o.id,
      confirmText: '确认驳回',
      body: `<label class="field-label" for="rejectReason">驳回原因（必填）</label>
        <div class="reasons" id="reasonChips">
          ${['价格高于近期采购价', '交期不满足到货要求', '供方资质或报价需复核', '数量与库存缺口不符'].map((r) => `<button class="reason-chip" type="button" data-reason="${r}" aria-pressed="false">${r}</button>`).join('')}
        </div>
        <textarea id="rejectReason" placeholder="补充说明，采购员将据此修改后重提"></textarea>
        <div class="field-hint">至少选择一项或填写说明。${isFinance ? '财务驳回后回到采购员修改重提。' : '主管驳回后可修改后新版本重提。'}</div>
        <div class="modal-summary" style="margin-top:10px">将释放待审额度 <b class="num">¥${fmt(orderTotal(o))}</b>；本单不生成供方任务。</div>`
    });
    const ta = $('#rejectReason');
    const chips = $$('#reasonChips .reason-chip');
    const sync = () => {
      const reason = [chips.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.reason).join('；'), ta.value.trim()].filter(Boolean).join('；');
      modalConfirm.disabled = !reason;
    };
    chips.forEach((chip) => chip.addEventListener('click', () => {
      chip.setAttribute('aria-pressed', chip.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      sync();
    }));
    ta.addEventListener('input', sync);
    sync();
    setTimeout(() => ta.focus(), 40);
  }

  function readRejectReason() {
    const chips = $$('#reasonChips .reason-chip');
    const ta = $('#rejectReason');
    return [chips.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.reason).join('；'), ta ? ta.value.trim() : ''].filter(Boolean).join('；');
  }

  /* 重提编辑 */
  function openResubmit(o) {
    if (state.busy) { toast('操作正在处理中，请稍候。'); return; }
    if (!o) return;
    if (o.statusKey !== 'rejected') { toast('该单当前不需要重提。'); return; }
    const rows = o.suppliers.map((s) => {
      const lines = s.lines.map((l) => `<tr class="edit-line">
        <td><span class="prod">${esc(l.product)}</span><span class="spec">${esc(l.spec)}</span></td>
        <td><input class="qty-input" id="qty-${s.id}-${l.no}" data-sup="${s.id}" data-no="${l.no}" type="number" inputmode="decimal" step="${l.unit === 'kg' ? '0.001' : '1'}" min="0" value="${fmtQty(l)}" aria-label="${esc(l.product)}数量"><span style="font-size:11px;color:var(--faint);margin-left:4px">${l.unit}</span></td>
        <td class="num">¥${Number(l.price).toFixed(4)}</td>
        <td class="num"><span id="editAmt-${s.id}-${l.no}">¥${fmt(lineAmount(l))}</span></td>
      </tr>`).join('');
      return `<tr class="edit-group"><td colspan="4"><span class="k">${SUPPLIERS[s.id].key}</span>${esc(SUPPLIERS[s.id].name)}<span style="float:right;font-weight:400;color:var(--faint)">小计 <b class="num" id="editSub-${s.id}">¥${fmt(supplierSubtotal(s))}</b></span></td></tr>${lines}`;
    }).join('');
    openModal({
      title: '修改并重提',
      sub: `原 v${o.version} 已驳回：${o.rejectReason || ''}`,
      mode: 'edit',
      orderId: o.id,
      wide: true,
      confirmText: '按新版本重提',
      body: `<div class="edit-table-wrap">
        <table class="edit-table">
          <thead><tr><th>商品 / 规格</th><th>数量</th><th>含税单价</th><th>金额</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="edit-error" id="editError"></div>
      <div class="edit-summary" id="editSummary">
        <div class="row"><span>新整单含税</span><b id="editTotal">¥${fmt(orderTotal(o))}</b></div>
        <div class="row"><span>与审批线</span><b id="editThreshold">${diffOf(o) > 0 ? `超出 ¥${fmt(diffOf(o))}` : '未超过'}</b></div>
        <div class="row"><span>重提后审批层级</span><b id="editLevel">${financeRequired(o) ? '主管 + 财务复核' : '仅主管审核'}</b></div>
      </div>
      <div class="edit-note">修改数量后按新合计重新判断审批层级；可不改数量直接重提。重提生成 v${o.version + 1}，原 v${o.version} 与驳回原因保留。</div>`
    });
    const inputs = $$('.qty-input');
    inputs.forEach((inp) => inp.addEventListener('input', updateEditSummary));
    updateEditSummary();
    setTimeout(() => { if (inputs[0]) inputs[0].focus(); }, 40);
  }

  function readEditValues(o) {
    const values = {};
    let ok = true;
    o.suppliers.forEach((s) => s.lines.forEach((l) => {
      const input = $(`#qty-${s.id}-${l.no}`);
      if (!input) { ok = false; return; }
      const raw = input.value.trim();
      const num = Number(raw);
      let valid = /^\d+(\.\d{1,3})?$/.test(raw) && num > 0;
      if (l.unit !== 'kg') valid = /^\d+$/.test(raw) && num > 0;
      input.classList.toggle('invalid', !valid);
      if (!valid) ok = false;
      values[`${s.id}-${l.no}`] = num;
    }));
    return { ok, values };
  }

  function updateEditSummary() {
    const o = state.orders[modalOrderId];
    if (!o) return;
    let total = 0, ok = true;
    o.suppliers.forEach((s) => {
      let sub = 0;
      s.lines.forEach((l) => {
        const input = $(`#qty-${s.id}-${l.no}`);
        if (!input) return;
        const raw = input.value.trim();
        const num = Number(raw);
        let valid = /^\d+(\.\d{1,3})?$/.test(raw) && num > 0;
        if (l.unit !== 'kg') valid = /^\d+$/.test(raw) && num > 0;
        input.classList.toggle('invalid', !valid);
        if (!valid) ok = false;
        const amount = valid ? round2(num * Number(l.price)) : 0;
        const amt = $(`#editAmt-${s.id}-${l.no}`); if (amt) amt.textContent = `¥${fmt(amount)}`;
        sub = round2(sub + amount);
      });
      const subEl = $(`#editSub-${s.id}`); if (subEl) subEl.textContent = `¥${fmt(sub)}`;
      total = round2(total + sub);
    });
    const d = round2(total - 50000);
    const totalEl = $('#editTotal'); if (totalEl) totalEl.textContent = `¥${fmt(total)}`;
    const th = $('#editThreshold');
    if (th) {
      th.textContent = d > 0 ? `超出 ¥${fmt(d)}` : (d === 0 ? '恰好等于审批线' : `低于审批线 ¥${fmt(Math.abs(d))}`);
      th.className = d > 0 ? 'warn' : 'ok';
    }
    const lv = $('#editLevel');
    if (lv) {
      lv.textContent = total > 50000 ? '主管 + 财务复核' : '仅主管审核';
      lv.className = total > 50000 ? 'warn' : 'ok';
    }
    const err = $('#editError');
    if (err) err.textContent = ok ? '' : '请检查数量：标品须为正整数，称重商品最多 3 位小数。';
    modalConfirm.disabled = !ok || total <= 0;
  }

  function resubmitOrder(o, values) {
    if (!o || o.statusKey !== 'rejected') { toast('该单当前不需要重提。'); return; }
    o.suppliers.forEach((s) => s.lines.forEach((l) => {
      const v = values[`${s.id}-${l.no}`];
      if (typeof v === 'number' && v > 0) l.qty = v;
    }));
    const total = orderTotal(o);
    const oldVersion = o.version;
    o.version += 1;
    advance(20);
    o.submittedAt = now();
    o.statusKey = 'pending_supervisor';
    o.reserved = total;
    o.rejectedStep = null;
    o.rejectReason = null;
    o.rejectedBy = null;
    o.rejectedAt = null;
    pushHistory(o, { type: 'submit', label: `重提主管审核（v${o.version}）`, note: `原 v${oldVersion} 驳回后重提；新整单 ¥${fmt(total)}；${total > 50000 ? '超过审批线，主管通过后需财务复核' : '未超过审批线，主管通过后可直接下达'}；原驳回原因保留`, amount: total });
    renderAll();
    toast(`v${o.version} 已重提；新合计 ¥${fmt(total)}，${total > 50000 ? '仍超过审批线，需财务复核' : '未超过审批线，主管通过后可直接下达'}。`);
  }

  /* 动作 */
  function perform(fn) {
    if (state.busy) { toast('操作正在处理中，请稍候。'); return; }
    state.busy = true;
    renderAll();
    setTimeout(() => {
      fn();
      state.busy = false;
      renderAll();
    }, 320);
  }

  function submitOrder(o) {
    if (!o || !['draft', 'rejected'].includes(o.statusKey)) { toast('该单已提交，返回原结果，未重复占用额度。'); return; }
    const total = orderTotal(o);
    const oldVersion = o.version;
    if (o.statusKey === 'rejected') o.version += 1;
    advance(12);
    o.submittedAt = now();
    o.statusKey = 'pending_supervisor';
    o.reserved = total;
    o.rejectedStep = null;
    o.rejectReason = null;
    o.rejectedBy = null;
    o.rejectedAt = null;
    pushHistory(o, { type: 'submit', label: o.version > 1 ? `重提主管审核（v${o.version}）` : '提交主管审核', note: `整单含税 ¥${fmt(total)}；${total > 50000 ? '超过审批线，主管通过后需财务复核' : '未超过审批线，主管通过后直接下达'}；待审额度已占用，供方不可见`, amount: total });
    renderAll();
    toast(`<b>${o.id} 已提交主管审核</b>，待审占用 ¥${fmt(total)}；供方仍不可见。`);
  }

  function dispatchOrder(o, by) {
    advance(4);
    o.statusKey = 'dispatched';
    o.dispatchedAt = now();
    o.reserved = 0;
    o.dispatchedBy = by;
    pushHistory(o, { type: 'dispatch', label: '下达拆发', note: `按供方拆发：${splitNote(o)}；供方现在可见本方任务`, amount: orderTotal(o) });
  }

  function approveOrder(o) {
    if (!o) return;
    if (state.role === 'supervisor' && o.statusKey === 'pending_supervisor') {
      advance(14);
      o.supervisorAt = now();
      if (financeRequired(o)) {
        o.statusKey = 'pending_finance';
        pushHistory(o, { type: 'approve', label: '主管审核通过', note: `整单 ¥${fmt(orderTotal(o))} 超过审批线，转财务李倩复核；供方仍不可见`, amount: orderTotal(o) });
        renderAll();
        toast(`<b>${o.id} 已通过主管审核</b>，已转财务李倩复核；供方仍不可见。`);
      } else {
        pushHistory(o, { type: 'approve', label: '主管审核通过', note: `整单 ¥${fmt(orderTotal(o))} 恰好等于/未超过审批线，免财务复核，直接下达`, amount: orderTotal(o) });
        dispatchOrder(o, 'supervisor');
        renderAll();
        toast(`<b>${o.id} 已通过并下达</b>，已按 2 家供方拆发；供方现在可见本方任务。`);
      }
      return;
    }
    if (state.role === 'finance' && o.statusKey === 'pending_finance') {
      advance(14);
      o.financeAt = now();
      pushHistory(o, { type: 'approve', label: '财务复核通过', note: `另一名财务李倩复核通过；整单 ¥${fmt(orderTotal(o))}；准备下达`, amount: orderTotal(o) });
      dispatchOrder(o, 'finance');
      renderAll();
      toast(`<b>${o.id} 财务复核通过并已下达</b>，供方现在可见本方任务。`);
      return;
    }
    toast('该单已处理，返回原结果，未重复下达。');
  }

  function rejectOrder(o, reason) {
    if (!o) return;
    const step = state.role;
    if (!((step === 'supervisor' && o.statusKey === 'pending_supervisor') || (step === 'finance' && o.statusKey === 'pending_finance'))) {
      toast('该单已处理，返回原结果。'); return;
    }
    const total = orderTotal(o);
    advance(8);
    o.rejectedAt = now();
    o.rejectedBy = actor().name;
    o.rejectedStep = step;
    o.rejectReason = reason;
    o.statusKey = 'rejected';
    o.reserved = 0;
    pushHistory(o, { type: 'reject', label: step === 'finance' ? '财务复核驳回' : '主管审核驳回', note: `原因：${reason}；释放待审额度 ¥${fmt(total)}；供方任务不生成`, amount: total });
    renderAll();
    toast(`<b>${o.id} 已驳回</b>，原因与操作人已记录；待审额度 ¥${fmt(total)} 已释放。`);
  }

  function openReset() {
    if (state.busy) { toast('操作正在处理中，请稍候。'); return; }
    closeMenu(false);
    openModal({
      title: '重置演示？',
      sub: '将清空本次操作并回到初始状态。',
      mode: 'reset',
      confirmText: '确认重置',
      body: `<div class="modal-summary">初始状态：采购员陈昱 / CG-001 待主管审核 / CG-002 草稿 / 供应商暂无任务。<br>重置会清除本次提交、审批、驳回和重提记录。</div>`
    });
  }

  function resetDemo() {
    const seed = makeSeed();
    state.role = seed.role;
    state.supplierId = seed.supplierId;
    state.clock = seed.clock;
    state.selected = seed.selected;
    state.busy = false;
    state.orders = seed.orders;
    closeMenu(false);
    renderAll();
    toast('已重置到初始状态：采购员陈昱 / CG-002 草稿 / 供方暂无任务。');
  }

  /* 审批记录 */
  function openHistory(id) {
    const o = state.orders[id || state.selected];
    if (!o) return;
    const dialog = $('#historyDialog');
    $('#historyTitle').textContent = `审批记录 / ${o.id}`;
    $('#historySub').textContent = `当前 v${o.version} / ${o.history.length} 条 / 记录只增不删`;
    $('#historyList').innerHTML = o.history.map((h) => `<div class="hist-item ${h.type}">
      <span class="hist-dot" aria-hidden="true"></span>
      <div>
        <div class="hist-title">${esc(h.label)}<span class="v">v${h.version}</span></div>
        <div class="hist-meta">${esc(h.actor)} / ${esc(h.role)} / ${esc(h.time)}${h.amount != null ? ` / ¥${fmt(h.amount)}` : ''}</div>
        <div class="hist-note ${h.type === 'reject' ? 'reject' : ''}">${esc(h.note)}</div>
      </div>
    </div>`).join('');
    dialog.showModal();
  }

  /* ------------------------------------------------------------------ */
  /* 通用交互                                                           */
  /* ------------------------------------------------------------------ */
  let toastTimer = null;
  function toast(html) {
    const el = $('#toast');
    el.innerHTML = html;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3800);
  }

  function handleConfirm() {
    if (modalConfirm.disabled) return;
    const mode = modalMode;
    const id = modalOrderId;
    if (mode === 'submit') {
      modal.close(); modalMode = null;
      const o = state.orders[id]; if (o) perform(() => submitOrder(o));
    } else if (mode === 'approve') {
      modal.close(); modalMode = null;
      const o = state.orders[id]; if (o) perform(() => approveOrder(o));
    } else if (mode === 'reject') {
      const reason = readRejectReason();
      if (!reason) return;
      modal.close(); modalMode = null;
      const o = state.orders[id]; if (o) perform(() => rejectOrder(o, reason));
    } else if (mode === 'edit') {
      const o = state.orders[id]; if (!o) return;
      const res = readEditValues(o);
      if (!res.ok) {
        const err = $('#editError'); if (err) err.textContent = '请检查数量：标品须为正整数，称重商品最多 3 位小数。';
        return;
      }
      modal.close(); modalMode = null;
      resubmitOrder(o, res.values);
    } else if (mode === 'reset') {
      modal.close(); modalMode = null;
      resetDemo();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 初始化                                                             */
  /* ------------------------------------------------------------------ */
  function renderAll() {
    renderTop();
    renderQueue();
    renderSheet();
    renderRail();
  }

  $('#roleBtn').addEventListener('click', (e) => { e.stopPropagation(); toggleMenu(); });
  $$('.role-item').forEach((el) => el.addEventListener('click', () => setRole(el.dataset.role)));
  $('#resetBtn').addEventListener('click', () => openReset());
  $('#supplierSwitch').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-supplier]');
    if (b) setSupplier(b.dataset.supplier);
  });
  document.addEventListener('click', (e) => {
    if ($('#roleMenu').hidden) return;
    if (!e.target.closest('.role-switch')) closeMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#roleMenu').hidden) { closeMenu(true); }
  });
  modal.addEventListener('close', () => { modalMode = null; modal.classList.remove('wide'); });
  $('#modalCancel').addEventListener('click', closeModal);
  $('#modalConfirm').addEventListener('click', handleConfirm);
  $('#historyClose').addEventListener('click', () => $('#historyDialog').close());

  renderAll();
})();
