'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const HTML = path.join(ROOT, 'index.html');
const SHOTS = path.join(ROOT, 'screenshots');
const FILE_URL = 'file://' + HTML;

const CANDIDATES = [
  '/Users/Geoffrey/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
const executablePath = CANDIDATES.find(p => fs.existsSync(p));
if (!executablePath) throw new Error('未找到可用的 Chromium/Chrome 可执行文件');

const report = {
  html: HTML,
  browserExecutable: executablePath,
  generatedAt: new Date().toISOString(),
  fourTests: {},
  extraChecks: {},
  contrast: {},
  screenshots: [],
  consoleErrors: [],
  externalRequests: [],
  failures: []
};

function assert(cond, label, detail) {
  report.failures.push({ label, detail, pass: !!cond });
  if (!cond) console.log('  [FAIL] ' + label + ' :: ' + JSON.stringify(detail));
  else console.log('  [PASS] ' + label);
  return !!cond;
}

const CONTRAST_FN = () => {
  function parseRGB(s) {
    const m = String(s).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map(x => parseFloat(x.trim()));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function effectiveBg(el) {
    let cur = el;
    while (cur) {
      const bg = parseRGB(getComputedStyle(cur).backgroundColor);
      if (bg && bg.a >= 0.99) return bg;
      cur = cur.parentElement;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }
  function lum(c) {
    const f = v => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function ratio(fg, bg) {
    const a = lum(fg), b = lum(bg);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }
  const out = [];
  const all = document.querySelectorAll('body *');
  all.forEach(el => {
    if (el.closest('[aria-hidden="true"]')) return;
    if (el.classList.contains('sr-only')) return;
    if (el.hidden || el.offsetParent === null) return;
    const hasText = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim().length > 0);
    if (!hasText) return;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.opacity === '0') return;
    const fg = parseRGB(cs.color);
    if (!fg) return;
    const bg = effectiveBg(el);
    const r = ratio(fg, bg);
    out.push({
      tag: el.tagName.toLowerCase(),
      cls: (el.className && typeof el.className === 'string') ? el.className.slice(0, 46) : '',
      text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 34),
      fg: cs.color, bg: `rgb(${bg.r}, ${bg.g}, ${bg.b})`,
      ratio: Math.round(r * 100) / 100
    });
  });
  // placeholder 单独检查
  const ta = document.querySelector('textarea');
  if (ta && !ta.disabled) {
    const cs = getComputedStyle(ta, '::placeholder');
    const fg = parseRGB(cs.color);
    const bg = parseRGB(getComputedStyle(ta).backgroundColor);
    if (fg && bg) out.push({ tag: 'placeholder', cls: '', text: '驳回原因 placeholder', fg: cs.color, bg: getComputedStyle(ta).backgroundColor, ratio: Math.round(ratio(fg, bg) * 100) / 100 });
  }
  // 按钮禁用态文字
  document.querySelectorAll('button:disabled').forEach(el => {
    const cs = getComputedStyle(el);
    const fg = parseRGB(cs.color), bg = parseRGB(cs.backgroundColor);
    if (fg && bg) out.push({ tag: 'button:disabled', cls: '', text: (el.textContent || '').trim().slice(0, 20), fg: cs.color, bg: cs.backgroundColor, ratio: Math.round(ratio(fg, bg) * 100) / 100 });
  });
  out.sort((a, b) => a.ratio - b.ratio);
  return { count: out.length, min: out.length ? out[0].ratio : null, below45: out.filter(x => x.ratio < 4.5), lowest: out.slice(0, 8) };
};

async function contrastScan(page, label) {
  const r = await page.evaluate(CONTRAST_FN);
  report.contrast[label] = r;
  console.log(`  [对比度 ${label}] 扫描 ${r.count} 处文本，最低 ${r.min}:1，低于 4.5:1 共 ${r.below45.length} 处`);
  if (r.below45.length) console.log('    ' + JSON.stringify(r.below45.slice(0, 6)));
  return r;
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'zh-CN' });

  ctx.on('request', req => {
    const u = req.url();
    if (/^https?:/i.test(u)) report.externalRequests.push(u);
  });

  async function fresh() {
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') report.consoleErrors.push(m.text()); });
    page.on('pageerror', e => report.consoleErrors.push('pageerror: ' + e.message));
    await page.goto(FILE_URL, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__audit);
    return page;
  }

  // ---------- 0. 载入与初始状态 ----------
  console.log('\n== 0. 载入与初始状态 ==');
  let p = await fresh();
  const init = await p.evaluate(() => ({
    active: window.__audit.getState().activeId,
    results: window.__audit.getState().results,
    headText: document.getElementById('docHead').innerText,
    linesText: document.getElementById('linesBox').innerText,
    routeText: document.getElementById('routeBox').innerText,
    badge: document.querySelector('#docHead .badge').textContent.trim(),
    recordCount: document.getElementById('recordCount').textContent.trim(),
    total: window.__audit.totalCentsOf('CG-001'),
    total2: window.__audit.totalCentsOf('CG-002'),
    title: document.title
  }));
  report.extraChecks.initial = {
    title: init.title, activeOrder: init.active, badge: init.badge,
    recordCount: init.recordCount,
    CG001_totalCents: init.total, CG002_totalCents: init.total2,
    hasTwoLines: /甲粮油供应商/.test(init.linesText) && /乙粮油供应商/.test(init.linesText),
    routeMentions已下达: /已下达/.test(init.routeText),
    routeMentions阈值: /50,000\.00/.test(init.routeText)
  };
  assert(init.active === 'CG-001', '默认打开 CG-001', init.active);
  assert(init.badge === '待采购主管审核', 'CG-001 初始状态为待采购主管审核', init.badge);
  assert(init.total === 5000000, 'CG-001 整单含税 50,000.00 元（按明细实时汇总）', init.total);
  assert(init.total2 === 5000100, 'CG-002 整单含税 50,001.00 元（单价 260.01）', init.total2);
  assert(Object.keys(init.results).length === 0, '初始无审批结果', init.results);
  assert(/已下达/.test(init.routeText) && /无需财务加签/.test(init.routeText), '批准前可预览 CG-001 去向为「已下达」', init.routeText.slice(0, 200));
  assert(/甲粮油供应商/.test(init.linesText) && /乙粮油供应商/.test(init.linesText), '明细含两家供应商两行', 'lines');
  assert(/徐州总仓/.test(init.headText), '到货仓徐州总仓', 'head');

  // 切到 CG-002 核对去向
  await p.click('[data-order="CG-002"]');
  const r2 = await p.evaluate(() => ({
    active: window.__audit.getState().activeId,
    route: document.getElementById('routeBox').innerText,
    lines: document.getElementById('linesBox').innerText
  }));
  report.extraChecks.switchCG002 = {
    active: r2.active,
    routeMentions待财务复核: /待财务复核/.test(r2.route),
    routeMentions另一名财务: /另一名财务/.test(r2.route),
    price26001: /260\.01/.test(r2.lines)
  };
  assert(r2.active === 'CG-002', '同页切换至 CG-002', r2.active);
  assert(/待财务复核/.test(r2.route) && /另一名财务/.test(r2.route), '批准前可预览 CG-002 去向为「待财务复核」+另一名财务', 'route');
  assert(/260\.01/.test(r2.lines), 'CG-002 食用油单价为 260.01 元', 'lines');
  await p.close();

  // ---------- 1. 四项实测 ----------
  console.log('\n== 1. 四项实测（真实浏览器点击） ==');

  // T1 批准 CG-001
  p = await fresh();
  await p.click('#approveBtn');
  const t1 = await p.evaluate(() => ({
    badge: document.querySelector('#docHead .badge').textContent.trim(),
    record: document.getElementById('records').innerText,
    count: document.getElementById('recordCount').textContent.trim(),
    listBadge: document.querySelector('[data-order="CG-001"] .badge').textContent.trim(),
    status: document.getElementById('statusText').textContent,
    stateStatus: window.__audit.getState().results['CG-001'] && window.__audit.getState().results['CG-001'].status,
    disabled: document.getElementById('approveBtn').disabled
  }));
  report.fourTests['T1_批准CG001'] = { result: t1.stateStatus, badge: t1.badge, recordCount: t1.count, listBadge: t1.listBadge, statusText: t1.status, buttonsDisabled: t1.disabled, downstreamInRecord: /拆发 2 行采购明细/.test(t1.record) };
  assert(t1.stateStatus === '已下达' && t1.badge === '已下达' && t1.listBadge === '已下达', 'T1 批准 CG-001 → 显示「已下达」', t1.stateStatus);
  assert(/已下达/.test(t1.status), 'T1 文字状态提示含「已下达」', t1.status);
  assert(/拆发 2 行采购明细/.test(t1.record) && t1.count === '1 条', 'T1 审批记录可查（含按供应商拆发）', t1.record.slice(0, 160));

  // 幂等：重复操作
  const idem = await p.evaluate(() => {
    const before = JSON.stringify(window.__audit.getState().results);
    const res = window.__audit.decide('approve');
    return {
      before, after: JSON.stringify(window.__audit.getState().results),
      duplicate: !!res.duplicate,
      count: document.getElementById('recordCount').textContent.trim(),
      status: document.getElementById('statusText').textContent
    };
  });
  report.extraChecks.idempotency = idem;
  assert(idem.duplicate && idem.before === idem.after && idem.count === '1 条' && /重复操作/.test(idem.status), '重复批准不产生第二次审批结果（幂等）', idem);
  await p.close();

  // T2 批准 CG-002
  p = await fresh();
  await p.click('[data-order="CG-002"]');
  await p.click('#approveBtn');
  const t2 = await p.evaluate(() => ({
    badge: document.querySelector('#docHead .badge').textContent.trim(),
    listBadge: document.querySelector('[data-order="CG-002"] .badge').textContent.trim(),
    record: document.getElementById('records').innerText,
    count: document.getElementById('recordCount').textContent.trim(),
    status: document.getElementById('statusText').textContent,
    stateStatus: window.__audit.getState().results['CG-002'] && window.__audit.getState().results['CG-002'].status,
    route: document.getElementById('routeBox').innerText
  }));
  report.fourTests['T2_批准CG002'] = { result: t2.stateStatus, badge: t2.badge, listBadge: t2.listBadge, recordCount: t2.count, statusText: t2.status, financeInRecord: /陈静/.test(t2.record) && /另一名财务人员/.test(t2.record) };
  assert(t2.stateStatus === '待财务复核' && t2.badge === '待财务复核' && t2.listBadge === '待财务复核', 'T2 批准 CG-002 → 显示「待财务复核」', t2.stateStatus);
  assert(/另一名财务人员/.test(t2.status) && /陈静/.test(t2.status + t2.record), 'T2 由另一名财务人员接手（文字提示）', (t2.status + ' | ' + t2.record).slice(0, 200));
  assert(/接手人/.test(t2.record) && /陈静/.test(t2.record) && t2.count === '1 条', 'T2 审批记录可查接手人', t2.record.slice(0, 200));
  await p.close();

  // T3 空原因驳回被拦截
  p = await fresh();
  await p.click('#rejectBtn');
  const t3 = await p.evaluate(() => ({
    errVisible: !document.getElementById('formError').hidden,
    errText: document.getElementById('formError').textContent,
    errRole: document.getElementById('formError').getAttribute('role'),
    ariaInvalid: document.getElementById('reasonInput').getAttribute('aria-invalid'),
    focused: document.activeElement.id,
    badge: document.querySelector('#docHead .badge').textContent.trim(),
    count: document.getElementById('recordCount').textContent.trim(),
    status: document.getElementById('statusText').textContent,
    results: window.__audit.getState().results
  }));
  report.fourTests['T3_空原因驳回被拦截'] = t3;
  assert(t3.errVisible && /不能为空/.test(t3.errText) && t3.errRole === 'alert', 'T3 空原因驳回被拦截并显示文字错误（role=alert）', t3.errText);
  assert(t3.ariaInvalid === 'true' && t3.focused === 'reasonInput', 'T3 错误字段标记 aria-invalid 并聚焦', { ariaInvalid: t3.ariaInvalid, focused: t3.focused });
  assert(t3.badge === '待采购主管审核' && t3.count === '0 条' && Object.keys(t3.results).length === 0, 'T3 未产生审批结果，状态不变', { badge: t3.badge, count: t3.count });
  assert(/驳回失败/.test(t3.status), 'T3 状态条文字提示驳回失败', t3.status);
  await p.close();

  // T4 填写原因后驳回成功
  p = await fresh();
  const REASON = '食用油报价需重新确认，且交期凭证待补齐，退回采购员修正后重提。';
  await p.fill('#reasonInput', REASON);
  await p.click('#rejectBtn');
  const t4 = await p.evaluate(() => ({
    badge: document.querySelector('#docHead .badge').textContent.trim(),
    listBadge: document.querySelector('[data-order="CG-001"] .badge').textContent.trim(),
    record: document.getElementById('records').innerText,
    count: document.getElementById('recordCount').textContent.trim(),
    status: document.getElementById('statusText').textContent,
    stateStatus: window.__audit.getState().results['CG-001'] && window.__audit.getState().results['CG-001'].status,
    reasonInDom: document.getElementById('records').innerText.includes('食用油报价需重新确认'),
    disabled: document.getElementById('rejectBtn').disabled,
    errHidden: document.getElementById('formError').hidden
  }));
  report.fourTests['T4_填写原因后驳回成功'] = { result: t4.stateStatus, badge: t4.badge, listBadge: t4.listBadge, recordCount: t4.count, reasonQueryable: t4.reasonInDom, buttonsDisabled: t4.disabled, statusText: t4.status };
  assert(t4.stateStatus === '已驳回' && t4.badge === '已驳回' && t4.listBadge === '已驳回', 'T4 填写原因后驳回成功，状态「已驳回」', t4.stateStatus);
  assert(t4.reasonInDom && t4.count === '1 条' && /驳回原因/.test(t4.record), 'T4 驳回原因提交后可查', t4.record.slice(0, 220));
  assert(t4.disabled && t4.errHidden, 'T4 提交后按钮停用、错误提示清除', { disabled: t4.disabled, errHidden: t4.errHidden });

  // 刷新恢复
  await p.reload({ waitUntil: 'load' });
  const afterReload = await p.evaluate(() => ({
    active: window.__audit.getState().activeId,
    results: window.__audit.getState().results,
    badge: document.querySelector('#docHead .badge').textContent.trim(),
    count: document.getElementById('recordCount').textContent.trim(),
    listBadge: document.querySelector('[data-order="CG-001"] .badge').textContent.trim(),
    reasonValue: document.getElementById('reasonInput').value,
    approveDisabled: document.getElementById('approveBtn').disabled
  }));
  report.extraChecks.refreshRestoresInitial = afterReload;
  assert(afterReload.active === 'CG-001' && Object.keys(afterReload.results).length === 0 &&
    afterReload.badge === '待采购主管审核' && afterReload.count === '0 条' &&
    afterReload.reasonValue === '' && afterReload.approveDisabled === false,
    '刷新恢复初始演示数据（状态、记录、输入框、按钮全部复位）', afterReload);
  await p.close();

  // 驳回幂等（重复驳回不覆盖原原因）
  p = await fresh();
  await p.fill('#reasonInput', '报价异常，退回采购员重提。');
  await p.click('#rejectBtn');
  const idemRej = await p.evaluate(() => {
    const before = JSON.stringify(window.__audit.getState().results);
    const res = window.__audit.decide('reject', '另一个原因');
    return {
      before, after: JSON.stringify(window.__audit.getState().results),
      duplicate: !!res.duplicate,
      count: document.getElementById('recordCount').textContent.trim(),
      status: document.getElementById('statusText').textContent,
      record: document.getElementById('records').innerText,
      originalReasonKept: document.getElementById('records').innerText.includes('报价异常，退回采购员重提。')
    };
  });
  report.extraChecks.rejectIdempotency = idemRej;
  assert(idemRej.duplicate && idemRej.before === idemRej.after && idemRej.count === '1 条' &&
    idemRej.originalReasonKept && !/另一个原因/.test(idemRej.record),
    '重复驳回不产生第二次结果，且不覆盖原驳回原因', idemRej);
  await p.close();

  // ---------- 2. 键盘、焦点、文字状态提示 ----------
  console.log('\n== 2. 键盘操作 / 可见焦点 / 文字状态提示 ==');
  p = await fresh();
  const kb = [];
  for (let i = 0; i < 10; i++) {
    await p.keyboard.press('Tab');
    kb.push(await p.evaluate(() => {
      const a = document.activeElement;
      const cs = getComputedStyle(a);
      return {
        tag: a.tagName.toLowerCase(), id: a.id || '',
        cls: (typeof a.className === 'string' ? a.className : '').slice(0, 26),
        text: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 18),
        focusVisible: a.matches ? a.matches(':focus-visible') : false,
        outlineWidth: cs.outlineWidth, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor
      };
    }));
  }
  report.extraChecks.keyboardTabSequence = kb;
  const reached = kb.map(x => x.id || x.cls);
  assert(reached.some(x => x.includes('skip')), 'Tab 首个可达「跳转到主内容」跳过链接', reached.slice(0, 3));
  assert(kb.some(x => x.cls.includes('order-btn') && x.text.includes('CG-001')), 'Tab 可达 CG-001 切换按钮', reached);
  assert(kb.some(x => x.cls.includes('order-btn') && x.text.includes('CG-002')), 'Tab 可达 CG-002 切换按钮', reached);
  assert(kb.some(x => x.id === 'approveBtn'), 'Tab 可达「批准本单」', reached);
  assert(kb.some(x => x.id === 'rejectBtn'), 'Tab 可达「驳回本单」', reached);
  assert(kb.some(x => x.id === 'reasonInput'), 'Tab 可达驳回原因输入框', reached);
  const focusable = kb.filter(x => x.focusVisible);
  const allOutlined = focusable.every(x => x.outlineStyle !== 'none' && parseFloat(x.outlineWidth) >= 2);
  report.extraChecks.visibleFocus = { focusVisibleCount: focusable.length, allOutlined, sample: focusable.slice(0, 3) };
  assert(focusable.length >= 6 && allOutlined, '每个键盘焦点均有可见 outline（≥2px，:focus-visible）', report.extraChecks.visibleFocus);

  // 方向键切换 + Enter 触发批准
  await p.focus('[data-order="CG-001"]');
  await p.keyboard.press('ArrowDown');
  const arrow = await p.evaluate(() => ({ active: window.__audit.getState().activeId, focused: document.activeElement.getAttribute('data-order') }));
  report.extraChecks.arrowKeySwitch = arrow;
  assert(arrow.active === 'CG-002' && arrow.focused === 'CG-002', '方向键 ↓ 切换单据并保持焦点', arrow);
  await p.keyboard.press('ArrowUp');
  await p.focus('#approveBtn');
  await p.keyboard.press('Enter');
  const enterRes = await p.evaluate(() => window.__audit.getState().results['CG-001'] && window.__audit.getState().results['CG-001'].status);
  report.extraChecks.enterKeyApprove = enterRes;
  assert(enterRes === '已下达', 'Enter 键可触发批准', enterRes);

  const a11y = await p.evaluate(() => ({
    statusRole: document.getElementById('statusbar').getAttribute('role'),
    statusLive: document.getElementById('statusbar').getAttribute('aria-live'),
    statusAtomic: document.getElementById('statusbar').getAttribute('aria-atomic'),
    errRole: document.getElementById('formError').getAttribute('role'),
    labelFor: document.querySelector('label[for="reasonInput"]') !== null,
    describedby: document.getElementById('reasonInput').getAttribute('aria-describedby'),
    lang: document.documentElement.lang,
    tableCaption: document.querySelector('table caption') !== null,
    thScope: document.querySelectorAll('th[scope="col"]').length,
    badgeIsText: document.querySelector('#docHead .badge').textContent.trim().length > 0,
    listPressed: document.querySelector('.order-btn').getAttribute('aria-pressed')
  }));
  report.extraChecks.textStatusAndA11y = a11y;
  assert(a11y.statusRole === 'status' && a11y.statusLive === 'polite' && a11y.errRole === 'alert', '文字状态提示使用 role=status/aria-live 与 role=alert', a11y);
  assert(a11y.labelFor && a11y.describedby && a11y.lang === 'zh-CN' && a11y.tableCaption && a11y.thScope >= 7, '表单标签、表格语义、语言标记完整', a11y);
  await p.close();

  // Space 激活按钮 / Shift+Tab 反向导航
  p = await fresh();
  await p.focus('#approveBtn');
  await p.keyboard.press('Space');
  const spaceRes = await p.evaluate(() => window.__audit.getState().results['CG-001'] && window.__audit.getState().results['CG-001'].status);
  assert(spaceRes === '已下达', 'Space 键可激活「批准本单」', spaceRes);
  await p.close();
  p = await fresh();
  await p.focus('#rejectBtn');
  await p.keyboard.press('Shift+Tab');
  const shiftTab = await p.evaluate(() => document.activeElement.id);
  assert(shiftTab === 'approveBtn', 'Shift+Tab 可反向导航到上一可聚焦控件', shiftTab);
  await p.close();

  // ---------- 3. 对比度（覆盖三种状态配色） ----------
  console.log('\n== 3. 正文对比度扫描（WCAG） ==');
  p = await fresh();
  await contrastScan(p, 'CG001_初始');
  await p.click('[data-order="CG-002"]');
  await p.click('#approveBtn');
  await contrastScan(p, 'CG002_待财务复核');
  await p.close();
  p = await fresh();
  await p.fill('#reasonInput', '测试驳回原因：报价需重新确认。');
  await p.click('#rejectBtn');
  await contrastScan(p, 'CG001_已驳回');
  await p.close();
  p = await fresh();
  await p.click('#rejectBtn'); // 触发错误提示配色
  await contrastScan(p, 'CG001_驳回错误提示');
  await p.close();
  const allContrast = Object.values(report.contrast);
  const globalMin = Math.min(...allContrast.map(x => x.min));
  const totalBelow = allContrast.reduce((s, x) => s + x.below45.length, 0);
  report.contrastSummary = { globalMin, totalBelow45: totalBelow, scannedStates: Object.keys(report.contrast) };
  assert(totalBelow === 0 && globalMin >= 4.5, '所有状态下正文对比度均 ≥ 4.5:1', { globalMin, totalBelow45: totalBelow });

  // ---------- 4. 两种分辨率 CG-001 初始截图 ----------
  console.log('\n== 4. 分辨率与截图 ==');
  for (const vp of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
    const page = await ctx.newPage();
    await page.setViewportSize(vp);
    await page.goto(FILE_URL, { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__audit);
    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      active: window.__audit.getState().activeId,
      badge: document.querySelector('#docHead .badge').textContent.trim(),
      cardOverlap: (() => {
        const cards = Array.from(document.querySelectorAll('.card'));
        for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
          const a = cards[i].getBoundingClientRect(), b = cards[j].getBoundingClientRect();
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) return cards[i].className + ' / ' + cards[j].className;
        }
        return null;
      })()
    }));
    const shot = path.join(SHOTS, `CG-001-初始-${vp.width}x${vp.height}.png`);
    await page.screenshot({ path: shot, fullPage: false });
    report.screenshots.push({ path: shot, viewport: vp, ...layout });
    assert(layout.scrollWidth <= layout.innerWidth + 1, `${vp.width}x${vp.height} 无横向溢出`, layout);
    assert(layout.active === 'CG-001' && layout.badge === '待采购主管审核', `${vp.width}x${vp.height} 截图为 CG-001 初始状态`, layout);
    assert(layout.cardOverlap === null, `${vp.width}x${vp.height} 卡片无重叠`, layout.cardOverlap);
    console.log(`  截图: ${shot}`);
    await page.close();
  }

  // ---------- 5. 离线能力 ----------
  console.log('\n== 5. 离线能力 / 外部请求 / 控制台错误 ==');
  assert(report.externalRequests.length === 0, '页面未发起任何 http(s) 外部请求（可断网打开）', report.externalRequests);
  assert(report.consoleErrors.length === 0, '浏览器控制台无错误', report.consoleErrors);

  // 浏览器强制离线，直接以 file:// 打开（模拟断网双击）
  const offCtx = await browser.newContext({ viewport: { width: 1366, height: 768 }, offline: true, locale: 'zh-CN' });
  const op = await offCtx.newPage();
  await op.goto(FILE_URL, { waitUntil: 'load' });
  const off = await op.evaluate(() => ({
    loaded: !!window.__audit,
    total: window.__audit ? window.__audit.totalCentsOf('CG-001') : null,
    badge: document.querySelector('#docHead .badge') ? document.querySelector('#docHead .badge').textContent.trim() : null,
    route: document.getElementById('routeBox') ? document.getElementById('routeBox').innerText.slice(0, 60) : null
  }));
  report.extraChecks.offlineFileOpen = off;
  assert(off.loaded && off.total === 5000000 && off.badge === '待采购主管审核',
    '浏览器离线模式下 file:// 双击打开正常（无后端、无网络）', off);
  await offCtx.close();

  await browser.close();

  const passed = report.failures.filter(f => f.pass).length;
  const failed = report.failures.filter(f => !f.pass);
  report.summary = { total: report.failures.length, passed, failed: failed.length, unchecked: [] };
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(`\n==== 汇总：${passed}/${report.failures.length} 项通过，${failed.length} 项失败 ====`);
  if (failed.length) console.log(JSON.stringify(failed, null, 2));
  console.log('results.json -> ' + path.join(__dirname, 'results.json'));
  process.exit(failed.length ? 1 : 0);
})().catch(e => {
  console.error('FATAL', e);
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify({ ...report, fatal: String(e && e.stack || e) }, null, 2), 'utf8');
  process.exit(2);
});
