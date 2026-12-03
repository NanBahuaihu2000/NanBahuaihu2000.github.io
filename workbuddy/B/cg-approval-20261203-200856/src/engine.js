/* 采购单审核 · 共用交互引擎（三方向初稿与正式版共用，内联进单文件 HTML）
 * 数据来自 REQ-023 / AC-023-04 的固定演示单；不做任何持久化，刷新即恢复初始数据。 */
(function () {
  'use strict';

  var THRESHOLD = 50000.00;

  function makeOrder(id, oilPrice, oilAmount, total) {
    return {
      id: id,
      source: '手动补库存',
      salesOrder: '无（补库存不设销售单）',
      applicant: '采购员（李文静）',
      approver: '采购主管（周建国）',
      finance: '财务（陈慧敏）',
      submitTime: '2026-12-03 09:12',
      arrivalTime: '2026-12-08',
      warehouse: '徐州总仓',
      note: '两家供应商资格、报价、交期均有效；到货仓均为徐州总仓。',
      lines: [
        { no: 1, supplier: '甲粮油供应商', product: '大米', spec: '25 公斤/袋', qty: 200, unit: '袋', price: '120.00', amount: '24,000.00', valid: '有效' },
        { no: 2, supplier: '乙粮油供应商', product: '食用油', spec: '5 升×4 桶/箱', qty: 100, unit: '箱', price: oilPrice, amount: oilAmount, valid: '有效' }
      ],
      total: total
    };
  }

  var ORDERS = {
    'CG-001': makeOrder('CG-001', '260.00', '26,000.00', 50000.00),
    'CG-002': makeOrder('CG-002', '260.01', '26,001.00', 50001.00)
  };
  var IDS = ['CG-001', 'CG-002'];

  var state = {};
  IDS.forEach(function (id) { state[id] = { status: '待采购主管审核', result: null, records: [] }; });
  var current = 'CG-001';

  function money(n) {
    return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function nowText() {
    var d = new Date();
    function p(x) { return (x < 10 ? '0' : '') + x; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function destination(o) { return o.total <= THRESHOLD ? '已下达' : '待财务复核'; }
  function relation(o) { return o.total <= THRESHOLD ? '未超过' : '超过'; }
  function compareText(o) {
    return money(o.total) + ' 元 ' + (o.total <= THRESHOLD ? '≤' : '>') + ' ' + money(THRESHOLD) + ' 元';
  }
  function destinationNote(o) {
    if (o.total <= THRESHOLD) {
      return '整单含税总额未超过 50,000 元，按 AC-023-04 仅需采购主管审核；主管批准后直接「已下达」，再按两家供应商明细拆发至徐州总仓。';
    }
    return '整单含税总额超过 50,000 元，按 AC-023-04 须由另一名财务人员（' + o.finance + '）加签复核；主管批准后仅为「待财务复核」，供方此时仍不可见任务，财务通过后才下达。';
  }

  function bind(name, value) {
    document.querySelectorAll('[data-bind="' + name + '"]').forEach(function (el) { el.textContent = value; });
  }
  function setWhen() {
    var o = ORDERS[current], s = state[current];
    document.querySelectorAll('[data-when]').forEach(function (el) {
      var w = el.getAttribute('data-when'), show = false;
      if (w === 'pending') show = !s.result;
      else if (w === 'decided') show = !!s.result;
      else if (w === 'under') show = o.total <= THRESHOLD;
      else if (w === 'over') show = o.total > THRESHOLD;
      else if (w === 'rejected') show = !!s.result && s.result.action === 'reject';
      else if (w === 'approved') show = !!s.result && s.result.action === 'approve';
      else if (w === 'finance-result') show = !!s.result && s.result.destination === '待财务复核';
      el.hidden = !show;
    });
  }

  function renderLines(o) {
    var tpl = document.getElementById('line-tpl');
    var host = document.querySelector('[data-bind="lines"]');
    if (!tpl || !host) return;
    host.innerHTML = '';
    o.lines.forEach(function (l) {
      var html = tpl.innerHTML.replace(/\{\{(\w+)\}\}/g, function (m, k) {
        return l[k] === undefined ? '' : String(l[k]);
      });
      host.insertAdjacentHTML('beforeend', html);
    });
  }

  function announce(text) {
    var live = document.getElementById('live');
    if (live) {
      live.textContent = '';
      void live.offsetWidth;           // 强制回流，保证重复文案也会被朗读
      live.textContent = text;
    }
    bind('status-hint', text);
  }

  function render() {
    var o = ORDERS[current], s = state[current], dest = destination(o);
    document.documentElement.setAttribute('data-order', current);
    document.documentElement.setAttribute('data-over', o.total > THRESHOLD ? 'yes' : 'no');
    document.documentElement.setAttribute('data-decided', s.result ? 'yes' : 'no');

    bind('order-id', o.id);
    bind('source', o.source);
    bind('sales-order', o.salesOrder);
    bind('applicant', o.applicant);
    bind('approver', o.approver);
    bind('finance', o.finance);
    bind('finance-name', o.finance);
    bind('submit-time', o.submitTime);
    bind('arrival-time', o.arrivalTime);
    bind('warehouse', o.warehouse);
    bind('note', o.note);
    bind('total', '¥' + money(o.total));
    bind('total-plain', money(o.total));
    bind('threshold-plain', money(THRESHOLD));
    bind('compare', compareText(o));
    bind('relation', relation(o));
    bind('destination', dest);
    bind('destination-note', destinationNote(o));
    bind('amount-sum', o.lines[0].amount + ' + ' + o.lines[1].amount + ' = ' + money(o.total));
    bind('line-count', String(o.lines.length));
    bind('status', s.status);
    bind('record-count', String(s.records.length));
    document.querySelectorAll('[data-bind-status-for]').forEach(function (el) {
      el.textContent = state[el.getAttribute('data-bind-status-for')].status;
    });

    var orderPanel = document.getElementById('order-panel');
    if (orderPanel) orderPanel.setAttribute('aria-labelledby', 'tab-' + current);

    document.querySelectorAll('[role="tab"]').forEach(function (t) {
      var active = t.getAttribute('data-order') === current;
      t.setAttribute('aria-selected', active ? 'true' : 'false');
      t.setAttribute('tabindex', active ? '0' : '-1');
      t.classList.toggle('is-active', active);
    });
    document.querySelectorAll('[data-active-for]').forEach(function (el) {
      el.classList.toggle('is-active', el.getAttribute('data-active-for') === current);
    });

    if (s.result) {
      var r = s.result;
      bind('result-action', r.action === 'approve' ? '批准' : '驳回');
      bind('result-destination', r.destination);
      bind('result-reason', r.reason ? r.reason : '（批准无需填写原因）');
      bind('result-operator', r.operator);
      bind('result-time', r.time);
      bind('result-note', r.action === 'approve'
        ? (r.destination === '已下达' ? '主管批准后已直接下达，按两家供应商明细拆发。' : '主管批准完成，等待另一名财务人员复核；尚未下达。')
        : '驳回已留原因、操作人、时间与原版，未生效额度已释放。');
      document.querySelectorAll('[data-action="approve"], [data-action="reject"], [data-action="submit-reject"]').forEach(function (b) { b.disabled = true; });
    } else {
      document.querySelectorAll('[data-action="approve"], [data-action="reject"], [data-action="submit-reject"]').forEach(function (b) { b.disabled = false; });
    }

    renderLines(o);
    setWhen();
    var panel = document.getElementById('reject-panel');
    if (panel && !s.result) { /* 保持用户已展开的状态 */ }
  }

  function switchTo(id) {
    if (!ORDERS[id]) return;
    current = id;
    var panel = document.getElementById('reject-panel');
    if (panel) panel.hidden = true;
    var err = document.getElementById('reason-error');
    if (err) { err.hidden = true; err.textContent = ''; }
    var reason = document.getElementById('reason');
    if (reason) { reason.value = ''; reason.removeAttribute('aria-invalid'); }
    render();
    announce('已切换到采购单 ' + id + '，当前状态：' + state[id].status + '。');
  }

  function decide(action, reason) {
    var s = state[current];
    if (s.result) {
      announce('该单已有审批结果（' + s.result.destination + '），重复操作未产生第二次审批结果。');
      return;
    }
    var o = ORDERS[current];
    var dest = action === 'approve' ? destination(o) : '已驳回';
    var r = {
      action: action, destination: dest, reason: reason || null,
      operator: o.approver, time: nowText(), seq: 1
    };
    s.status = dest;
    s.result = r;
    s.records.push(r);
    var rp = document.getElementById('reject-panel');
    if (rp) rp.hidden = true;
    render();
    var heading = document.getElementById('result-heading');
    if (heading) { heading.focus(); }
    if (action === 'approve') {
      announce('审批完成：' + o.id + ' 已批准，状态「' + dest + '」。' + (dest === '待财务复核' ? '须由另一名财务人员 ' + o.finance + ' 接手复核。' : '已直接下达。'));
    } else {
      announce('审批完成：' + o.id + ' 已驳回，原因已记录且可查。');
    }
  }

  function submitReject() {
    var reason = document.getElementById('reason');
    var err = document.getElementById('reason-error');
    var val = reason ? reason.value.trim() : '';
    if (!val) {
      if (err) {
        err.hidden = false;
        err.textContent = '驳回原因不能为空。请填写原因后再提交；本次提交已被拦截，采购单状态未改变。';
      }
      if (reason) { reason.setAttribute('aria-invalid', 'true'); reason.focus(); }
      announce('驳回被拦截：驳回原因不能为空，采购单状态未改变。');
      return;
    }
    if (err) { err.hidden = true; err.textContent = ''; }
    if (reason) reason.removeAttribute('aria-invalid');
    decide('reject', val);
  }

  function init() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-action]');
      if (!el) return;
      if (el.disabled) {
        var s0 = state[current];
        if (s0.result) announce('该单已有审批结果（' + s0.result.destination + '），重复操作不产生第二次审批结果。');
        return;
      }
      var a = el.getAttribute('data-action');
      if (a === 'switch') switchTo(el.getAttribute('data-order'));
      else if (a === 'approve') decide('approve');
      else if (a === 'reject') {
        var panel = document.getElementById('reject-panel');
        if (panel) {
          panel.hidden = false;
          var r = document.getElementById('reason');
          if (r) r.focus();
          announce('已展开驳回原因填写，原因必填。');
        }
      } else if (a === 'submit-reject') submitReject();
      else if (a === 'cancel-reject') {
        var p = document.getElementById('reject-panel');
        if (p) p.hidden = true;
        var er = document.getElementById('reason-error');
        if (er) { er.hidden = true; er.textContent = ''; }
        announce('已取消驳回，采购单状态未改变。');
      }
    });

    var tablist = document.querySelector('[role="tablist"]');
    if (tablist) tablist.addEventListener('keydown', function (e) {
      var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
      var i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      var n = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); tabs[n].focus(); tabs[n].click(); }
    });

    var reason = document.getElementById('reason');
    if (reason) reason.addEventListener('input', function () {
      var err = document.getElementById('reason-error');
      if (err && !err.hidden && reason.value.trim()) {
        err.hidden = true; err.textContent = '';
        reason.removeAttribute('aria-invalid');
      }
    });

    /* 不做 localStorage / sessionStorage：刷新恢复初始演示数据 */
    render();
    bind('status-hint', '当前：' + ORDERS[current].id + ' 待采购主管审核，尚未作出审批决定。');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
