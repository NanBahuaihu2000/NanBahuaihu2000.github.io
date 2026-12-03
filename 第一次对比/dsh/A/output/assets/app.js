(function () {
  'use strict';

  const THRESHOLD = 50000;
  const STATUS = {
    draft: { label: '待提交', queue: 'draft', doc: 'draft' },
    pending_supervisor: { label: '待主管审核', queue: 'pending', doc: '' },
    pending_finance: { label: '待财务复核', queue: 'finance', doc: 'finance' },
    approved: { label: '已下达', queue: 'approved', doc: 'approved' },
    rejected: { label: '已驳回', queue: 'rejected', doc: 'rejected' }
  };

  const REJECT_REASONS = [
    '价格或交期不合理',
    '供方资质或供货条件异常',
    '补库依据不足',
    '需修改商品或数量明细'
  ];

  const USERS = {
    procurement: {
      kind: 'internal', name: '王珂', shortName: '王珂', title: '采购员', topRole: '采购员',
      org: '徐州供应链 · 采购部', avatar: '王', avatarClass: '',
      desc: '采购员 · 提交采购单与驳回重提'
    },
    supervisor: {
      kind: 'internal', name: '周敏', shortName: '周敏', title: '采购主管', topRole: '采购主管',
      org: '徐州供应链 · 采购部', avatar: '周', avatarClass: 'supervisor',
      desc: '采购主管 · 整单审核并决定是否转财务'
    },
    finance: {
      kind: 'internal', name: '陈立', shortName: '陈立', title: '财务复核', topRole: '财务复核',
      org: '徐州供应链 · 财务部', avatar: '陈', avatarClass: 'finance',
      desc: '财务复核 · 仅处理超过 ¥50,000.00 的采购单'
    },
    supplierA: {
      kind: 'supplier', supplierKey: '甲', name: '徐州禾丰农业发展有限公司', shortName: '徐州禾丰',
      title: '供应商', topRole: '供应商 · 甲供方', org: '甲供方账号 · 本方数据',
      avatar: '禾', avatarClass: 'supplier', desc: '甲供方 · 只读本方已下达任务'
    },
    supplierB: {
      kind: 'supplier', supplierKey: '乙', name: '江苏鲜达供应链有限公司', shortName: '江苏鲜达',
      title: '供应商', topRole: '供应商 · 乙供方', org: '乙供方账号 · 本方数据',
      avatar: '鲜', avatarClass: 'supplier', desc: '乙供方 · 只读本方已下达任务'
    }
  };

  const ROLE_KEYS = ['procurement', 'supervisor', 'finance', 'supplierA', 'supplierB'];

  let state;
  let clock;
  let processing = false;
  let modal = null;
  let toastTimer = null;
  let roleMenuOpen = false;
  let lastFocusedBeforeModal = null;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function money(value) {
    return '¥' + Number(value).toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function plainMoney(value) {
    return Number(value).toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function formatDateTime(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }

  function formatClock(date) {
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }

  function tick(minutes) {
    clock = new Date(clock.getTime() + minutes * 60000);
    renderTopDate();
    return formatDateTime(clock);
  }

  function renderTopDate() {
    const el = $('#topDate');
    if (el) el.textContent = `2026年12月3日 · ${formatClock(clock)}`;
  }

  function totalOf(order) {
    return order.suppliers.reduce((sum, supplier) => {
      return sum + supplier.items.reduce((lineSum, item) => lineSum + item.amount, 0);
    }, 0);
  }

  function supplierTotal(supplier) {
    return supplier.items.reduce((sum, item) => sum + item.amount, 0);
  }

  function lineCount(order) {
    return order.suppliers.reduce((count, supplier) => count + supplier.items.length, 0);
  }

  function currentUser() {
    return USERS[state.role];
  }

  function isSupplierRole(roleKey = state.role) {
    return USERS[roleKey].kind === 'supplier';
  }

  function currentOrder() {
    return state.orders.find(order => order.id === state.selectedId) || null;
  }

  function findOrder(orderId) {
    return state.orders.find(order => order.id === orderId) || null;
  }

  function makeOrders() {
    return clone([
      {
        id: 'CG-002',
        source: 'manual',
        sourceLabel: '手动补库',
        title: '冬季食堂大宗食材安全库存补充',
        status: 'draft',
        version: 1,
        createdAt: '2026-12-03 09:10',
        createdBy: '王珂',
        submittedAt: null,
        submittedBy: null,
        approvedAt: null,
        supervisorApprovedAt: null,
        financeApprovedAt: null,
        financeReached: false,
        rejection: null,
        due: '2026-12-05 前',
        sourceOrder: null,
        warehouse: '2 个到货仓',
        note: '补足冬季安全库存；叶菜需冷链到仓，猪前腿肉须随货附检疫合格证明。',
        suppliers: [
          {
            key: '甲',
            name: '徐州禾丰农业发展有限公司',
            valid: true,
            warehouse: '铜山中心仓',
            due: '2026-12-05 06:00 前',
            items: [
              { name: '西红柿', spec: '散装 · 一级', qty: '1,000 kg', price: '6.0000', amount: 6000.00 },
              { name: '土豆', spec: '散装 · 一级', qty: '2,000 kg', price: '3.0000', amount: 6000.00 },
              { name: '猪前腿肉', spec: '冷鲜 · 带皮', qty: '400 kg', price: '28.0000', amount: 11200.00 },
              { name: '鲜鸡蛋', spec: '筐装 · 净重', qty: '800 kg', price: '8.5000', amount: 6800.00 }
            ]
          },
          {
            key: '乙',
            name: '江苏鲜达供应链有限公司',
            valid: true,
            warehouse: '云龙前置仓',
            due: '2026-12-05 08:00 前',
            items: [
              { name: '大白菜', spec: '散装 · 一级', qty: '2,500 kg', price: '2.4000', amount: 6000.00 },
              { name: '胡萝卜', spec: '散装 · 一级', qty: '1,000 kg', price: '3.4000', amount: 3400.00 },
              { name: '一级粳米', spec: '25kg / 袋', qty: '1,000 kg', price: '5.2000', amount: 5200.00 },
              { name: '非转基因大豆油', spec: '5L×4桶 / 箱', qty: '150 箱', price: '30.0000', amount: 4500.00 },
              { name: '去皮蒜米', spec: '真空 · 净重', qty: '75 kg', price: '12.0001', amount: 900.01 }
            ]
          }
        ],
        logs: [
          {
            time: '2026-12-03 09:10', actor: '王珂', role: '采购员', action: '创建采购单', version: 1,
            note: '手动补库草稿；整单含税 ¥50,000.01'
          }
        ]
      },
      {
        id: 'CG-001',
        source: 'auto',
        sourceLabel: '自动缺口',
        title: '云龙区实验小学 12 月 4 日食材缺口',
        status: 'draft',
        version: 1,
        createdAt: '2026-12-03 09:16',
        createdBy: '王珂',
        submittedAt: null,
        submittedBy: null,
        approvedAt: null,
        supervisorApprovedAt: null,
        financeApprovedAt: null,
        financeReached: false,
        rejection: null,
        due: '2026-12-04 前',
        sourceOrder: 'XS-2026-1202-041',
        warehouse: '2 个到货仓',
        note: '销售审核后自动提交，仅补充合格库存不足部分；已扣除锁定库存。',
        suppliers: [
          {
            key: '甲',
            name: '徐州禾丰农业发展有限公司',
            valid: true,
            warehouse: '铜山中心仓',
            due: '2026-12-04 14:00 前',
            items: [
              { name: '西红柿', spec: '散装 · 一级', qty: '1,000 kg', price: '6.0000', amount: 6000.00 },
              { name: '土豆', spec: '散装 · 一级', qty: '2,000 kg', price: '3.0000', amount: 6000.00 },
              { name: '猪前腿肉', spec: '冷鲜 · 带皮', qty: '400 kg', price: '28.0000', amount: 11200.00 },
              { name: '鲜鸡蛋', spec: '筐装 · 净重', qty: '800 kg', price: '8.5000', amount: 6800.00 }
            ]
          },
          {
            key: '乙',
            name: '江苏鲜达供应链有限公司',
            valid: true,
            warehouse: '云龙前置仓',
            due: '2026-12-04 16:00 前',
            items: [
              { name: '大白菜', spec: '散装 · 一级', qty: '2,500 kg', price: '2.4000', amount: 6000.00 },
              { name: '胡萝卜', spec: '散装 · 一级', qty: '1,000 kg', price: '3.4000', amount: 3400.00 },
              { name: '一级粳米', spec: '25kg / 袋', qty: '1,000 kg', price: '5.2000', amount: 5200.00 },
              { name: '非转基因大豆油', spec: '5L×4桶 / 箱', qty: '150 箱', price: '30.0000', amount: 4500.00 },
              { name: '去皮蒜米', spec: '真空 · 净重', qty: '75 kg', price: '12.0000', amount: 900.00 }
            ]
          }
        ],
        logs: [
          {
            time: '2026-12-03 09:16', actor: '王珂', role: '采购员', action: '创建采购单', version: 1,
            note: '自动缺口草稿；来源销售单 XS-2026-1202-041；整单含税 ¥50,000.00'
          }
        ]
      }
    ]);
  }

  function createInitialState() {
    clock = new Date(2026, 11, 3, 9, 58, 0);
    return {
      role: 'procurement',
      orders: makeOrders(),
      selectedId: 'CG-002',
      selectedTaskId: null,
      activeTab: 'lines',
      sourceFilter: 'all',
      search: ''
    };
  }

  function statusOf(order) {
    return STATUS[order.status] || STATUS.draft;
  }

  function isOverThreshold(order) {
    return totalOf(order) > THRESHOLD;
  }

  function financeVisible(order) {
    if (order.status === 'pending_finance') return true;
    if (order.status === 'approved' && order.financeApprovedAt) return true;
    if (order.status === 'rejected' && order.rejection && order.rejection.stage === 'finance' && order.rejection.version === order.version) return true;
    return false;
  }

  function getRoleOrders(roleKey = state.role) {
    if (USERS[roleKey].kind === 'supplier') return [];
    if (roleKey === 'finance') return state.orders.filter(financeVisible);
    if (roleKey === 'supervisor') return state.orders.filter(order => order.status !== 'draft');
    return state.orders.slice();
  }

  function getSupplierTasks(roleKey = state.role) {
    const user = USERS[roleKey];
    if (user.kind !== 'supplier') return [];
    const supplierKey = user.supplierKey;
    return state.orders
      .filter(order => order.status === 'approved')
      .map(order => {
        const supplier = order.suppliers.find(item => item.key === supplierKey);
        if (!supplier) return null;
        return {
          id: `RW-${order.id}-${supplierKey}`,
          poId: order.id,
          version: order.version,
          title: order.title,
          supplier,
          order,
          subtotal: supplierTotal(supplier),
          dispatchedAt: order.approvedAt || order.supervisorApprovedAt || ''
        };
      })
      .filter(Boolean);
  }

  function currentTask() {
    return getSupplierTasks().find(task => task.id === state.selectedTaskId) || null;
  }

  function taskId(orderId, supplierKey) {
    return `RW-${orderId}-${supplierKey}`;
  }

  function ensureSelection() {
    if (isSupplierRole()) {
      const tasks = getSupplierTasks();
      if (!tasks.some(task => task.id === state.selectedTaskId)) {
        state.selectedTaskId = tasks.length ? tasks[0].id : null;
      }
    } else {
      const orders = getRoleOrders();
      if (!orders.some(order => order.id === state.selectedId)) {
        state.selectedId = orders.length ? orders[0].id : null;
      }
    }
  }

  function visibleFilteredOrders(roleOrders) {
    const query = state.search.trim().toLowerCase();
    return roleOrders.filter(order => {
      if (state.sourceFilter !== 'all' && order.source !== state.sourceFilter) return false;
      if (!query) return true;
      return (
        order.id.toLowerCase().includes(query) ||
        order.title.toLowerCase().includes(query) ||
        order.suppliers.some(supplier => supplier.name.toLowerCase().includes(query))
      );
    });
  }

  function visibleFilteredTasks(tasks) {
    const query = state.search.trim().toLowerCase();
    if (!query) return tasks;
    return tasks.filter(task => {
      return (
        task.poId.toLowerCase().includes(query) ||
        task.title.toLowerCase().includes(query) ||
        task.supplier.name.toLowerCase().includes(query) ||
        task.supplier.warehouse.toLowerCase().includes(query) ||
        task.supplier.items.some(item => item.name.toLowerCase().includes(query))
      );
    });
  }

  function renderAll() {
    ensureSelection();
    renderTopbar();
    renderSidebar();
    renderContent();
  }

  function renderTopbar() {
    const user = currentUser();
    const isSupplier = isSupplierRole();
    const search = $('#globalSearch');
    if (search) {
      search.placeholder = isSupplier ? '搜索本方任务、商品或到货仓' : '搜索采购单号、标题或供方';
      search.value = state.search;
    }
    $('#topDate').textContent = `2026年12月3日 · ${formatClock(clock)}`;
    $('#crumbs').innerHTML = breadcrumbsHTML();
    $('#roleTriggerContent').innerHTML = `
      <span class="avatar">${user.avatar}</span>
      <span class="user-copy"><strong>${user.shortName}</strong><span>${user.topRole}</span></span>`;
    $('#roleMenu').innerHTML = roleMenuHTML();
    $('#roleMenu').hidden = !roleMenuOpen;
    $('#roleSwitch').classList.toggle('open', roleMenuOpen);
    $('#roleTrigger').setAttribute('aria-expanded', roleMenuOpen ? 'true' : 'false');
  }

  function breadcrumbsHTML() {
    const isSupplier = isSupplierRole();
    const role = state.role;
    let section = '采购单';
    if (role === 'supervisor') section = '采购审批';
    if (role === 'finance') section = '采购复核';
    if (isSupplier) section = '供方任务';
    let current = '';
    if (isSupplier) {
      const task = currentTask();
      current = task ? task.poId : '';
    } else {
      current = state.selectedId || '';
    }
    const homeIcon = isSupplier ? 'i-truck' : 'i-bag';
    const home = isSupplier ? '供应商作业' : '采购管理';
    return `
      <span class="home"><svg class="icon"><use href="#${homeIcon}"/></svg>${home}</span>
      <span class="sep">/</span><span>${section}</span>
      ${current ? `<span class="sep">/</span><span class="current">${current}</span>` : ''}`;
  }

  function roleMenuHTML() {
    const options = ROLE_KEYS.map(key => {
      const user = USERS[key];
      const current = key === state.role;
      const initial = key === 'supplierA' ? '甲' : key === 'supplierB' ? '乙' : user.avatar;
      return `<button class="role-option ${current ? 'current' : ''}" data-switch-role="${key}" role="menuitem">
        <span class="role-avatar ${user.avatarClass}">${initial}</span>
        <span class="role-option-copy"><b>${user.shortName}</b><span>${user.desc}</span></span>
        <span class="ro-check"><svg class="icon"><use href="#i-check"/></svg></span>
      </button>`;
    }).join('');
    return `
      <div class="role-menu-head"><b>演示角色切换</b><span>5 个账号</span></div>
      <div class="role-menu-sub">切换角色不会重置流程状态；各角色仅显示其业务范围内的数据。</div>
      ${options}
      <div class="role-menu-foot"><svg class="icon"><use href="#i-info"/></svg>演示控制区，不属于实际业务界面</div>`;
  }

  function renderSidebar() {
    const supplier = isSupplierRole();
    const user = currentUser();
    const roleOrders = getRoleOrders();
    const tasks = getSupplierTasks();
    let pendingBadge = 0;
    if (!supplier) {
      if (state.role === 'procurement') {
        pendingBadge = state.orders.filter(order => order.status === 'draft' || order.status === 'rejected').length;
      } else if (state.role === 'supervisor') {
        pendingBadge = state.orders.filter(order => order.status === 'pending_supervisor').length;
      } else if (state.role === 'finance') {
        pendingBadge = state.orders.filter(order => order.status === 'pending_finance').length;
      }
    }
    const footer = supplier
      ? `<div class="side-scope-card">
          <div class="mini-label"><svg class="icon"><use href="#i-shield"/></svg>账号数据范围</div>
          <strong>本方已下达任务</strong>
          <p>仅显示本方商品、数量、到货要求与采购价；不含销售价、客户及其他供方明细。</p>
        </div>`
      : `<div class="threshold-card">
          <div class="mini-label"><svg class="icon"><use href="#i-info"/></svg>整单审批阈值</div>
          <strong>¥50,000.00</strong>
          <p>超过此金额需另一名财务复核</p>
        </div>`;
    const nav = supplier
      ? `<div class="nav-label">供应商作业</div>
         <button class="nav-item active"><svg class="icon"><use href="#i-orders"/></svg>供方任务<span class="count">${tasks.length}</span></button>
         <button class="nav-item" data-nav="reconciliation"><svg class="icon"><use href="#i-wallet"/></svg>采购对账</button>
         <button class="nav-item" data-nav="documents"><svg class="icon"><use href="#i-file"/></svg>供货档案</button>
         <div class="nav-sep"></div>
         <div class="nav-label">账号</div>
         <button class="nav-item" data-nav="profile"><svg class="icon"><use href="#i-users"/></svg>企业资料</button>`
      : `<div class="nav-label">工作台</div>
         <button class="nav-item" data-nav="workbench"><svg class="icon"><use href="#i-grid"/></svg>经营工作台</button>
         <button class="nav-item" data-nav="dashboard"><svg class="icon"><use href="#i-chart"/></svg>经营看板</button>
         <div class="nav-sep"></div>
         <div class="nav-label">业务作业</div>
         <button class="nav-item active"><svg class="icon"><use href="#i-bag"/></svg>采购管理<span class="count">${pendingBadge}</span></button>
         <button class="nav-item" data-nav="supplier"><svg class="icon"><use href="#i-truck"/></svg>供应商作业</button>
         <button class="nav-item" data-nav="sales"><svg class="icon"><use href="#i-orders"/></svg>销售订单</button>
         <button class="nav-item" data-nav="warehouse"><svg class="icon"><use href="#i-box"/></svg>仓储库存</button>
         <button class="nav-item" data-nav="finance"><svg class="icon"><use href="#i-wallet"/></svg>财务结算</button>
         <div class="nav-sep"></div>
         <button class="nav-item" data-nav="settings"><svg class="icon"><use href="#i-settings"/></svg>基础配置</button>`;
    $('#sidebar').innerHTML = `
      <div class="brand">
        <div class="brand-mark">徐</div>
        <div class="brand-copy"><strong>徐州供应链</strong><span>Xuzhou Supply Chain</span></div>
      </div>
      <div class="nav-scroll">${nav}</div>
      <div class="sidebar-foot">
        ${footer}
        <div class="env"><span><i class="dot"></i>离线演示数据</span><span>${supplier ? '本方' : '12·03'}</span></div>
      </div>`;
  }

  function renderContent() {
    $('#crumbs').innerHTML = breadcrumbsHTML();
    if (isSupplierRole()) {
      renderSupplierPage();
    } else {
      renderInternalPage();
    }
  }

  function pageHeadHTML(meta) {
    return `<div class="page-head">
      <div>
        <h1>${meta.title}</h1>
        <p class="page-sub">${meta.sub}</p>
      </div>
      <div class="head-tools">
        ${meta.rulePill || ''}
        <button class="guide-pill" data-action="guide"><svg class="icon"><use href="#i-list"/></svg>演示路径</button>
      </div>
    </div>`;
  }

  function internalRulePill() {
    if (state.role === 'finance') {
      return `<button class="rule-pill" data-action="rules"><svg class="icon"><use href="#i-shield"/></svg>财务复核范围 · <b>&gt; ¥50,000.00</b></button>`;
    }
    return `<button class="rule-pill" data-action="rules"><svg class="icon"><use href="#i-shield"/></svg>审批加签规则 · <b>≤ ¥50,000.00</b> 主管终审</button>`;
  }

  function supplierRulePill() {
    return `<div class="rule-pill"><svg class="icon"><use href="#i-eye"/></svg>只读数据范围 · 本方已下达任务</div>`;
  }

  function internalMeta() {
    const role = state.role;
    const roleOrders = getRoleOrders();
    const allCount = roleOrders.length;
    const sum = roleOrders.reduce((total, order) => total + totalOf(order), 0);
    if (role === 'procurement') {
      const draft = roleOrders.filter(order => order.status === 'draft').length;
      const reviewing = roleOrders.filter(order => order.status === 'pending_supervisor' || order.status === 'pending_finance').length;
      const approved = roleOrders.filter(order => order.status === 'approved').length;
      const rejected = roleOrders.filter(order => order.status === 'rejected').length;
      const bits = [];
      if (draft) bits.push(`待提交 ${draft} 单`);
      if (reviewing) bits.push(`审核中 ${reviewing} 单`);
      if (approved) bits.push(`已下达 ${approved} 单`);
      if (rejected) bits.push(`已驳回 ${rejected} 单`);
      if (!bits.length) bits.push('暂无采购单');
      const allDrafts = draft === allCount && allCount > 0;
      return {
        title: '采购管理',
        sub: `${allDrafts ? '<span class="demo-start-label"><i class="dot"></i>演示起点</span>' : ''}${bits.join('<span class="divide"></span>')}<span class="divide"></span>整单含税合计 <b class="mono">${money(sum)}</b>`,
        rulePill: internalRulePill()
      };
    }
    if (role === 'supervisor') {
      const pending = roleOrders.filter(order => order.status === 'pending_supervisor');
      const pendingSum = pending.reduce((total, order) => total + totalOf(order), 0);
      return {
        title: '采购审批',
        sub: pending.length
          ? `待您审核 <b class="mono">${pending.length}</b> 单<span class="divide"></span>整单含税合计 <b class="mono">${money(pendingSum)}</b>`
          : '暂无待审核采购单<span class="divide"></span>已提交的采购单仍可查询',
        rulePill: internalRulePill()
      };
    }
    const pending = roleOrders.filter(order => order.status === 'pending_finance');
    const pendingSum = pending.reduce((total, order) => total + totalOf(order), 0);
    return {
      title: '采购复核',
      sub: pending.length
        ? `待您复核 <b class="mono">${pending.length}</b> 单<span class="divide"></span>合计含税 <b class="mono">${money(pendingSum)}</b>`
        : '暂无待复核采购单<span class="divide"></span>仅整单超过 ¥50,000.00 且主管已通过的采购单会进入此节点',
      rulePill: internalRulePill()
    };
  }

  function renderInternalPage() {
    const role = state.role;
    const roleOrders = getRoleOrders(role);
    const meta = internalMeta();
    const main = $('#mainContent');
    if (!roleOrders.length) {
      main.innerHTML = pageHeadHTML(meta) + emptyPageHTML(role);
      return;
    }
    if (!state.selectedId || !roleOrders.some(order => order.id === state.selectedId)) {
      state.selectedId = roleOrders[0].id;
    }
    const selected = currentOrder();
    main.innerHTML = pageHeadHTML(meta) + `<div class="workspace">
      ${queueHTML(roleOrders, selected)}
      ${internalDetailHTML(selected)}
    </div>`;
  }

  function queueHTML(roleOrders, selected) {
    const filtered = visibleFilteredOrders(roleOrders);
    const role = state.role;
    const sourceCounts = {
      all: roleOrders.length,
      manual: roleOrders.filter(order => order.source === 'manual').length,
      auto: roleOrders.filter(order => order.source === 'auto').length
    };
    const queueTitle = role === 'procurement' ? '采购单' : role === 'supervisor' ? '审批队列' : '复核队列';
    const notes = role === 'procurement'
      ? [
          ['1', '按<strong>整单含税总额</strong>确定审批级次，不按供方拆分判断。'],
          ['2', '超过 <strong>¥50,000.00</strong> 须另一名财务复核。'],
          ['3', '提交后占用未生效额度；获批前供方不可见任务。']
        ]
      : role === 'supervisor'
        ? [
            ['1', '整单审批，申请人与审核人须为不同账号。'],
            ['2', '通过后按金额转财务复核或直接下达。'],
            ['3', '驳回须留原因并释放未生效额度。']
          ]
        : [
            ['1', '仅复核主管已通过、整单超过 ¥50,000.00 的采购单。'],
            ['2', '复核通过后才按供方拆发本方任务。'],
            ['3', '复核驳回后退回采购员修改并生成新版本。']
          ];
    const cards = filtered.map(order => orderCardHTML(order)).join('');
    const noResults = !filtered.length ? `<div class="queue-empty">
      <svg class="icon"><use href="#i-search"/></svg>
      <div>没有匹配的采购单<br><button class="link-btn" data-action="${state.search ? 'clear-search' : 'clear-filter'}">${state.search ? '清除搜索' : '显示全部来源'}</button></div>
    </div>` : cards;
    return `<section class="queue" aria-label="${queueTitle}">
      <div class="queue-head">
        <h2>${queueTitle}</h2><span class="queue-count">${roleOrders.length}</span>
        <span class="sort">提交时间 <svg class="icon"><use href="#i-chevron"/></svg></span>
      </div>
      <div class="queue-tabs">
        <button class="queue-tab ${state.sourceFilter === 'all' ? 'active' : ''}" data-filter="all">全部 <span class="tiny">${sourceCounts.all}</span></button>
        <button class="queue-tab ${state.sourceFilter === 'manual' ? 'active' : ''}" data-filter="manual">手动补库 <span class="tiny">${sourceCounts.manual}</span></button>
        <button class="queue-tab ${state.sourceFilter === 'auto' ? 'active' : ''}" data-filter="auto">自动缺口 <span class="tiny">${sourceCounts.auto}</span></button>
      </div>
      <div class="queue-scroll">${noResults}</div>
      <div class="queue-note">
        <div class="qnote-title"><svg class="icon"><use href="#i-shield"/></svg>本批审批口径</div>
        ${notes.map(([idx, text]) => `<div class="qnote-row"><span class="idx">${idx}</span><span>${text}</span></div>`).join('')}
      </div>
      <div class="queue-footer">
        <span><i class="dot"></i>${state.role === 'procurement' ? '待提交可修改' : '状态跨角色保留'}</span>
        <span>${state.role === 'finance' ? '财务复核 · 另一名财务人员' : '整单审批 · 不可自审'}</span>
      </div>
    </section>`;
  }

  function actionHint(order) {
    const role = state.role;
    if (role === 'procurement' && order.status === 'draft') return '<span class="oc-action-hint">可提交<svg class="icon"><use href="#i-arrow-right"/></svg></span>';
    if (role === 'procurement' && order.status === 'rejected') return '<span class="oc-action-hint">可重提<svg class="icon"><use href="#i-arrow-right"/></svg></span>';
    if (role === 'supervisor' && order.status === 'pending_supervisor') return '<span class="oc-action-hint">待审核</span>';
    if (role === 'finance' && order.status === 'pending_finance') return '<span class="oc-action-hint">待复核</span>';
    return '';
  }

  function orderCardHTML(order) {
    const meta = statusOf(order);
    const versionTag = order.version > 1 ? `<span class="queue-version">V${order.version}</span>` : '';
    return `<button class="order-card ${order.id === state.selectedId ? 'selected' : ''}" data-order="${order.id}" aria-pressed="${order.id === state.selectedId}">
      <div class="oc-top">
        <span class="source-tag ${order.source}">${order.sourceLabel}</span>
        <span class="status-tag ${meta.queue}">${meta.label}</span>
      </div>
      <div class="oc-no">${order.id}${versionTag}<span class="amount">${money(totalOf(order))}</span></div>
      <div class="oc-title-row">
        <div class="oc-title">${order.title}</div>
        ${actionHint(order)}
      </div>
      <div class="oc-meta">
        <span>${order.submittedBy || order.createdBy}</span><span class="sep">·</span>
        <span>${(order.submittedAt || order.createdAt).slice(5, 16)}</span><span class="sep">·</span>
        <span>2 家供方</span><span class="right">${lineCount(order)} 行</span>
      </div>
    </button>`;
  }

  function emptyPageHTML(role) {
    if (role === 'supervisor') {
      return `<div class="empty-page"><div class="empty-inner">
        <div class="empty-glyph"><svg class="icon"><use href="#i-inbox"/></svg></div>
        <h2>暂无待您处理的采购单</h2>
        <p>采购员提交后，采购单会进入主管审核。当前演示起点在采购员账号，两张采购单仍为草稿。</p>
        <div class="empty-checklist"><span><svg class="icon"><use href="#i-check"/></svg>提交后待主管审核</span><span><svg class="icon"><use href="#i-check"/></svg>整单金额判断级次</span><span><svg class="icon"><use href="#i-check"/></svg>获批前供方不可见</span></div>
        <div class="empty-actions"><button class="btn primary" data-switch-role="procurement">切换为采购员<svg class="icon"><use href="#i-arrow-right"/></svg></button><button class="btn secondary" data-action="guide">查看演示路径</button></div>
      </div></div>`;
    }
    if (role === 'finance') {
      return `<div class="empty-page"><div class="empty-inner">
        <div class="empty-glyph"><svg class="icon"><use href="#i-clock"/></svg></div>
        <h2>暂无待财务复核的采购单</h2>
        <p>只有整单含税金额超过 <strong>¥50,000.00</strong>、且主管已经通过的采购单才会进入财务复核。CG-001 恰好为 ¥50,000.00，不会出现在这里。</p>
        <div class="empty-checklist"><span><svg class="icon"><use href="#i-check"/></svg>另一名财务人员复核</span><span><svg class="icon"><use href="#i-check"/></svg>复核前供方不可见</span><span><svg class="icon"><use href="#i-check"/></svg>复核通过后拆发</span></div>
        <div class="empty-actions"><button class="btn primary" data-switch-role="supervisor">切换为采购主管<svg class="icon"><use href="#i-arrow-right"/></svg></button><button class="btn secondary" data-action="guide">查看演示路径</button></div>
      </div></div>`;
    }
    const user = currentUser();
    return `<div class="empty-page"><div class="empty-inner">
      <div class="empty-glyph"><svg class="icon"><use href="#i-lock"/></svg></div>
      <h2>暂无已下达任务</h2>
      <p>${user.name} 目前没有可查看的采购任务。采购单须经主管审核，并在需要时完成财务复核后，才会按供方拆分下达；获批前供方不可见。</p>
      <div class="empty-checklist"><span><svg class="icon"><use href="#i-lock"/></svg>获批前不可见</span><span><svg class="icon"><use href="#i-check"/></svg>获批后按供方拆发</span><span><svg class="icon"><use href="#i-check"/></svg>仅本方明细与采购价</span></div>
      <div class="empty-actions"><button class="btn primary" data-switch-role="supervisor">切换为采购主管<svg class="icon"><use href="#i-arrow-right"/></svg></button><button class="btn secondary" data-action="guide">查看演示路径</button></div>
    </div></div>`;
  }

  function internalDetailHTML(order) {
    const meta = statusOf(order);
    const over = isOverThreshold(order);
    const canSubmit = state.role === 'procurement' && (order.status === 'draft' || order.status === 'rejected');
    const canSupervise = state.role === 'supervisor' && order.status === 'pending_supervisor';
    const canFinance = state.role === 'finance' && order.status === 'pending_finance';
    const submittedText = order.submittedAt ? `提交于 ${order.submittedAt}` : `创建于 ${order.createdAt}`;
    const sourceText = order.sourceOrder ? `来源 ${order.sourceOrder}` : '无销售单';
    const rejection = order.status === 'rejected' && order.rejection ? rejectionBannerHTML(order) : '';
    const actionBar = decisionBarHTML(order, { canSubmit, canSupervise, canFinance });
    return `<section class="detail" aria-label="采购单详情">
      <div class="detail-head">
        <div>
          <div class="doc-kicker">
            <span class="source-tag ${order.source}">${order.sourceLabel}</span><span class="sep"></span>
            <span>${submittedText}</span><span class="sep"></span><span>${sourceText}</span>
            <span class="sep"></span><span class="detail-kicker-role"><svg class="icon"><use href="#i-users"/></svg>${order.submittedBy || order.createdBy}</span>
          </div>
          <div class="doc-title-line">
            <h1>${order.id}</h1>
            <span class="doc-status ${meta.doc}">${meta.label}</span>
            <span class="version-pill ${order.version > 1 ? 'revision' : ''}">V${order.version}${order.version > 1 ? ' · 重提' : ''}</span>
          </div>
          <p class="doc-subtitle"><span class="text">${order.title}</span><span class="dot"></span><span>${order.warehouse}</span><span class="dot"></span><span>要求 ${order.due}</span></p>
        </div>
        <div class="amount-block">
          <div class="amount-label">整单含税总额</div>
          <div class="amount-value"><span class="currency">¥</span>${plainMoney(totalOf(order))}</div>
          <div class="amount-break ${over ? '' : 'ok'}">${over ? `<span class="tiny-arrow">+¥${(totalOf(order) - THRESHOLD).toFixed(2)}</span><span>超过审批阈值</span>` : '<span class="tiny-arrow">±¥0.00</span><span>等于审批阈值</span>'}</div>
        </div>
      </div>
      ${rejection}
      ${order.status !== 'rejected' ? thresholdBannerHTML(order) : ''}
      ${routeHTML(order)}
      ${tabsHTML(order)}
      <div class="detail-body">${state.activeTab === 'lines' ? linesHTML(order) : historyHTML(order)}</div>
      ${actionBar}
    </section>`;
  }

  function thresholdBannerHTML(order) {
    const over = isOverThreshold(order);
    const role = state.role;
    if (order.status === 'draft') {
      return `<div class="threshold-banner ${over ? '' : 'finance'}">
        <svg class="icon"><use href="#${over ? 'i-alert' : 'i-shield'}"/></svg>
        <span><b>${over ? '临界金额：提交后需主管审核，并在通过后进入财务复核。' : '金额等于审批阈值。'}</b> 整单含税 ${money(totalOf(order))}${over ? `，超过阈值 ¥50,000.00 共 ¥${(totalOf(order) - THRESHOLD).toFixed(2)}` : '，未超过阈值'}；提交后占用未生效额度，获批前供方不可见。</span>
        <button class="rule-link" data-action="rules">查看规则</button>
      </div>`;
    }
    if (order.status === 'pending_supervisor') {
      const own = role === 'supervisor';
      const message = over
        ? `<b>${own ? '待您审核 · ' : ''}临界金额，通过后须转财务复核。</b> 整单含税 ${money(totalOf(order))}，超过阈值 ¥50,000.00 共 ¥${(totalOf(order) - THRESHOLD).toFixed(2)}，须由另一名财务人员复核后再拆发。`
        : `<b>${own ? '待您审核 · ' : ''}金额等于审批阈值。</b> 整单含税 ${money(totalOf(order))}，未超过 ¥50,000.00；通过后可直接下达并按供方拆发。`;
      return `<div class="threshold-banner ${over ? '' : 'finance'}">
        <svg class="icon"><use href="#${over ? 'i-alert' : 'i-shield'}"/></svg>
        <span>${message}</span>
        <button class="rule-link" data-action="rules">查看规则</button>
      </div>`;
    }
    if (order.status === 'pending_finance') {
      return `<div class="threshold-banner finance">
        <svg class="icon"><use href="#i-clock"/></svg>
        <span><b>主管已通过，等待财务复核。</b> 当前由财务陈立复核 ${money(totalOf(order))} 的整单金额；复核通过前供方不可见任何采购任务。</span>
        <button class="rule-link" data-action="rules">查看规则</button>
      </div>`;
    }
    return `<div class="threshold-banner approved">
      <svg class="icon"><use href="#i-check"/></svg>
      <span><b>审批完成，采购已下达。</b> 系统已按 2 家供方拆发本方明细，供方现在可查看各自商品、数量、到货要求与采购价。</span>
      <button class="rule-link" data-action="rules">查看规则</button>
    </div>`;
  }

  function rejectionBannerHTML(order) {
    const rejection = order.rejection;
    const stageLabel = rejection.stage === 'finance' ? '财务复核' : '主管审核';
    const remedy = state.role === 'procurement'
      ? '可在本页修改并重提'
      : '等待采购员修改重提';
    return `<div class="rejection-banner">
      <svg class="icon"><use href="#i-x"/></svg>
      <div class="rejection-copy">
        <b>${stageLabel}驳回 · V${rejection.version}</b>
        <div class="rmeta"><span>${rejection.by}（${rejection.roleLabel}）</span><span class="sep">·</span><span>${rejection.time}</span><span class="sep">·</span><span>未生效额度已释放</span></div>
        <div class="rnote">原因：${escapeHtml(rejection.reason)}${rejection.note ? `　补充：${escapeHtml(rejection.note)}` : ''}</div>
      </div>
      <div class="remedy"><svg class="icon"><use href="#i-edit"/></svg>${remedy}</div>
    </div>`;
  }

  function revisitHTML(order) {
    const rejection = order.rejection;
    return `<div class="revisit-note">
      <svg class="icon"><use href="#i-refresh"/></svg>
      <span>本单为 <b>V${order.version}</b> 重提版；上一版由${rejection.stage === 'finance' ? '财务复核' : '主管审核'} ${rejection.by} 驳回：${escapeHtml(rejection.reason)}。重提后按新版本重新审批。</span>
    </div>`;
  }

  function routeHTML(order) {
    const over = isOverThreshold(order);
    const total = totalOf(order);
    const steps = [];
    let step1State = order.status === 'draft' ? 'current' : 'done';
    steps.push({
      state: step1State,
      icon: step1State === 'done' ? 'check' : 'dot',
      title: '采购提交',
      sub: order.submittedAt ? `${order.submittedBy} · ${order.submittedAt.slice(5, 16)}` : '待采购员提交'
    });

    let step2State = 'future';
    let step2Sub = '待流转';
    if (order.status === 'pending_supervisor') { step2State = 'current'; step2Sub = '周敏 · 当前节点'; }
    else if (order.status === 'pending_finance' || order.status === 'approved') { step2State = 'done'; step2Sub = '周敏 · 已通过'; }
    else if (order.status === 'rejected' && order.rejection && order.rejection.stage === 'supervisor') { step2State = 'blocked'; step2Sub = '周敏 · 已驳回'; }
    else if (order.status === 'rejected' && order.rejection && order.rejection.stage === 'finance') { step2State = 'done'; step2Sub = '周敏 · 已通过'; }
    steps.push({
      state: step2State,
      icon: step2State === 'done' ? 'check' : step2State === 'blocked' ? 'x' : step2State === 'current' ? 'dot' : 'lock',
      title: '主管审核',
      sub: step2Sub
    });

    let step3State = over ? 'future' : 'skipped';
    let step3Title = over ? '财务复核' : '无需财务复核';
    let step3Sub = over ? '陈立 · 待流转' : '整单等于阈值';
    if (over) {
      if (order.status === 'pending_finance') { step3State = 'current'; step3Sub = '陈立 · 当前节点'; }
      else if (order.status === 'approved') { step3State = 'done'; step3Sub = '陈立 · 已通过'; }
      else if (order.status === 'rejected' && order.rejection && order.rejection.stage === 'finance') { step3State = 'blocked'; step3Sub = '陈立 · 已驳回'; }
      else if (order.status === 'rejected' && order.rejection && order.rejection.stage === 'supervisor') { step3State = 'skipped'; step3Sub = '流程终止'; }
    }
    steps.push({
      state: step3State,
      icon: step3State === 'done' ? 'check' : step3State === 'blocked' ? 'x' : step3State === 'current' ? 'dot' : step3State === 'skipped' ? 'minus' : 'lock',
      title: step3Title,
      sub: step3Sub
    });

    let step4State = order.status === 'approved' ? 'done' : order.status === 'rejected' ? 'skipped' : 'future';
    steps.push({
      state: step4State,
      icon: step4State === 'done' ? 'check' : step4State === 'skipped' ? 'minus' : 'lock',
      title: '拆发下达',
      sub: order.status === 'approved' ? '已按供方拆发' : order.status === 'rejected' ? '供方不可见' : '供方获批前不可见'
    });

    return `<div class="route">${steps.map(step => `<div class="route-step ${step.state}">
      <div class="route-node">${step.icon === 'dot' ? '' : `<svg class="icon"><use href="#i-${step.icon}"/></svg>`}</div>
      <div class="route-copy"><strong>${step.title}</strong><small>${step.sub}</small></div>
    </div>`).join('')}</div>`;
  }

  function tabsHTML(order) {
    const logCount = (order.logs || []).length;
    return `<div class="detail-tabs">
      <button class="detail-tab ${state.activeTab === 'lines' ? 'active' : ''}" data-tab="lines">采购明细 <span class="n">${lineCount(order)}</span></button>
      <button class="detail-tab ${state.activeTab === 'history' ? 'active' : ''}" data-tab="history">审批记录 <span class="n">${logCount}</span></button>
      <div class="tab-right"><svg class="icon"><use href="#i-shield"/></svg>报价与供货资格核验于 09:50</div>
    </div>`;
  }

  function linesHTML(order) {
    const groups = order.suppliers.map((supplier, index) => {
      const subtotal = supplierTotal(supplier);
      return `<div class="supplier-block">
        <div class="supplier-head">
          <span class="supplier-mark">${supplier.key}</span>
          <div class="supplier-main">
            <div class="supplier-name">${supplier.key}供方 · ${supplier.name}${supplier.valid ? '<span class="mini-valid"><svg class="icon"><use href="#i-check"/></svg>资质有效</span>' : ''}</div>
            <div class="supplier-subline"><span><svg class="icon" style="width:9px;height:9px;display:inline;vertical-align:-1px"><use href="#i-warehouse"/></svg> ${supplier.warehouse}</span><span class="sep">·</span><span>${supplier.due}</span><span class="sep">·</span><span>${supplier.items.length} 行</span></div>
          </div>
          <div class="supplier-subtotal"><small>供方小计</small><strong>${money(subtotal)}</strong></div>
        </div>
        ${supplier.items.map((item, itemIndex) => `<div class="line-row">
          <div class="idx">${String(index * 10 + itemIndex + 1).padStart(2, '0')}</div>
          <div class="item" title="${item.name}">${item.name}</div>
          <div class="spec" title="${item.spec}">${item.spec}</div>
          <div class="qty">${item.qty}</div>
          <div class="price">¥${item.price}</div>
          <div class="money">¥${plainMoney(item.amount)}</div>
        </div>`).join('')}
      </div>`;
    }).join('');
    return `<div class="table-head"><div></div><div>商品</div><div>规格</div><div class="num">数量</div><div class="num">含税单价（元）</div><div class="num">含税金额（元）</div></div>
      ${groups}
      <div class="order-total">
        <div class="left">共 <b>${lineCount(order)} 行</b>，已核对报价、供货资格与到货要求</div>
        <div class="total">整单含税合计 <strong><span class="currency">¥</span>${plainMoney(totalOf(order))}</strong></div>
      </div>`;
  }

  function historyHTML(order) {
    const logs = order.logs || [];
    const entries = logs.map(log => {
      let mark = '记';
      if (log.action.includes('创建')) mark = '建';
      else if (log.action.includes('提交')) mark = '提';
      else if (log.action.includes('驳回')) mark = '驳';
      else if (log.action.includes('通过')) mark = '审';
      const isReject = log.action.includes('驳回');
      return `<div class="history-item">
        <div class="history-dot">${mark}</div>
        <div class="history-content">
          <div class="history-top">
            <span>${log.action}<span class="history-version">V${log.version}</span></span>
            <span class="history-time">${log.time}</span>
          </div>
          <div class="history-desc ${isReject ? 'reject' : 'plain'}">${log.actor}（${log.role}）${log.note ? ' · ' + escapeHtml(log.note) : ''}</div>
        </div>
      </div>`;
    }).join('');
    return `<div class="history-wrap">${entries || '<div class="empty-history">暂无审批记录</div>'}<div class="history-item"><div class="history-dot">待</div><div class="history-content"><div class="history-top"><span>后续节点</span></div><div class="history-desc plain">审批通过后按供方、到货仓与要求交期拆发；获批前供方不可见任务。</div></div></div></div>`;
  }

  function occupancyHTML(order) {
    if (order.status === 'draft') return '<span class="occupancy">额度未占用</span>';
    if (order.status === 'rejected') return '<span class="occupancy released">未生效额度已释放</span>';
    if (order.status === 'approved') return '<span class="occupancy done">已生效</span>';
    return `<span class="occupancy active">已占用 ${money(totalOf(order))}</span>`;
  }

  function decisionBarHTML(order, permissions) {
    const role = state.role;
    let noteTitle = '整单审批 · 不可自审';
    let noteText = '审核结果将记录操作人、时间与版本；重复操作返回原结果。';
    let buttons = '';

    if (permissions.canSubmit) {
      const resubmit = order.status === 'rejected';
      noteTitle = resubmit ? `重提新版本 · V${order.version + 1}` : '提交前确认';
      noteText = resubmit
        ? '本单未生效额度已释放；重提将生成新版本，并重新进入主管审核。'
        : '提交后占用未生效额度；获批前供方不可见任务。';
      buttons = `<button class="btn ${resubmit ? 'resubmit' : 'submit'}" data-action="${resubmit ? 'resubmit' : 'submit'}">${resubmit ? '修改并重提' : '提交审核'}<svg class="icon"><use href="#i-arrow-right"/></svg></button>`;
    } else if (permissions.canSupervise) {
      noteTitle = '主管审核 · 不可自审';
      noteText = isOverThreshold(order) ? '通过后转财务复核；复核通过前供方不可见。' : '整单未超过阈值；通过后直接下达并按供方拆发。';
      buttons = `<button class="btn reject" data-action="reject">驳回</button><button class="btn primary" data-action="approve">${isOverThreshold(order) ? '通过并转财务复核' : '通过并直接下达'}<svg class="icon"><use href="#i-arrow-right"/></svg></button>`;
    } else if (permissions.canFinance) {
      noteTitle = '财务复核 · 另一名财务人员';
      noteText = '复核通过后立即按供方拆发；复核驳回则退回采购员重提。';
      buttons = `<button class="btn reject" data-action="reject">驳回</button><button class="btn finance" data-action="approve">复核通过并下达<svg class="icon"><use href="#i-arrow-right"/></svg></button>`;
    } else {
      const waiting = waitingStateHTML(order);
      buttons = waiting;
    }

    return `<div class="decision-bar">
      <div class="decision-note">
        <strong><svg class="icon"><use href="#i-lock"/></svg>${noteTitle}</strong>
        <div class="decision-meta">
          <span class="meta-chip"><svg class="icon"><use href="#i-file"/></svg>V${order.version}</span>
          <span class="meta-divider"></span>
          ${occupancyHTML(order)}
          <span class="meta-divider"></span>
          <span class="decision-mini-text">${noteText}</span>
        </div>
      </div>
      <div class="decision-actions">${buttons}</div>
    </div>`;
  }

  function waitingStateHTML(order) {
    if (order.status === 'approved') return '<div class="role-wait done"><svg class="icon"><use href="#i-check"/></svg>已下达 · 供方可见本方任务</div>';
    if (order.status === 'rejected') return '<div class="role-wait rejected"><svg class="icon"><use href="#i-x"/></svg>已驳回 · 等待采购员重提</div>';
    if (order.status === 'pending_finance') {
      if (state.role === 'finance') return '<div class="role-wait finance"><svg class="icon"><use href="#i-clock"/></svg>待您复核</div>';
      return '<div class="role-wait finance"><svg class="icon"><use href="#i-clock"/></svg>等待财务陈立复核</div>';
    }
    if (order.status === 'pending_supervisor') {
      if (state.role === 'supervisor') return '<div class="role-wait"><svg class="icon"><use href="#i-clock"/></svg>待您审核</div>';
      return '<div class="role-wait"><svg class="icon"><use href="#i-clock"/></svg>等待主管审核</div>';
    }
    return '<div class="role-wait draft"><svg class="icon"><use href="#i-edit"/></svg>待采购员提交</div>';
  }

  function renderSupplierPage() {
    const tasks = getSupplierTasks();
    const meta = {
      title: '供方任务',
      sub: tasks.length
        ? `已下达 <b class="mono">${tasks.length}</b> 项任务<span class="divide"></span>仅显示本方明细、到货要求与采购价`
        : '只读数据范围<span class="divide"></span>获批前不显示任何采购任务',
      rulePill: supplierRulePill()
    };
    const main = $('#mainContent');
    if (!tasks.length) {
      main.innerHTML = pageHeadHTML(meta) + emptyPageHTML(state.role);
      return;
    }
    if (!tasks.some(task => task.id === state.selectedTaskId)) {
      state.selectedTaskId = tasks[0].id;
    }
    const filtered = visibleFilteredTasks(tasks);
    const selected = currentTask();
    main.innerHTML = pageHeadHTML(meta) + `<div class="workspace supplier-workspace">
      ${supplierQueueHTML(tasks, filtered)}
      ${supplierDetailHTML(selected)}
    </div>`;
  }

  function supplierQueueHTML(tasks, filtered) {
    const cards = filtered.map(task => `<button class="order-card ${task.id === state.selectedTaskId ? 'selected' : ''}" data-task="${task.id}" aria-pressed="${task.id === state.selectedTaskId}">
      <div class="oc-top"><span class="source-tag">采购任务</span><span class="status-tag approved">已下达</span></div>
      <div class="oc-no">${task.poId}<span class="amount">${money(task.subtotal)}</span></div>
      <div class="supplier-task-title">${task.title}</div>
      <div class="supplier-task-meta">
        <span class="mini-warehouse"><svg class="icon"><use href="#i-warehouse"/></svg>${task.supplier.warehouse}</span><span class="dot"></span>
        <span>${task.supplier.items.length} 行</span><span class="dot"></span><span>${task.supplier.due.replace(' 前', '')}</span>
        <span class="supplier-task-subtotal">本方小计</span>
      </div>
    </button>`).join('');
    const empty = !filtered.length ? `<div class="queue-empty"><svg class="icon"><use href="#i-search"/></svg><div>没有匹配的本方任务<br><button class="link-btn" data-action="clear-search">清除搜索</button></div></div>` : cards;
    return `<section class="queue supplier-queue" aria-label="本方任务队列">
      <div class="queue-head"><h2>本方任务</h2><span class="queue-count">${tasks.length}</span><span class="sort">下达时间 <svg class="icon"><use href="#i-chevron"/></svg></span></div>
      <div class="queue-tabs"><div class="queue-tab active">已下达 <span class="tiny">${tasks.length}</span></div></div>
      <div class="queue-scroll">${empty}</div>
      <div class="queue-note">
        <div class="qnote-title"><svg class="icon"><use href="#i-eye"/></svg>本方可见范围</div>
        <div class="qnote-row"><span class="idx">1</span><span>仅显示授予本方的<strong>商品、数量、到货仓、要求到货时间</strong>。</span></div>
        <div class="qnote-row"><span class="idx">2</span><span>采购价按本方明细展示，不展示销售价、客户信息或其他供方明细。</span></div>
        <div class="qnote-row"><span class="idx">3</span><span>获批前不可见；获批后按供方拆发本方任务。</span></div>
      </div>
      <div class="queue-footer"><span><i class="dot"></i>只读本方数据</span><span>供应商作业 · PC 版</span></div>
    </section>`;
  }

  function supplierDetailHTML(task) {
    const supplier = task.supplier;
    return `<section class="detail supplier-detail" aria-label="本方采购任务详情">
      <div class="detail-head">
        <div>
          <div class="doc-kicker">
            <span class="source-tag">供方任务</span><span class="sep"></span>
            <span>下达于 ${task.dispatchedAt || '2026-12-03 10:20'}</span><span class="sep"></span>
            <span class="detail-kicker-role"><svg class="icon"><use href="#i-lock"/></svg>仅本方数据</span>
          </div>
          <div class="doc-title-line">
            <h1>${task.poId}</h1>
            <span class="doc-status approved">已下达</span>
            <span class="version-pill">供方任务</span>
          </div>
          <p class="doc-subtitle"><span class="text">${task.title}</span><span class="dot"></span><span>${supplier.name}</span></p>
        </div>
        <div class="amount-block">
          <div class="amount-label">本方任务小计</div>
          <div class="amount-value"><span class="currency">¥</span>${plainMoney(task.subtotal)}</div>
          <div class="amount-break ok"><span class="tiny-arrow">含税</span><span>本方采购金额</span></div>
        </div>
      </div>
      <div class="threshold-banner approved">
        <svg class="icon"><use href="#i-check"/></svg>
        <span><b>任务已按供方拆发。</b> 本页仅包含本方明细、到货要求和本方采购价；不含销售价、客户信息与其他供方明细。</span>
        <span class="scope-readonly"><svg class="icon"><use href="#i-eye"/></svg>只读</span>
      </div>
      <div class="detail-body">
        <div class="supplier-facts">
          <div class="supplier-fact"><span>到货仓</span><b>${supplier.warehouse}</b></div>
          <div class="supplier-fact"><span>要求到货</span><b>${supplier.due}</b></div>
          <div class="supplier-fact"><span>任务编号</span><b class="mono">${taskId(task.poId, supplier.key)}</b></div>
        </div>
        <div class="supplier-table">
          <div class="table-head"><div></div><div>商品</div><div>规格</div><div class="num">数量</div><div class="num">含税采购单价</div><div class="num">含税金额</div></div>
          ${supplier.items.map((item, index) => `<div class="line-row">
            <div class="idx">${String(index + 1).padStart(2, '0')}</div>
            <div class="item">${item.name}</div>
            <div class="spec">${item.spec}</div>
            <div class="qty">${item.qty}</div>
            <div class="price">¥${item.price}</div>
            <div class="money">¥${plainMoney(item.amount)}</div>
          </div>`).join('')}
          <div class="order-total"><div class="left"><svg class="icon"><use href="#i-check"/></svg>本方共 <b>${supplier.items.length} 行</b></div><div class="total">本方任务小计 <strong><span class="currency">¥</span>${plainMoney(task.subtotal)}</strong></div></div>
        </div>
        <div class="supplier-summary-card">
          <svg class="icon"><use href="#i-shield"/></svg>
          <div><b>采购审批已完成</b>任务由徐州供应链按供方拆发，仅可查看本方供货明细。</div>
          <div class="right"><strong>${supplier.key}供方</strong><small>本账号数据范围</small></div>
        </div>
      </div>
      <div class="supplier-footer">
        <svg class="icon"><use href="#i-truck"/></svg>
        <div><b>请按 ${supplier.due} 送达 ${supplier.warehouse}。</b> 任务已下达，接单与备货操作不在本次演示范围。</div>
        <span class="scope-lock"><svg class="icon"><use href="#i-lock"/></svg>仅本方可见</span>
      </div>
    </section>`;
  }

  function closeRoleMenu() {
    roleMenuOpen = false;
    const menu = $('#roleMenu');
    if (menu) menu.hidden = true;
    const trigger = $('#roleTrigger');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    $('#roleSwitch')?.classList.remove('open');
  }

  function switchRole(roleKey) {
    if (!USERS[roleKey] || roleKey === state.role) {
      closeRoleMenu();
      return;
    }
    closeModal();
    closeRoleMenu();
    state.role = roleKey;
    state.search = '';
    state.sourceFilter = 'all';
    state.activeTab = 'lines';
    ensureSelection();
    renderAll();
    toast(`已切换为${USERS[roleKey].shortName}`, USERS[roleKey].desc);
  }

  function selectOrder(orderId) {
    const order = findOrder(orderId);
    if (!order) return;
    state.selectedId = orderId;
    state.activeTab = 'lines';
    renderContent();
  }

  function selectTask(taskIdValue) {
    if (!getSupplierTasks().some(task => task.id === taskIdValue)) return;
    state.selectedTaskId = taskIdValue;
    renderContent();
  }

  function switchTab(tab) {
    if (tab !== 'lines' && tab !== 'history') return;
    state.activeTab = tab;
    renderContent();
  }

  function setSourceFilter(filter) {
    state.sourceFilter = filter;
    const filtered = visibleFilteredOrders(getRoleOrders());
    if (filtered.length && !filtered.some(order => order.id === state.selectedId)) {
      state.selectedId = filtered[0].id;
    }
    renderContent();
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[character]));
  }

  function toast(message, detail = '', error = false) {
    const el = $('#toast');
    $('#toastText').textContent = message;
    $('#toastDetail').textContent = detail;
    el.classList.toggle('error', error);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function resetDemo() {
    closeModal();
    closeRoleMenu();
    state = createInitialState();
    processing = false;
    renderAll();
    $('#globalSearch').value = '';
    toast('已恢复初始演示状态', '采购员王珂 · 两张采购单均为待提交');
  }

  /* ── modals ───────────────────────────────────────────── */

  function openModal(content) {
    closeRoleMenu();
    lastFocusedBeforeModal = document.activeElement;
    $('#modalRoot').innerHTML = `<div class="modal-layer">${content}</div>`;
    setTimeout(() => {
      const first = $('#modalRoot').querySelector('textarea, .modal-close, button');
      if (first) first.focus();
    }, 30);
  }

  function closeModal() {
    if (modal) {
      modal = null;
      processing = false;
      $('#modalRoot').innerHTML = '';
      if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
        try { lastFocusedBeforeModal.focus(); } catch (error) { /* noop */ }
      }
      lastFocusedBeforeModal = null;
    }
  }

  function modalShell(icon, iconClass, eyebrow, title, body, footer) {
    return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <div class="modal-head">
        <div class="modal-icon ${iconClass}"><svg class="icon"><use href="#i-${icon}"/></svg></div>
        <div class="modal-title-wrap"><div class="modal-eyebrow">${eyebrow}</div><h2 id="modalTitle">${title}</h2></div>
        <button class="modal-close" data-close-modal aria-label="关闭"><svg class="icon"><use href="#i-x"/></svg></button>
      </div>
      <div class="modal-body">${body}</div>
      <div class="modal-foot">${footer}</div>
    </div>`;
  }

  function flowStepsHTML(steps) {
    return steps.map((step, index) => `${index ? '<span class="arrow">→</span>' : ''}<span class="${index === 0 ? 'now' : ''}">${step}</span>`).join('');
  }

  function routePreviewHTML(over, current) {
    const steps = [current, '周敏 · 主管审核'];
    if (over) steps.push('陈立 · 财务复核');
    steps.push('按供方拆发');
    return `<div class="route-preview"><div class="route-preview-label">确认后流转</div>
      <div class="route-preview-flow">${flowStepsHTML(steps)}</div>
      <p>${over ? '整单含税金额超过 ¥50,000.00，必须由另一名财务人员复核后才能下达。' : '整单含税金额等于 ¥50,000.00，未超过阈值，主管审核通过后直接下达。'}</p>
    </div>`;
  }

  function openSubmitModal(orderId) {
    const order = findOrder(orderId);
    if (!order) return;
    if (state.role !== 'procurement' || (order.status !== 'draft' && order.status !== 'rejected')) {
      toast('当前状态不可提交', '请使用采购员账号处理待提交或已驳回的采购单', true);
      return;
    }
    const over = isOverThreshold(order);
    const isResubmit = order.status === 'rejected';
    const nextVersion = order.version + (isResubmit ? 1 : 0);
    modal = { type: 'submit', orderId: order.id, requireNote: isResubmit };
    const rejection = isResubmit && order.rejection ? order.rejection : null;
    const body = `
      <div class="confirm-amount">
        <div><label>整单含税总额</label><strong>${money(totalOf(order))}</strong></div>
        <span class="mini-flag">${isResubmit ? `重提 · 生成 V${nextVersion}` : `V${nextVersion} · 首次提交`}</span>
      </div>
      ${routePreviewHTML(over, `王珂 · 提交 V${nextVersion}`)}
      ${rejection ? `<div class="rejection-preview"><b>上一版被${rejection.stage === 'finance' ? '财务复核' : '主管审核'}驳回</b>${rejection.reason}${rejection.note ? ` · ${escapeHtml(rejection.note)}` : ''}<div class="r-meta">${rejection.by} · ${rejection.time} · V${rejection.version}</div></div>` : ''}
      <div class="submit-checks">
        <div class="submit-check"><span class="check-dot"><svg class="icon"><use href="#i-check"/></svg></span><span><b>供方准入与供货条件</b> · 资质、合同与起订量有效</span><span class="val">2 / 2 通过</span></div>
        <div class="submit-check"><span class="check-dot"><svg class="icon"><use href="#i-check"/></svg></span><span><b>单据完整性</b> · 商品、数量、到货仓与交期齐全</span><span class="val">${lineCount(order)} 行</span></div>
        <div class="submit-check"><span class="check-dot"><svg class="icon"><use href="#i-check"/></svg></span><span><b>金额与供方拆分</b> · 整单含税 60% / 40%</span><span class="val">${money(totalOf(order))}</span></div>
      </div>
      <div class="field">
        <label>${isResubmit ? '本次修订说明' : '提交备注'} <span class="opt">${isResubmit ? '必填' : '选填'}</span></label>
        <textarea id="submitNote" placeholder="${isResubmit ? '说明针对驳回原因所做的修改或补充，例如：已与供方重新确认交期…' : '可补充提交说明…'}"></textarea>
      </div>
      <div class="modal-warning"><svg class="icon"><use href="#i-shield"/></svg><span>提交后占用未生效额度 <b>${money(totalOf(order))}</b>；获批前供方不可见。重复提交不会重复生成审批或供方任务。</span></div>`;
    const footer = `<button class="btn cancel" data-close-modal>取消</button><button class="btn ${isResubmit ? 'resubmit' : 'submit'}" data-confirm="submit" id="modalConfirm" ${isResubmit ? 'disabled' : ''}>${isResubmit ? `确认重提 V${nextVersion}` : '确认提交'}<svg class="icon"><use href="#i-arrow-right"/></svg></button>`;
    openModal(modalShell('send', '', `采购提交 · ${order.id}`, isResubmit ? '重提采购单新版本？' : '确认提交采购审核？', body, footer));
    syncSubmitConfirm();
  }

  function syncSubmitConfirm() {
    if (!modal || modal.type !== 'submit') return;
    const button = $('#modalConfirm');
    if (!button) return;
    if (modal.requireNote) {
      const note = $('#submitNote')?.value.trim() || '';
      button.disabled = !note || processing;
    }
  }

  function openApproveModal(orderId) {
    const order = findOrder(orderId);
    if (!order) return;
    const stage = state.role === 'supervisor' ? 'supervisor' : state.role === 'finance' ? 'finance' : null;
    if (!stage) {
      toast('当前角色不可审批', '请切换到采购主管或财务复核账号', true);
      return;
    }
    if (stage === 'supervisor' && order.status !== 'pending_supervisor') {
      toast('当前状态不可审核', '仅待主管审核的采购单可执行该操作', true);
      return;
    }
    if (stage === 'finance' && order.status !== 'pending_finance') {
      toast('当前状态不可复核', '仅待财务复核的采购单可执行该操作', true);
      return;
    }
    const over = isOverThreshold(order);
    modal = { type: 'approve', orderId: order.id, stage };
    const stageLabel = stage === 'finance' ? '财务复核' : '主管审核';
    const actor = currentUser();
    const routeSteps = stage === 'finance'
      ? ['陈立 · 复核通过', '按供方拆发']
      : over ? ['周敏 · 主管通过', '陈立 · 财务复核', '按供方拆发'] : ['周敏 · 主管通过', '按供方拆发'];
    const body = `
      <div class="confirm-amount">
        <div><label>整单含税总额</label><strong>${money(totalOf(order))}</strong></div>
        <span class="mini-flag">${over ? `超阈值 ¥${(totalOf(order) - THRESHOLD).toFixed(2)}` : '等于审批阈值'}</span>
      </div>
      <div class="route-preview"><div class="route-preview-label">确认后流转</div>
        <div class="route-preview-flow">${flowStepsHTML(routeSteps)}</div>
        <p>${stage === 'finance' ? '复核通过后立即按 2 家供方拆发本方明细；供方随后可见任务。' : over ? '通过后转交另一名财务人员复核，复核通过前供方不可见。' : '金额未超过阈值，主管通过后直接下达，无需财务复核。'}</p>
      </div>
      <div class="field"><label>审批意见 <span class="opt">选填</span></label><textarea id="approveComment" placeholder="补充本次审核意见…"></textarea></div>
      <div class="modal-warning"><svg class="icon"><use href="#i-shield"/></svg><span>${stage === 'supervisor' ? '申请人王珂与审核人周敏为不同账号，不可自审。' : '本节点由另一名财务人员陈立复核，复核通过后供方任务生成。'} 重复提交或通过均返回原结果，不重复占用额度。</span></div>`;
    const footer = `<button class="btn cancel" data-close-modal>取消</button><button class="btn ${stage === 'finance' ? 'finance' : 'primary'}" data-confirm="approve" id="modalConfirm">${stage === 'finance' ? '复核通过并下达' : over ? '确认通过 · 转财务复核' : '确认通过 · 直接下达'}</button>`;
    openModal(modalShell('check', '', `${stageLabel} · ${order.id}`, stage === 'finance' ? '确认复核通过？' : '确认主管审核通过？', body, footer));
  }

  function openRejectModal(orderId) {
    const order = findOrder(orderId);
    if (!order) return;
    const stage = state.role === 'supervisor' ? 'supervisor' : state.role === 'finance' ? 'finance' : null;
    if (!stage) {
      toast('当前角色不可驳回', '请切换到采购主管或财务复核账号', true);
      return;
    }
    const allowed = stage === 'supervisor' ? order.status === 'pending_supervisor' : order.status === 'pending_finance';
    if (!allowed) {
      toast('当前状态不可驳回', '该采购单已不在当前审批节点', true);
      return;
    }
    modal = { type: 'reject', orderId: order.id, stage, reason: '' };
    const stageLabel = stage === 'finance' ? '财务复核' : '主管审核';
    const body = `
      <div class="confirm-amount">
        <div><label>整单含税总额</label><strong>${money(totalOf(order))}</strong></div>
        <span class="mini-flag">${order.id} · V${order.version}</span>
      </div>
      <div class="field">
        <label>驳回原因 <span class="opt" style="color:#a15a4e">必填</span></label>
        <div class="reason-grid" id="reasonGrid">
          ${REJECT_REASONS.map(reason => `<button class="reason-chip" data-reason="${reason}">${reason}</button>`).join('')}
        </div>
      </div>
      <div class="field"><label>补充说明 <span class="opt">选填</span></label><textarea id="rejectNote" placeholder="填写需要采购员修改或补充的内容…"></textarea></div>
      <div class="modal-warning danger"><svg class="icon"><use href="#i-alert"/></svg><span>驳回将记录原因、操作人与时间，并释放未生效额度 <b>${money(totalOf(order))}</b>。采购员修改后以新版本重提，重新进入主管审核；金额超过阈值时仍须财务复核。供方始终不可见本单。</span></div>`;
    const footer = `<button class="btn cancel" data-close-modal>取消</button><button class="btn danger" data-confirm="reject" id="modalConfirm" disabled>确认驳回</button>`;
    openModal(modalShell('x', 'reject', `${stageLabel} · ${order.id}`, '确认驳回采购单？', body, footer));
  }

  function openRulesModal() {
    const body = `<ul class="rules-list">
      <li><span class="idx">1</span><span>审批按<strong>整单含税总额</strong>判断，包含本单全部供方与商品行，不按单家供方拆分。</span></li>
      <li><span class="idx">2</span><span>整单含税金额<strong>等于 ¥50,000.00</strong>：仅需采购主管审核，通过后直接按供方拆发。</span></li>
      <li><span class="idx">3</span><span>整单含税金额<strong>超过 ¥50,000.00</strong>：主管通过后，须由<strong>另一名财务人员</strong>复核，复核通过后再拆发。</span></li>
      <li><span class="idx">4</span><span>驳回须记录原因、操作人与时间，并释放未生效额度；重提生成新版本，按新合计重新判断审批级次。</span></li>
      <li><span class="idx">5</span><span>获批前供方不可见任务；获批后按供方、到货仓与要求交期拆发本方明细。</span></li>
    </ul>
    <div class="rule-callout">两张演示单刻意压在临界点：CG-001 恰好 ¥50,000.00，CG-002 为 ¥50,000.01，只差 1 分钱，流转路径不同。</div>`;
    openModal(modalShell('shield', 'rules', '采购审批规则', '50,000.00 是分界线', body, '<button class="btn cancel" data-close-modal>关闭</button>'));
  }

  function openGuideModal() {
    const body = `<div class="demo-guide">
      <div class="demo-step"><span class="num">01</span><div><h4>采购员提交</h4><p>当前起点是王珂的两张草稿单，整单含税分别为 <b>¥50,000.00</b> 与 <b>¥50,000.01</b>。任选一张提交；CG-002 超过阈值，提交后主管通过仍须财务复核。</p></div></div>
      <div class="demo-step"><span class="num">02</span><div><h4>主管审核</h4><p>切换到周敏。CG-001 通过后直接下达；CG-002 通过后进入财务复核。也可驳回并留下原因。</p></div></div>
      <div class="demo-step"><span class="num">03</span><div><h4>财务复核</h4><p>切换到陈立，仅 CG-002 会出现。复核通过后采购下达；复核驳回则退回采购员重提。</p></div></div>
      <div class="demo-step"><span class="num">04</span><div><h4>供方查看本方任务</h4><p>切换到甲供方或乙供方，获批前为空，获批后只看到本方明细与采购价，不显示其他供方或销售价。</p></div></div>
      <div class="demo-step"><span class="num">05</span><div><h4>驳回重提</h4><p>采购员在已驳回的采购单上“修改并重提”，生成 V2 并重新走主管审核；整单金额仍为演示锁定值，财务加签要求按该金额重新判断。</p></div></div>
    </div>
    <div class="demo-rule-note">角色切换不会重置流程；右上角“重置演示”可随时回到采购员待提交的初始状态。页面为离线演示数据。</div>`;
    openModal(modalShell('list', 'rules', '演示说明', '从提交到供方任务', body, '<button class="btn primary" data-close-modal>开始演示</button>'));
  }

  function requireModalState(type) {
    if (!modal || modal.type !== type || processing) return null;
    const order = findOrder(modal.orderId);
    return order ? { order, modal } : null;
  }

  function performSubmit() {
    const context = requireModalState('submit');
    if (!context) return;
    const { order, modal: currentModal } = context;
    if (state.role !== 'procurement' || (order.status !== 'draft' && order.status !== 'rejected')) {
      toast('当前状态不可提交', '请刷新后重试', true);
      closeModal();
      return;
    }
    const note = ($('#submitNote')?.value || '').trim();
    if (currentModal.requireNote && !note) {
      toast('请填写修订说明', '重提必须说明针对驳回原因的修改', true);
      return;
    }
    processing = true;
    const button = $('#modalConfirm');
    if (button) { button.disabled = true; button.textContent = '提交中…'; }
    const wasRejected = order.status === 'rejected';
    const newVersion = order.version + (wasRejected ? 1 : 0);
    const previousRejection = order.rejection;
    const time = tick(wasRejected ? 5 : 4);
    order.version = newVersion;
    order.status = 'pending_supervisor';
    order.submittedAt = time;
    order.submittedBy = '王珂';
    order.approvedAt = null;
    order.supervisorApprovedAt = null;
    order.financeApprovedAt = null;
    order.financeReached = false;
    if (!wasRejected) order.rejection = null;
    order.logs.push({
      time,
      actor: '王珂',
      role: '采购员',
      action: wasRejected ? '重提采购单' : '提交采购审核',
      version: newVersion,
      note: `整单含税 ${money(totalOf(order))}${note ? '；' + note : ''}${previousRejection ? `；上一版驳回原因：${previousRejection.reason}` : ''}`
    });
    processing = false;
    closeModal();
    state.activeTab = 'lines';
    renderAll();
    toast(wasRejected ? `已重提 · V${newVersion}` : '采购单已提交', isOverThreshold(order)
      ? '整单超过 ¥50,000.00；主管通过后还需财务复核'
      : '整单等于 ¥50,000.00；主管通过后直接下达');
  }

  function performApprove() {
    const context = requireModalState('approve');
    if (!context) return;
    const { order, modal: currentModal } = context;
    const stage = currentModal.stage;
    if (stage === 'supervisor' && (state.role !== 'supervisor' || order.status !== 'pending_supervisor')) {
      toast('当前状态不可审核', '该采购单已离开主管审核节点', true);
      closeModal();
      return;
    }
    if (stage === 'finance' && (state.role !== 'finance' || order.status !== 'pending_finance')) {
      toast('当前状态不可复核', '该采购单已离开财务复核节点', true);
      closeModal();
      return;
    }
    const comment = ($('#approveComment')?.value || '').trim();
    processing = true;
    const button = $('#modalConfirm');
    if (button) { button.disabled = true; button.textContent = '处理中…'; }
    const time = tick(5);
    const over = isOverThreshold(order);
    if (stage === 'supervisor') {
      order.supervisorApprovedAt = time;
      if (over) {
        order.status = 'pending_finance';
        order.financeReached = true;
        order.logs.push({
          time, actor: '周敏', role: '采购主管', action: '主管审核通过 · 转财务复核', version: order.version,
          note: `整单含税 ${money(totalOf(order))}${comment ? '；意见：' + comment : ''}`
        });
      } else {
        order.status = 'approved';
        order.approvedAt = time;
        order.logs.push({
          time, actor: '周敏', role: '采购主管', action: '主管审核通过 · 直接下达', version: order.version,
          note: `整单含税 ${money(totalOf(order))}；未超过阈值，按供方拆发${comment ? '；意见：' + comment : ''}`
        });
      }
    } else {
      order.status = 'approved';
      order.financeApprovedAt = time;
      order.approvedAt = time;
      order.logs.push({
        time, actor: '陈立', role: '财务复核', action: '财务复核通过 · 采购下达', version: order.version,
        note: `整单含税 ${money(totalOf(order))}；另一名财务人员复核通过，按供方拆发${comment ? '；意见：' + comment : ''}`
      });
    }
    processing = false;
    closeModal();
    state.activeTab = 'lines';
    renderAll();
    if (stage === 'supervisor' && over) {
      toast('已转财务复核', '财务陈立处理前，供方仍不可见任务');
    } else if (stage === 'supervisor') {
      toast('采购单已下达', '已按 2 家供方拆发本方任务');
    } else {
      toast('财务复核通过 · 已下达', '已按 2 家供方拆发本方任务');
    }
  }

  function performReject() {
    const context = requireModalState('reject');
    if (!context) return;
    const { order, modal: currentModal } = context;
    const stage = currentModal.stage;
    if (stage === 'supervisor' && (state.role !== 'supervisor' || order.status !== 'pending_supervisor')) {
      toast('当前状态不可驳回', '该采购单已离开主管审核节点', true);
      closeModal();
      return;
    }
    if (stage === 'finance' && (state.role !== 'finance' || order.status !== 'pending_finance')) {
      toast('当前状态不可驳回', '该采购单已离开财务复核节点', true);
      closeModal();
      return;
    }
    if (!currentModal.reason) {
      toast('请选择驳回原因', '驳回必须留下可追溯的原因', true);
      return;
    }
    const note = ($('#rejectNote')?.value || '').trim();
    processing = true;
    const button = $('#modalConfirm');
    if (button) { button.disabled = true; button.textContent = '处理中…'; }
    const time = tick(4);
    const actor = stage === 'finance' ? '陈立' : '周敏';
    const roleLabel = stage === 'finance' ? '财务复核' : '采购主管';
    order.status = 'rejected';
    order.rejection = {
      stage,
      version: order.version,
      by: actor,
      roleLabel,
      time,
      reason: currentModal.reason,
      note
    };
    order.approvedAt = null;
    order.logs.push({
      time,
      actor,
      role: roleLabel,
      action: stage === 'finance' ? '财务复核驳回' : '主管审核驳回',
      version: order.version,
      note: `原因：${currentModal.reason}${note ? '；补充：' + note : ''}；释放未生效额度 ${money(totalOf(order))}`
    });
    processing = false;
    closeModal();
    state.activeTab = 'lines';
    renderAll();
    toast(stage === 'finance' ? '财务复核已驳回' : '主管审核已驳回', `原因已留痕，未生效额度 ${money(totalOf(order))} 已释放`);
  }

  function selectReason(reason) {
    if (!modal || modal.type !== 'reject') return;
    modal.reason = reason;
    $$('.reason-chip').forEach(button => button.classList.toggle('selected', button.dataset.reason === reason));
    const confirm = $('#modalConfirm');
    if (confirm) confirm.disabled = false;
  }

  /* ── interactions ─────────────────────────────────────── */

  document.addEventListener('click', event => {
    if (event.target.closest('#roleTrigger')) {
      roleMenuOpen = !roleMenuOpen;
      renderTopbar();
      return;
    }
    const roleOption = event.target.closest('[data-switch-role]');
    if (roleOption) {
      switchRole(roleOption.dataset.switchRole);
      return;
    }
    if (!event.target.closest('#roleSwitch')) closeRoleMenu();

    if (event.target.classList.contains('modal-layer')) {
      closeModal();
      return;
    }
    if (event.target.closest('[data-close-modal]')) {
      closeModal();
      return;
    }
    const reason = event.target.closest('[data-reason]');
    if (reason) {
      selectReason(reason.dataset.reason);
      return;
    }
    const confirm = event.target.closest('[data-confirm]');
    if (confirm) {
      if (processing) return;
      if (confirm.dataset.confirm === 'submit') performSubmit();
      else if (confirm.dataset.confirm === 'approve') performApprove();
      else if (confirm.dataset.confirm === 'reject') performReject();
      return;
    }

    const filter = event.target.closest('[data-filter]');
    if (filter) {
      setSourceFilter(filter.dataset.filter);
      return;
    }
    const order = event.target.closest('[data-order]');
    if (order) {
      selectOrder(order.dataset.order);
      return;
    }
    const task = event.target.closest('[data-task]');
    if (task) {
      selectTask(task.dataset.task);
      return;
    }
    const tab = event.target.closest('[data-tab]');
    if (tab) {
      switchTab(tab.dataset.tab);
      return;
    }
    const nav = event.target.closest('[data-nav]');
    if (nav) {
      toast('本次演示仅开放采购审批与供方任务', '其他导航保留在生产系统中，不在本轮验收范围');
      return;
    }
    const action = event.target.closest('[data-action]');
    if (!action) return;
    const actionName = action.dataset.action;
    if (actionName === 'reset') resetDemo();
    else if (actionName === 'rules') openRulesModal();
    else if (actionName === 'guide') openGuideModal();
    else if (actionName === 'notification') toast('暂无新的待办消息', '可在右下角通过角色视图查看各节点');
    else if (actionName === 'submit') openSubmitModal(state.selectedId);
    else if (actionName === 'resubmit') openSubmitModal(state.selectedId);
    else if (actionName === 'approve') openApproveModal(state.selectedId);
    else if (actionName === 'reject') openRejectModal(state.selectedId);
    else if (actionName === 'clear-search') {
      state.search = '';
      $('#globalSearch').value = '';
      renderContent();
    } else if (actionName === 'clear-filter') {
      state.sourceFilter = 'all';
      renderContent();
    }
  });

  document.addEventListener('input', event => {
    if (event.target.id === 'submitNote') {
      if (!modal || modal.type !== 'submit') return;
      if (modal.requireNote) {
        const button = $('#modalConfirm');
        if (button) button.disabled = !event.target.value.trim() || processing;
      }
    }
  });

  $('#globalSearch').addEventListener('input', event => {
    state.search = event.target.value;
    if (isSupplierRole()) {
      const tasks = visibleFilteredTasks(getSupplierTasks());
      if (tasks.length && !tasks.some(task => task.id === state.selectedTaskId)) {
        state.selectedTaskId = tasks[0].id;
      }
    } else {
      const orders = visibleFilteredOrders(getRoleOrders());
      if (orders.length && !orders.some(order => order.id === state.selectedId)) {
        state.selectedId = orders[0].id;
      }
    }
    renderContent();
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (modal) {
        closeModal();
      } else if (roleMenuOpen) {
        closeRoleMenu();
      }
    }
  });

  document.addEventListener('mousedown', event => {
    if (roleMenuOpen && !event.target.closest('#roleSwitch')) closeRoleMenu();
  });

  state = createInitialState();
  renderAll();
  document.body.dataset.demoReady = 'true';
})();
