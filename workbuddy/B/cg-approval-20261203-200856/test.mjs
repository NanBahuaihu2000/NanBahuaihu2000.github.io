import { chromium } from '/Users/Geoffrey/.agents/skills/huashu-design/node_modules/playwright/index.mjs';
import path from 'path';
import fs from 'fs';

const OUT = '/Users/Geoffrey/github/NanBahuaihu2000.github.io/workbuddy/B/cg-approval-20261203-200856';
const HTML = path.join(OUT, 'index.html');
const URL = 'file://' + HTML;
const results = [];
function log(name, ok, detail) { results.push({ name, ok, detail }); console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + ' | ' + detail); }

const browser = await chromium.launch({ headless: true });

async function newPage(w = 1440, h = 900) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForTimeout(150);
  return { p, errs };
}
const txt = (p, sel) => p.locator(sel).first().innerText();
const vis = (p, sel) => p.locator(sel).first().isVisible();

/* ---------- 实测 1：批准 CG-001 → 已下达 ---------- */
{
  const { p, errs } = await newPage();
  const total = await txt(p, '[data-bind="total"]');
  const destBefore = await txt(p, '[data-bind="destination"]');
  await p.screenshot({ path: path.join(OUT, 'screenshots/test-1-CG-001-待审.png') });
  await p.click('[data-action="approve"]');
  const status = await txt(p, '[data-bind="status"]');
  const resDest = await txt(p, '[data-bind="result-destination"]');
  const rec = await txt(p, '[data-bind="record-count"]');
  const disabled = await p.locator('[data-action="approve"]').first().isDisabled();
  const note = await txt(p, '[data-bind="result-note"]');
  await p.screenshot({ path: path.join(OUT, 'screenshots/test-1-CG-001-已下达.png') });
  log('实测1 批准 CG-001 → 已下达',
    total.includes('50,000.00') && destBefore === '已下达' && status === '已下达' && resDest === '已下达' && rec === '1' && disabled && errs.length === 0,
    `批准前总额=${total} 去向=${destBefore}；批准后状态=${status} 结果=${resDest} 记录=${rec}条 按钮禁用=${disabled} 结果说明="${note}" 控制台错误=${errs.length}`);
  await p.close();
}

/* ---------- 实测 2：批准 CG-002 → 待财务复核 + 另一名财务接手 ---------- */
{
  const { p, errs } = await newPage();
  await p.click('[data-order="CG-002"]');
  const total = await txt(p, '[data-bind="total"]');
  const compare = await txt(p, '[data-bind="compare"]');
  const relation = await txt(p, '[data-bind="relation"]');
  const destBefore = await txt(p, '[data-bind="destination"]');
  const overTag = await vis(p, '.gate-over .g-tag');
  const underTag = await vis(p, '.gate-under .g-tag');
  const ariaLabelledby = await p.locator('#order-panel').getAttribute('aria-labelledby');
  await p.screenshot({ path: path.join(OUT, 'screenshots/test-2-CG-002-待审.png') });
  await p.click('[data-action="approve"]');
  const status = await txt(p, '[data-bind="status"]');
  const resDest = await txt(p, '[data-bind="result-destination"]');
  const handoff = await txt(p, '.result-handoff');
  const handoffVisible = await vis(p, '.result-handoff');
  const rec = await txt(p, '[data-bind="record-count"]');
  await p.screenshot({ path: path.join(OUT, 'screenshots/test-2-CG-002-待财务复核.png') });
  log('实测2 批准 CG-002 → 待财务复核',
    total.includes('50,001.00') && relation === '超过' && destBefore === '待财务复核' && overTag && !underTag &&
    ariaLabelledby === 'tab-CG-002' && status === '待财务复核' && resDest === '待财务复核' && handoffVisible && handoff.includes('财务（陈慧敏）') && rec === '1' && errs.length === 0,
    `总额=${total} 比较="${compare}" 关系=${relation} 去向=${destBefore}；阈值落点(超阈值段=${overTag}/阈值内段=${underTag})；panel aria-labelledby=${ariaLabelledby}；批准后状态=${status} 结果=${resDest} 接手="${handoff.replace(/\s+/g,' ').trim()}" 记录=${rec}条 控制台错误=${errs.length}`);
  await p.close();
}

/* ---------- 实测 3：空原因驳回被拦截 ---------- */
{
  const { p, errs } = await newPage();
  await p.click('[data-action="reject"]');
  const panelOpen = await vis(p, '#reject-panel');
  await p.click('[data-action="submit-reject"]');
  const errVisible = await vis(p, '#reason-error');
  const errText = await txt(p, '#reason-error');
  const errRole = await p.locator('#reason-error').getAttribute('role');
  const ariaInvalid = await p.locator('#reason').getAttribute('aria-invalid');
  const focused = await p.evaluate(() => document.activeElement && document.activeElement.id);
  const status = await txt(p, '[data-bind="status"]');
  const rec = await txt(p, '[data-bind="record-count"]');
  const resultVisible = await vis(p, '.result');
  const live = await txt(p, '#live');
  await p.screenshot({ path: path.join(OUT, 'screenshots/test-3-空原因驳回被拦截.png') });
  // 仅空格同样被拦截
  await p.fill('#reason', '   ');
  await p.click('[data-action="submit-reject"]');
  const status2 = await txt(p, '[data-bind="status"]');
  const rec2 = await txt(p, '[data-bind="record-count"]');
  log('实测3 空原因驳回被拦截',
    panelOpen && errVisible && errRole === 'alert' && errText.includes('不能为空') && ariaInvalid === 'true' &&
    focused === 'reason' && status === '待采购主管审核' && rec === '0' && !resultVisible && live.includes('拦截') &&
    status2 === '待采购主管审核' && rec2 === '0' && errs.length === 0,
    `面板展开=${panelOpen} 错误可见=${errVisible} role=${errRole} 文案="${errText}" aria-invalid=${ariaInvalid} 焦点=${focused}；状态=${status} 记录=${rec}条 结果面板=${resultVisible} live="${live}"；纯空格后状态=${status2} 记录=${rec2}条 控制台错误=${errs.length}`);
  await p.close();
}

/* ---------- 实测 4：填写原因后驳回成功，原因可查 ---------- */
{
  const { p, errs } = await newPage();
  await p.click('[data-action="reject"]');
  await p.fill('#reason', '乙粮油供应商报价 260.01 元与有效供货条件不符，退回采购员核对后重提。');
  await p.click('[data-action="submit-reject"]');
  const status = await txt(p, '[data-bind="status"]');
  const reason = await txt(p, '[data-bind="result-reason"]');
  const resAction = await txt(p, '[data-bind="result-action"]');
  const rec = await txt(p, '[data-bind="record-count"]');
  const resultVisible = await vis(p, '.result');
  const focusAfter = await p.evaluate(() => document.activeElement && document.activeElement.id);
  const live = await txt(p, '#live');
  await p.screenshot({ path: path.join(OUT, 'screenshots/test-4-驳回成功.png') });
  log('实测4 填写原因后驳回成功且可查',
    status === '已驳回' && reason.includes('260.01') && resAction === '驳回' && rec === '1' && resultVisible && focusAfter === 'result-heading' && errs.length === 0,
    `状态=${status} 操作=${resAction} 原因(可查)="${reason}" 记录=${rec}条 结果面板可见=${resultVisible} 焦点=${focusAfter} live="${live}" 控制台错误=${errs.length}`);
  await p.close();
}

/* ---------- 附加：重复操作幂等 + 刷新恢复 ---------- */
{
  const { p, errs } = await newPage();
  await p.click('[data-action="approve"]');
  const before = { status: await txt(p, '[data-bind="status"]'), rec: await txt(p, '[data-bind="record-count"]') };
  // 对已禁用按钮做两次合成 click，验证 JS 守卫
  await p.evaluate(() => {
    const b = document.querySelector('[data-action="approve"]');
    b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const r = document.querySelector('[data-action="reject"]');
    r.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  const after = { status: await txt(p, '[data-bind="status"]'), rec: await txt(p, '[data-bind="record-count"]') };
  const hint = await txt(p, '[data-bind="status-hint"]');
  // 刷新
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(120);
  const rs = await txt(p, '[data-bind="status"]');
  const rrec = await txt(p, '[data-bind="record-count"]');
  const rreason = await p.locator('#reason').inputValue();
  const rresultVisible = await vis(p, '.result');
  const storage = await p.evaluate(() => ({ ls: localStorage.length, ss: sessionStorage.length }));
  log('附加 重复操作不产生第二次结果 + 刷新恢复初始数据',
    before.rec === '1' && after.rec === '1' && after.status === '已下达' && hint.includes('不产生第二次审批结果') &&
    rs === '待采购主管审核' && rrec === '0' && rreason === '' && !rresultVisible && storage.ls === 0 && storage.ss === 0 && errs.length === 0,
    `重复前=${JSON.stringify(before)} 重复后=${JSON.stringify(after)} 提示="${hint}"；刷新后状态=${rs} 记录=${rrec}条 原因框="${rreason}" 结果面板=${rresultVisible} localStorage/sessionStorage=${storage.ls}/${storage.ss} 控制台错误=${errs.length}`);
  await p.close();
}

/* ---------- 键盘 / 可见焦点 / 文字状态提示 ---------- */
{
  const { p, errs } = await newPage();
  // Tab 到跳转链接，检查可见焦点环
  await p.keyboard.press('Tab');
  const first = await p.evaluate(() => {
    const e = document.activeElement, s = getComputedStyle(e);
    return { id: e.id, cls: e.className, text: (e.innerText || '').trim(), outline: s.outlineWidth + ' ' + s.outlineStyle + ' ' + s.outlineColor, outlineOffset: s.outlineOffset };
  });
  // tablist 方向键
  await p.locator('#tab-CG-001').focus();
  await p.keyboard.press('ArrowRight');
  const arrowOrder = await txt(p, '[data-bind="order-id"]');
  const selAfterArrow = await p.locator('#tab-CG-002').getAttribute('aria-selected');
  await p.keyboard.press('Home');
  const homeOrder = await txt(p, '[data-bind="order-id"]');
  // 焦点不被固定条遮挡
  const scrollPadding = await p.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingBottom);
  // 文字状态提示
  await p.click('[data-action="approve"]');
  const liveText = await txt(p, '#live');
  const topStatus = await txt(p, '.top-status');
  const bottomStatus = await txt(p, '.hint-line .st');
  const visibleHint = await txt(p, '[data-bind="status-hint"]');
  log('键盘操作 / 可见焦点 / 文字状态提示',
    first.outline.includes('3px') && first.outline.includes('solid') && arrowOrder === 'CG-002' && selAfterArrow === 'true' &&
    homeOrder === 'CG-001' && scrollPadding !== '0px' && liveText.includes('已批准') && topStatus.includes('已下达') &&
    bottomStatus === '已下达' && visibleHint.includes('已批准') && errs.length === 0,
    `首个焦点=${first.id}/${first.cls} 焦点环="${first.outline}" offset=${first.outlineOffset}；ArrowRight→${arrowOrder}(aria-selected=${selAfterArrow}) Home→${homeOrder}；html scroll-padding-bottom=${scrollPadding}；live="${liveText}" 顶栏状态="${topStatus}" 底部状态=${bottomStatus} 文字提示="${visibleHint}" 控制台错误=${errs.length}`);
  await p.close();
}

/* ---------- 正文对比度 ≥4.5:1（渲染后实测） ---------- */
{
  const { p, errs } = await newPage(1440, 900);
  const data = await p.evaluate(() => {
    function parse(c) {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const v = m[1].split(',').map(x => parseFloat(x.trim()));
      return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 };
    }
    function lum(c) {
      const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    }
    function ratio(a, b) { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
    function bgOf(el) {
      let e = el;
      while (e && e !== document.documentElement) {
        const c = parse(getComputedStyle(e).backgroundColor);
        if (c && c.a > 0.5) return c;
        e = e.parentElement;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    }
    const out = [];
    document.querySelectorAll('body *').forEach(el => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) return;
      const direct = Array.from(el.childNodes).filter(n => n.nodeType === 3 && n.textContent.trim().length > 0).map(n => n.textContent.trim()).join(' ');
      if (!direct) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const fg = parse(cs.color), bg = bgOf(el);
      if (!fg) return;
      out.push({ text: direct.slice(0, 42), fg: cs.color, bg: getComputedStyle(el).backgroundColor, size: cs.fontSize, weight: cs.fontWeight, r: +ratio(fg, bg).toFixed(2) });
    });
    return out;
  });
  const bad = data.filter(d => d.r < 4.5);
  const min = Math.min(...data.map(d => d.r));
  fs.writeFileSync(path.join(OUT, 'contrast-report.json'), JSON.stringify({ count: data.length, min, below45: bad, all: data }, null, 2));
  log('正文对比度 ≥4.5:1',
    bad.length === 0 && errs.length === 0,
    `实测文本节点 ${data.length} 个，最低对比度 ${min}:1，低于 4.5:1 的 ${bad.length} 个${bad.length ? ' → ' + JSON.stringify(bad.slice(0, 8)) : ''}；明细见 contrast-report.json；控制台错误=${errs.length}`);
  await p.close();
}

await browser.close();
const failed = results.filter(r => !r.ok);
console.log('\n===== SUMMARY =====');
console.log(`总项 ${results.length}，通过 ${results.length - failed.length}，失败 ${failed.length}`);
if (failed.length) { failed.forEach(f => console.log('FAILED: ' + f.name + ' | ' + f.detail)); process.exitCode = 1; }
fs.writeFileSync(path.join(OUT, 'test-raw.json'), JSON.stringify(results, null, 2));
