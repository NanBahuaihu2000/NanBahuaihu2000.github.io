/* AC-023-04：离线演示数据与审批规则。金额以分保存，数量采用样例商品的整包装单位。 */
const Model = (() => {
  const people = Object.freeze({
    buyer: Object.freeze({ id: 'buyer', name: '吴桐', role: 'buyer' }),
    supervisor: Object.freeze({ id: 'supervisor', name: '林珂', role: 'supervisor' }),
    finance: Object.freeze({ id: 'finance', name: '沈晴', role: 'finance' }),
    supplierA: Object.freeze({ id: 'supplierA', name: '周宁', role: 'supplier', supplier: '甲供方' }),
    supplierB: Object.freeze({ id: 'supplierB', name: '许悦', role: 'supplier', supplier: '乙供方' })
  });
  const limitCents = 5000000;
  const warehouse = '徐州中心仓';
  const delivery = '2026-12-05';
  const systemName = '系统 · 自动缺口采购';
  const names = { buyer: '采购员', supervisor: '采购主管', finance: '财务' };

  function personFor(person) {
    const account = person && Object.hasOwn(people, person.id) && people[person.id];
    return account && account.role === person.role ? account : null;
  }
  function total(rows) {
    return rows.reduce((sum, row) => sum + row.quantity * row.unitCents, 0);
  }
  function snapshotRows(rows) {
    return Object.freeze(rows.map(row => Object.freeze({ ...row })));
  }
  function makeRow(id, name, spec, supplier, quantity, unit, unitCents, gap) {
    return {
      id, name, spec, supplier, quantity, unit, unitCents, warehouse, delivery,
      sourceLine: gap ? 'XS-016 / ' + id : null,
      gapAvailable: gap ? quantity : null,
      heldQuantity: 0,
      minimum: 1, quoteLimit: gap ? quantity : null,
      quoteValid: true, qualified: true, earliestDelivery: delivery
    };
  }
  function setHold(order, reserve) {
    for (const row of order.rows) {
      row.heldQuantity = reserve && row.sourceLine ? row.quantity : 0;
    }
  }
  function makeOrder(gap) {
    const source = gap ? '自动缺口采购' : '手动补库采购';
    const rows = [
      makeRow('01', '东北粳米', '10 kg / 袋', '甲供方', 600, '袋', 5000, gap),
      makeRow('02', '一级大豆油', '5 L / 桶', '乙供方', gap ? 250 : 240, '桶', 8000, gap)
    ];
    if (!gap) rows.push(makeRow('03', '高筋小麦粉', '25 kg / 袋', '乙供方', 9, '袋', 8889, false));
    return {
      id: gap ? 'CG-001' : 'CG-002', source, version: 1,
      state: 'draft', applicantId: gap ? 'system' : 'buyer',
      submittedAt: '', warehouse, delivery, rows, events: [], versions: [], note: '',
      rejectedAtStage: '', supervisorId: '', financeId: ''
    };
  }
  function create(mode = 'review') {
    const store = { orders: [makeOrder(true), makeOrder(false)], tasks: [], receipts: new Map(), minute: 555 };
    if (mode !== 'start') {
      for (const order of store.orders) {
        store.minute = order.id === 'CG-001' ? 555 : 581;
        run(store, { orderId: order.id, version: 1, stage: 'draft', action: 'submit' }, people.buyer);
      }
    }
    return store;
  }
  function eventTime(store) {
    store.minute += 1;
    const time = new Date(Date.UTC(2026, 11, 3, 0, store.minute));
    return time.toISOString().slice(0, 16).replace('T', ' ');
  }
  function allowed(order, person) {
    const account = personFor(person);
    if (!account || !order) return [];
    if (account.role === 'buyer') {
      if (order.state === 'draft') return ['submit'];
      if (order.state === 'rejected') return ['resubmit'];
    }
    if (account.id === order.applicantId) return [];
    if (order.state === 'pending' && account.role === 'supervisor') return ['approve', 'reject'];
    if (order.state === 'finance' && account.role === 'finance' && order.supervisorId && account.id !== order.supervisorId) {
      return ['approve', 'reject'];
    }
    return [];
  }
  function invalidSupply(rows) {
    for (const row of rows) {
      if (!Number.isSafeInteger(row.quantity) || row.quantity <= 0) return row.name + '的采购数量须为正整数。';
      if (row.quantity < row.minimum) return row.name + '未满足起订量。';
      if (row.quoteLimit !== null && row.quantity > row.quoteLimit) return row.name + '超出报价可供额度。';
      if (row.sourceLine && row.quantity > row.gapAvailable) return row.name + '超出未采购缺口余额。';
      if (!row.quoteValid || !Number.isSafeInteger(row.unitCents) || row.unitCents <= 0) return row.name + '的报价已失效。';
      if (!row.qualified) return row.name + '的供方资格已失效。';
      if (!row.delivery || row.delivery < row.earliestDelivery) return row.name + '的交期不满足供货条件。';
    }
    if (!rows.length || !Number.isSafeInteger(total(rows))) return '采购明细金额无效。';
    return '';
  }
  function emit(order, who, time, title, detail) {
    order.events.push({ title, who, time, version: order.version, detail });
  }
  function reject(order, who, time, reason) {
    const stage = order.state;
    order.versions.push(Object.freeze({
      version: order.version, rows: snapshotRows(order.rows), totalCents: total(order.rows),
      note: order.note, warehouse: order.warehouse, delivery: order.delivery, submittedAt: order.submittedAt,
      reason, who, time, stage
    }));
    order.rejectedAtStage = stage;
    order.state = 'rejected';
    const released = order.rows.some(row => row.heldQuantity > 0);
    setHold(order, false);
    const title = stage === 'finance' ? '财务驳回' : '主管驳回';
    emit(order, who, time, title, reason + (released ? '；原版待审报价额度及缺口占用已释放。' : '；原版已归档。'));
  }
  function issue(store, order, who, time) {
    const groups = new Map();
    for (const row of order.rows) {
      const key = JSON.stringify([row.supplier, row.warehouse, row.delivery]);
      if (!groups.has(key)) groups.set(key, []);
      // 供方任务只取交付所需字段，避免带出内部销售来源、缺口余额与审批记录。
      const { id, name, spec, supplier, quantity, unit, unitCents, warehouse, delivery } = row;
      groups.get(key).push({ id, name, spec, supplier, quantity, unit, unitCents, warehouse, delivery });
    }
    for (const rows of groups.values()) {
      const { supplier, warehouse, delivery } = rows[0];
      store.tasks.push(Object.freeze({
        id: 'RW-' + String(store.tasks.length + 1).padStart(3, '0'), orderId: order.id,
        version: order.version, supplier, warehouse, delivery, rows: snapshotRows(rows)
      }));
    }
    order.state = 'issued';
    setHold(order, false);
    emit(order, who, time, '已下达供方任务', '逐行复核通过，已按供方、到货仓与交货时间拆发 ' + groups.size + ' 个任务。');
  }
  function tasksFor(store, person) {
    const account = personFor(person);
    if (account?.role !== 'supplier') return [];
    return store.tasks.filter(task => task.supplier === account.supplier);
  }
  function run(store, command, person) {
    const account = personFor(person);
    if (!account || account.role === 'supplier') return { ok: false, message: '当前身份无权办理采购审批。' };
    const { orderId, stage, version, action } = command;
    const order = store.orders.find(item => item.id === orderId);
    if (!order) return { ok: false, message: '采购单不存在。' };
    const receiptKey = JSON.stringify([orderId, version, stage, action, account.id]);
    const signature = JSON.stringify([command.quantities ?? null, command.note ?? null, command.reason ?? null]);
    const prior = store.receipts.get(receiptKey);
    if (prior) {
      if (prior.signature !== signature) return { ok: false, message: '原操作已经办理，请按最新版本操作。' };
      return { ...prior.result, repeated: true };
    }
    if (version !== order.version || stage !== order.state) return { ok: false, message: '采购单版本或审批环节已变化。' };
    if (!allowed(order, account).includes(action)) return { ok: false, message: '当前账号无权办理此环节。' };
    const who = names[account.role] + ' · ' + account.name;
    let message;
    if (action === 'submit' || action === 'resubmit') {
      let rows = order.rows;
      if (command.quantities !== undefined) {
        if (!Array.isArray(command.quantities) || command.quantities.length !== rows.length) return { ok: false, message: '请核对所有采购行数量。' };
        rows = rows.map((row, index) => ({ ...row, quantity: command.quantities[index] }));
      }
      const invalid = invalidSupply(rows);
      if (invalid) return { ok: false, message: invalid };
      if (command.note !== undefined && typeof command.note !== 'string') return { ok: false, message: '请核对采购备注。' };
      const time = eventTime(store);
      const auto = action === 'submit' && Boolean(rows[0].sourceLine);
      if (action === 'resubmit') order.version += 1;
      order.rows = rows;
      order.note = command.note?.trim() ?? order.note;
      order.applicantId = auto ? 'system' : account.id;
      order.submittedAt = time;
      order.state = 'pending';
      order.rejectedAtStage = '';
      order.supervisorId = '';
      order.financeId = '';
      setHold(order, true);
      message = 'V' + order.version + ' 已提交采购主管审核。';
      emit(order, auto ? systemName : who, time, action === 'resubmit' ? '新版本重提' : auto ? '自动提交采购' : '提交采购单', message);
    } else if (action === 'reject') {
      const reason = typeof command.reason === 'string' ? command.reason.trim() : '';
      if (!reason) return { ok: false, message: '请填写驳回原因。' };
      reject(order, who, eventTime(store), reason);
      message = '已驳回并归档原版本。';
    } else {
      const time = eventTime(store);
      const supervisorPass = stage === 'pending';
      if (supervisorPass && total(order.rows) > limitCents) {
        order.supervisorId = account.id;
        order.state = 'finance';
        message = '主管审核通过，等待另一名财务人员复核。';
        emit(order, who, time, '主管审核通过', message);
      } else {
        const invalid = invalidSupply(order.rows);
        if (invalid) {
          reject(order, who, time, invalid);
          message = invalid + '整单已退回采购员。';
        } else {
          if (supervisorPass) order.supervisorId = account.id;
          else order.financeId = account.id;
          emit(order, who, time, supervisorPass ? '主管审核通过' : '财务复核通过', '整单达到下达条件。');
          issue(store, order, who, time);
          message = '已按各供方明细下达任务。';
        }
      }
    }
    const result = { ok: true, message };
    store.receipts.set(receiptKey, { signature, result });
    return { ...result, repeated: false };
  }
  return Object.freeze({ people, limitCents, create, allowed, run, total, tasksFor });
})();
