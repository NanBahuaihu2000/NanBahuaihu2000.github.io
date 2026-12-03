'use strict';

/*
 * Browser acceptance checks for the offline procurement approval page.
 * Run from the output directory:
 *   NODE_PATH="$(npm root -g)" node tests/verify.js
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const OUT = process.cwd();
const FILE_URL = 'file://' + path.join(OUT, 'index.html');
const SHOTS = path.join(OUT, 'screenshots');
const EVIDENCE = path.join(SHOTS, 'evidence');
const RESULTS_FILE = path.join(OUT, 'tests', 'results.json');

fs.rmSync(SHOTS, { recursive: true, force: true });
fs.mkdirSync(EVIDENCE, { recursive: true });

const cases = [];
const startedAt = new Date().toISOString();

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

function expectCheck(rec, name, condition, observed) {
  const pass = Boolean(condition);
  rec.checks.push({ name, pass, observed: observed === undefined ? null : observed });
  if (!pass) {
    const suffix = observed === undefined ? '' : ' | observed: ' + JSON.stringify(observed);
    throw new Error(name + suffix);
  }
}

async function runCase(id, title, fn) {
  const rec = { id, title, pass: true, checks: [], error: null, evidence: [], observations: [] };
  try {
    await fn(rec);
  } catch (error) {
    rec.error = String(error && error.message ? error.message : error);
  }
  rec.pass = !rec.error && rec.checks.every((check) => check.pass);
  cases.push(rec);
  console.log((rec.pass ? 'PASS' : 'FAIL') + '  ' + id + '  ' + title + (rec.error ? '  -> ' + rec.error : ''));
  return rec;
}

async function openPage(browser, width, height, options) {
  const context = await browser.newContext(Object.assign({
    viewport: { width, height },
    deviceScaleFactor: 1
  }, options || {}));
  const page = await context.newPage();
  const pageErrors = [];
  const requests = [];
  const failedRequests = [];
  page.on('pageerror', (error) => pageErrors.push(String(error.message || error)));
  page.on('console', (message) => {
    if (message.type() === 'error') pageErrors.push('console: ' + message.text());
  });
  page.on('request', (request) => requests.push(request.url()));
  page.on('requestfailed', (request) => {
    failedRequests.push(request.url() + ' :: ' + (request.failure() ? request.failure().errorText : 'failed'));
  });
  await page.goto(FILE_URL, { waitUntil: 'load' });
  await page.waitForTimeout(260);
  return { context, page, pageErrors, requests, failedRequests };
}

async function shot(page, relativePath, fullPage) {
  const absolute = path.join(OUT, relativePath);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: absolute, fullPage: Boolean(fullPage), animations: 'disabled' });
  return absolute;
}

async function text(page, selector) {
  return (await page.locator(selector).innerText()).trim();
}

function parseColor(value) {
  const match = String(value).match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const p = match[1].split(',').map(Number);
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
}

function relativeLuminance(color) {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(color.r) + 0.7152 * f(color.g) + 0.0722 * f(color.b);
}

function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/* In-page contrast scanner: every visible rendered text node against its effective background. */
async function scanContrast(page) {
  return page.evaluate(() => {
    const parse = (str) => {
      const m = String(str).match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(',').map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const blend = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1
    });
    const lum = (c) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => {
      const l1 = lum(a);
      const l2 = lum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    const effectiveBg = (el) => {
      let bg = { r: 0, g: 0, b: 0, a: 0 };
      let node = el;
      while (node && node.nodeType === 1) {
        const style = getComputedStyle(node);
        const color = parse(style.backgroundColor);
        if (color && color.a > 0) bg = blend(color, bg);
        if (bg.a >= 0.999) break;
        node = node.parentElement;
      }
      if (bg.a < 1) bg = blend(bg, white);
      return bg;
    };
    const skipTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT']);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    const rows = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.nodeValue.trim()) continue;
      const el = node.parentElement;
      if (!el || skipTags.has(el.tagName)) continue;
      if (el.closest('.sr-only') || el.closest('[hidden]') || el.closest('dialog:not([open])')) continue;
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const fg = parse(style.color);
      if (!fg) continue;
      const bg = effectiveBg(el);
      const value = Math.round(ratio(fg, bg) * 100) / 100;
      rows.push({
        text: node.nodeValue.trim().slice(0, 60),
        tag: el.tagName.toLowerCase(),
        cls: typeof el.className === 'string' ? el.className : '',
        color: style.color,
        background: 'rgb(' + Math.round(bg.r) + ', ' + Math.round(bg.g) + ', ' + Math.round(bg.b) + ')',
        fontSize: style.fontSize,
        ratio: value
      });
    }
    rows.sort((a, b) => a.ratio - b.ratio);
    return {
      total: rows.length,
      failures: rows.filter((row) => row.ratio < 4.5),
      worst: rows.slice(0, 8)
    };
  });
}

async function effectiveContrastForElement(page, selector) {
  return page.evaluate((sel) => {
    const parse = (str) => {
      const m = String(str).match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(',').map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const blend = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1
    });
    const lum = (c) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => {
      const l1 = lum(a);
      const l2 = lum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    const el = document.querySelector(sel);
    if (!el) return null;
    let bg = { r: 242, g: 245, b: 250, a: 1 };
    let node = el.parentElement;
    while (node && node.nodeType === 1) {
      const style = getComputedStyle(node);
      const color = parse(style.backgroundColor);
      if (color && color.a > 0.99) {
        bg = color;
        break;
      }
      node = node.parentElement;
    }
    const outline = parse(getComputedStyle(el).outlineColor);
    return {
      outlineColor: getComputedStyle(el).outlineColor,
      background: 'rgb(' + Math.round(bg.r) + ', ' + Math.round(bg.g) + ', ' + Math.round(bg.b) + ')',
      ratio: outline ? Math.round(ratio(outline, bg) * 100) / 100 : null,
      outlineStyle: getComputedStyle(el).outlineStyle,
      outlineWidth: getComputedStyle(el).outlineWidth
    };
  }, selector);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const browserVersion = browser.version();
  const consoleErrors = [];

  /* ------------------------------------------------------------------
   * 1) Approve CG-001 (exactly ¥50,000.00 -> supervisor final approval -> 已下达)
   * ------------------------------------------------------------------ */
  await runCase('approve-cg-001', '批准 CG-001：整单含税 50,000.00 元，主管终审后显示「已下达」', async (rec) => {
    const opened = await openPage(browser, 1366, 768);
    const { page } = opened;
    try {
      expectCheck(rec, '默认打开 CG-001', await text(page, '#detailOrderNo') === 'CG-001', await text(page, '#detailOrderNo'));
      expectCheck(rec, '初始状态为待主管审核', await text(page, '#statusChip') === '待主管审核', await text(page, '#statusChip'));
      expectCheck(rec, '整单含税总额 50,000.00', await text(page, '#detailTotal') === '¥50,000.00', await text(page, '#detailTotal'));

      const rows = page.locator('#lineBody tr');
      expectCheck(rec, '明细共 2 行', await rows.count() === 2, await rows.count());
      const row1 = await rows.nth(0).innerText();
      const row2 = await rows.nth(1).innerText();
      expectCheck(rec, '第 1 行为甲粮油大米 200 袋 × 120.00', row1.includes('甲粮油供应商') && row1.includes('大米') && row1.includes('25 公斤/袋') && row1.includes('200') && row1.includes('120.00') && row1.includes('24,000.00') && row1.includes('徐州总仓'), row1.replace(/\n/g, ' | '));
      expectCheck(rec, '第 2 行为乙粮油食用油 100 箱 × 260.00', row2.includes('乙粮油供应商') && row2.includes('食用油') && row2.includes('5 升 × 4 桶/箱') && row2.includes('100') && row2.includes('260.00') && row2.includes('26,000.00') && row2.includes('徐州总仓'), row2.replace(/\n/g, ' | '));
      expectCheck(rec, '两行到货仓均为徐州总仓', (row1 + row2).split('徐州总仓').length - 1 >= 2, true);

      expectCheck(rec, '申请人为李婉清', (await text(page, '#detailApplicant')) === '李婉清');
      expectCheck(rec, '审批人为张思远（采购主管）', (await text(page, '#factApprover')).includes('张思远') && (await text(page, '#factApprover')).includes('采购主管'), await text(page, '#factApprover'));
      expectCheck(rec, '申请人不得自审提示可见', (await text(page, '#permissionNote')).includes('不是同一人'), await text(page, '#permissionNote'));
      expectCheck(rec, '采购主管审批权限已授权', (await text(page, '.perm-pill')).includes('已授权') && (await text(page, '#factPermission')) === '已授权', await text(page, '.perm-pill'));

      expectCheck(rec, '批准前去向预览显示直接下达', (await text(page, '#routeBody')).includes('已下达') && (await text(page, '#routeBody')).includes('按供应商拆发'), true);
      expectCheck(rec, '金额判定为未超阈值、仅主管审核', (await text(page, '#routeTier')).includes('仅主管审核'), await text(page, '#routeTier'));
      expectCheck(rec, '核验提示显示两家供方资格、报价、交期有效', (await text(page, '.verify-strip')).includes('2/2 有效') && (await text(page, '.verify-strip')).includes('2/2 可满足'), await text(page, '.verify-strip'));

      await page.locator('#approveBtn').dblclick({ delay: 20 });
      await page.waitForTimeout(320);

      expectCheck(rec, '批准后状态显示「已下达」', await text(page, '#statusChip') === '已下达', await text(page, '#statusChip'));
      expectCheck(rec, '批准后队列状态更新为「已下达」', await text(page, '.order-card[data-order="CG-001"] [data-status]') === '已下达', await text(page, '.order-card[data-order="CG-001"] [data-status]'));
      expectCheck(rec, '结果提示条可见且文本含「已下达」', await page.locator('#resultBanner').isVisible() && (await text(page, '#resultBanner')).includes('已下达'), await text(page, '#resultBanner'));
      expectCheck(rec, '结果提示条使用 status live region', (await page.locator('#resultBanner').getAttribute('role')) === 'status' && (await page.locator('#resultBanner').getAttribute('aria-live')) === 'polite', true);
      expectCheck(rec, '审批记录恰好 1 条', await text(page, '#recordCount') === '1 条', await text(page, '#recordCount'));
      const recordText = await text(page, '#recordBody');
      expectCheck(rec, '审批记录含操作人、角色、结果、原版本', recordText.includes('张思远') && recordText.includes('采购主管') && recordText.includes('已下达') && recordText.includes('V1'), recordText.replace(/\n/g, ' | '));
      expectCheck(rec, '审批记录含拆发去向', recordText.includes('拆发') && recordText.includes('徐州总仓'), true);
      expectCheck(rec, '批准后操作按钮锁定', await page.locator('#approveBtn').isDisabled() && await page.locator('#rejectBtn').isDisabled(), true);
      expectCheck(rec, '批准后待审数降为 1', (await text(page, '#queueCount')) === '待审 1', await text(page, '#queueCount'));
      await page.evaluate(() => document.getElementById('approveBtn').click());
      await page.waitForTimeout(100);
      expectCheck(rec, '重复点击不产生第二条审批记录', await text(page, '#recordCount') === '1 条', await text(page, '#recordCount'));
      await page.waitForTimeout(120);
      expectCheck(rec, '屏幕阅读器状态区收到批准结果', (await text(page, '#srStatus')).includes('已批准并下达'), await text(page, '#srStatus'));

      const file = await shot(page, 'screenshots/evidence/cg-001-approved-1366x768.png', true);
      rec.evidence.push(file);
      rec.observations.push('CG-001：整单 ¥50,000.00，主管批准后状态为「已下达」，2 张供应商备货任务与徐州总仓待入库；审批记录 1 条。');
    } finally {
      await opened.context.close();
    }
  });

  /* ------------------------------------------------------------------
   * 2) Approve CG-002 (¥50,001.00 -> supervisor + another finance reviewer -> 待财务复核)
   * ------------------------------------------------------------------ */
  await runCase('approve-cg-002', '批准 CG-002：整单含税 50,001.00 元，主管通过后显示「待财务复核」并交另一名财务', async (rec) => {
    const opened = await openPage(browser, 1366, 768);
    const { page } = opened;
    try {
      await page.locator('.order-card[data-order="CG-002"]').click();
      await page.waitForTimeout(220);
      expectCheck(rec, '同页切换到 CG-002', await text(page, '#detailOrderNo') === 'CG-002', await text(page, '#detailOrderNo'));
      expectCheck(rec, 'CG-002 整单含税总额 50,001.00', await text(page, '#detailTotal') === '¥50,001.00', await text(page, '#detailTotal'));
      const rows = page.locator('#lineBody tr');
      const row1 = await rows.nth(0).innerText();
      const row2 = await rows.nth(1).innerText();
      expectCheck(rec, 'CG-002 大米行保持 120.00', row1.includes('120.00') && row1.includes('24,000.00'), row1.replace(/\n/g, ' | '));
      expectCheck(rec, 'CG-002 仅食用油单价改为 260.01', row2.includes('260.01') && row2.includes('26,001.00'), row2.replace(/\n/g, ' | '));
      expectCheck(rec, 'CG-002 金额判定为超过阈值、需财务复核', (await text(page, '#routeTier')).includes('财务复核'), await text(page, '#routeTier'));
      expectCheck(rec, '批准前去向预览含另一名财务人员王敏', (await text(page, '#routeBody')).includes('待财务复核') && (await text(page, '#routeBody')).includes('王敏'), true);
      expectCheck(rec, '批准前供应商端不可见任务提示存在', (await text(page, '#routeBody')).includes('供应商端不可见任务'), true);

      await page.locator('#approveBtn').click();
      await page.waitForTimeout(320);

      expectCheck(rec, '批准后状态显示「待财务复核」', await text(page, '#statusChip') === '待财务复核', await text(page, '#statusChip'));
      expectCheck(rec, '队列 CG-002 状态更新为「待财务复核」', await text(page, '.order-card[data-order="CG-002"] [data-status]') === '待财务复核', await text(page, '.order-card[data-order="CG-002"] [data-status]'));
      expectCheck(rec, '结果提示条可见并含「待财务复核」', await page.locator('#resultBanner').isVisible() && (await text(page, '#resultBanner')).includes('待财务复核'), await text(page, '#resultBanner'));
      expectCheck(rec, '由另一名财务人员王敏接手', (await text(page, '#resultBanner')).includes('王敏') && (await text(page, '#recordBody')).includes('王敏'), await text(page, '#recordBody'));
      expectCheck(rec, '审批记录恰好 1 条且结果为待财务复核', (await text(page, '#recordCount')) === '1 条' && (await text(page, '#recordBody')).includes('待财务复核'), await text(page, '#recordBody'));
      expectCheck(rec, '财务复核前供应商不可见任务提示存在', (await text(page, '#routeBody')).includes('供应商端不可见'), true);
      expectCheck(rec, '批准后操作按钮锁定', await page.locator('#approveBtn').isDisabled() && await page.locator('#rejectBtn').isDisabled(), true);
      await page.evaluate(() => document.getElementById('approveBtn').click());
      await page.waitForTimeout(100);
      expectCheck(rec, '重复点击后记录仍为 1 条', await text(page, '#recordCount') === '1 条', await text(page, '#recordCount'));

      const file = await shot(page, 'screenshots/evidence/cg-002-approved-1366x768.png', true);
      rec.evidence.push(file);
      rec.observations.push('CG-002：整单 ¥50,001.00，主管批准后状态为「待财务复核」，转交财务人员王敏；供应商端尚不可见任务；审批记录 1 条。');
    } finally {
      await opened.context.close();
    }
  });

  /* ------------------------------------------------------------------
   * 3) Empty rejection is blocked
   * ------------------------------------------------------------------ */
  await runCase('reject-empty-blocked', '空原因驳回被拦截：对话框保持打开，状态仍为待审，无审批记录', async (rec) => {
    const opened = await openPage(browser, 1366, 768);
    const { page } = opened;
    try {
      await page.locator('#rejectBtn').click();
      await page.waitForTimeout(160);
      expectCheck(rec, '驳回对话框打开', await page.locator('#rejectDialog').evaluate((d) => d.open), true);
      expectCheck(rec, '对话框打开后焦点在原因输入框', await page.evaluate(() => document.activeElement.id) === 'rejectReason', await page.evaluate(() => document.activeElement.id));

      await page.locator('#confirmReject').click();
      await page.waitForTimeout(180);
      expectCheck(rec, '空原因提交后对话框仍打开', await page.locator('#rejectDialog').evaluate((d) => d.open), true);
      expectCheck(rec, '空原因错误提示可见', await page.locator('#reasonError').isVisible(), true);
      expectCheck(rec, '空原因错误提示文本正确', (await text(page, '#reasonError')).includes('请填写驳回原因后再提交'), await text(page, '#reasonError'));
      expectCheck(rec, '原因输入框标记 aria-invalid', await page.locator('#rejectReason').getAttribute('aria-invalid') === 'true', await page.locator('#rejectReason').getAttribute('aria-invalid'));
      expectCheck(rec, '状态仍为待主管审核', await text(page, '#statusChip') === '待主管审核', await text(page, '#statusChip'));
      expectCheck(rec, '未产生审批记录', await text(page, '#recordCount') === '0 条', await text(page, '#recordCount'));
      expectCheck(rec, '待审数仍为 2', (await text(page, '#queueCount')) === '待审 2', await text(page, '#queueCount'));

      const file = await shot(page, 'screenshots/evidence/reject-empty-blocked-1366x768.png', false);
      rec.evidence.push(file);

      await page.locator('#rejectReason').fill('    ');
      await page.locator('#confirmReject').click();
      await page.waitForTimeout(150);
      expectCheck(rec, '仅空格原因仍被拦截', await page.locator('#rejectDialog').evaluate((d) => d.open), true);

      await page.keyboard.press('Escape');
      await page.waitForTimeout(180);
      expectCheck(rec, 'Esc 关闭驳回对话框', await page.locator('#rejectDialog').evaluate((d) => !d.open), true);
      expectCheck(rec, 'Esc 关闭后焦点回到驳回按钮', await page.evaluate(() => document.activeElement.id) === 'rejectBtn', await page.evaluate(() => document.activeElement.id));
      expectCheck(rec, '取消驳回后状态与记录不变', await text(page, '#statusChip') === '待主管审核' && await text(page, '#recordCount') === '0 条', true);
      rec.observations.push('空原因（含纯空格）提交均被拦截，对话框保持打开并显示「请填写驳回原因后再提交。」；状态、记录、待审数均不变。');
    } finally {
      await opened.context.close();
    }
  });

  /* ------------------------------------------------------------------
   * 4) Rejection with a reason succeeds and is queryable; refresh resets demo
   * ------------------------------------------------------------------ */
  await runCase('reject-success', '填写原因后驳回成功：状态显示「已驳回」、记录含原因可回查、刷新恢复初始数据', async (rec) => {
    const opened = await openPage(browser, 1366, 768);
    const { page } = opened;
    const reason = '食用油单价与当前有效供货条件报价不一致，请核对后重新提交。';
    try {
      await page.locator('#rejectBtn').click();
      await page.waitForTimeout(150);
      await page.locator('#rejectReason').fill(reason);
      await page.waitForTimeout(80);
      expectCheck(rec, '原因字数计数已更新', (await text(page, '#rejectReasonCount')) !== '0/200', await text(page, '#rejectReasonCount'));
      await page.locator('#confirmReject').click();
      await page.waitForTimeout(320);

      expectCheck(rec, '驳回后对话框已关闭', await page.locator('#rejectDialog').evaluate((d) => !d.open), true);
      expectCheck(rec, '状态显示「已驳回」', await text(page, '#statusChip') === '已驳回', await text(page, '#statusChip'));
      expectCheck(rec, '队列状态显示「已驳回」', await text(page, '.order-card[data-order="CG-001"] [data-status]') === '已驳回', await text(page, '.order-card[data-order="CG-001"] [data-status]'));
      expectCheck(rec, '结果提示条可见且含「已驳回」', await page.locator('#resultBanner').isVisible() && (await text(page, '#resultBanner')).includes('已驳回'), await text(page, '#resultBanner'));
      expectCheck(rec, '审批记录恰好 1 条', await text(page, '#recordCount') === '1 条', await text(page, '#recordCount'));
      const recordText = await text(page, '#recordBody');
      expectCheck(rec, '审批记录含驳回原因', recordText.includes(reason), recordText.replace(/\n/g, ' | '));
      expectCheck(rec, '审批记录含操作人、时间、原版本与未生效额度释放', recordText.includes('张思远') && recordText.includes('采购主管') && recordText.includes('V1') && recordText.includes('未生效额度'), true);
      expectCheck(rec, '操作按钮锁定', await page.locator('#approveBtn').isDisabled() && await page.locator('#rejectBtn').isDisabled(), true);
      await page.evaluate(() => document.getElementById('rejectBtn').click());
      await page.waitForTimeout(100);
      expectCheck(rec, '重复操作后记录仍为 1 条', await text(page, '#recordCount') === '1 条', await text(page, '#recordCount'));

      const file = await shot(page, 'screenshots/evidence/reject-success-1366x768.png', true);
      rec.evidence.push(file);

      await page.locator('.order-card[data-order="CG-002"]').click();
      await page.waitForTimeout(160);
      await page.locator('.order-card[data-order="CG-001"]').click();
      await page.waitForTimeout(160);
      expectCheck(rec, '切换两单后仍可回查驳回原因', (await text(page, '#recordBody')).includes(reason), (await text(page, '#recordBody')).replace(/\n/g, ' | '));

      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(260);
      expectCheck(rec, '刷新后恢复默认 CG-001', await text(page, '#detailOrderNo') === 'CG-001', await text(page, '#detailOrderNo'));
      expectCheck(rec, '刷新后状态恢复待主管审核', await text(page, '#statusChip') === '待主管审核', await text(page, '#statusChip'));
      expectCheck(rec, '刷新后审批记录清空', await text(page, '#recordCount') === '0 条', await text(page, '#recordCount'));
      expectCheck(rec, '刷新后待审数恢复 2', await text(page, '#queueCount') === '待审 2', await text(page, '#queueCount'));
      expectCheck(rec, '刷新后总额恢复 50,000.00', await text(page, '#detailTotal') === '¥50,000.00', await text(page, '#detailTotal'));
      rec.observations.push('填写原因后驳回成功，状态「已驳回」，记录含原因/操作人/时间/原版本 V1 与额度释放说明；切换两单再回查原因仍在；刷新回到 CG-001 待审初始数据。');
    } finally {
      await opened.context.close();
    }
  });

  /* ------------------------------------------------------------------
   * 5) Keyboard operation, visible focus, dialog focus trap
   * ------------------------------------------------------------------ */
  await runCase('keyboard-focus', '键盘操作与可见焦点：Tab/Enter/Space 可审批，驳回对话框焦点受控且 3px 焦点环可见', async (rec) => {
    const opened = await openPage(browser, 1366, 768);
    const { page } = opened;
    try {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(220);
      const skipInfo = await page.evaluate(() => {
        const el = document.activeElement;
        const style = getComputedStyle(el);
        return { cls: el.className, top: el.getBoundingClientRect().top, outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, outlineColor: style.outlineColor };
      });
      expectCheck(rec, '首个 Tab 焦点是跳转链接', String(skipInfo.cls).includes('skip-link'), skipInfo);
      expectCheck(rec, '跳转链接获得 3px 实线焦点环', skipInfo.outlineStyle === 'solid' && skipInfo.outlineWidth === '3px', skipInfo);
      expectCheck(rec, '跳转链接聚焦后进入可视区域', skipInfo.top >= 0 && skipInfo.top < 60, skipInfo.top);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(100);
      expectCheck(rec, '回车跳转到主内容', await page.evaluate(() => document.activeElement.id) === 'main-content', await page.evaluate(() => document.activeElement.id));

      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(220);
      const stops = [];
      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('Tab');
        stops.push(await page.evaluate(() => {
          const el = document.activeElement;
          const s = getComputedStyle(el);
          return { id: el.id, cls: el.className, outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor };
        }));
      }
      expectCheck(rec, 'Tab 顺序覆盖跳转、两张单、重置、驳回、批准', stops.map((s) => s.id).join(',') === ',,,resetDemo,rejectBtn,approveBtn', stops.map((s) => s.id));
      expectCheck(rec, '每个可交互元素都有 3px 可见焦点环', stops.every((s) => s.outlineStyle === 'solid' && s.outlineWidth === '3px'), stops);
      const ring = await effectiveContrastForElement(page, '#approveBtn');
      expectCheck(rec, '焦点环与背景对比度至少 3:1', ring && ring.ratio >= 3, ring);
      const focusFile = await shot(page, 'screenshots/evidence/keyboard-focus-1366x768.png', false);
      rec.evidence.push(focusFile);

      await page.keyboard.press('Space');
      await page.waitForTimeout(300);
      expectCheck(rec, '空格键批准生效为「已下达」', await text(page, '#statusChip') === '已下达', await text(page, '#statusChip'));

      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(220);
      for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab');
      expectCheck(rec, 'Tab 到驳回按钮', await page.evaluate(() => document.activeElement.id) === 'rejectBtn', await page.evaluate(() => document.activeElement.id));
      await page.keyboard.press('Enter');
      await page.waitForTimeout(160);
      expectCheck(rec, '回车打开驳回对话框', await page.locator('#rejectDialog').evaluate((d) => d.open), true);
      expectCheck(rec, '对话框打开后焦点在原因输入框', await page.evaluate(() => document.activeElement.id) === 'rejectReason', await page.evaluate(() => document.activeElement.id));

      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      const tab3 = await page.evaluate(() => document.activeElement.id);
      expectCheck(rec, 'Tab 在对话框三个焦点元素间循环（1）', tab3 === 'confirmReject', tab3);
      const dialogRing = await effectiveContrastForElement(page, '#confirmReject');
      expectCheck(rec, '对话框按钮焦点环可见', dialogRing && dialogRing.outlineStyle === 'solid' && dialogRing.outlineWidth === '3px', dialogRing);
      await page.keyboard.press('Tab');
      const tab4 = await page.evaluate(() => document.activeElement.id);
      expectCheck(rec, 'Tab 在对话框三个焦点元素间循环（2）', tab4 === 'rejectReason', tab4);

      await page.keyboard.insertText('单价与有效供货条件报价不一致，请核对后重新提交。');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      expectCheck(rec, '键盘移动到确认驳回按钮', await page.evaluate(() => document.activeElement.id) === 'confirmReject', await page.evaluate(() => document.activeElement.id));
      await page.keyboard.press('Enter');
      await page.waitForTimeout(320);
      expectCheck(rec, '键盘提交驳回成功', await text(page, '#statusChip') === '已驳回', await text(page, '#statusChip'));
      expectCheck(rec, '键盘驳回记录含原因', (await text(page, '#recordBody')).includes('单价与有效供货条件报价不一致'), true);
      rec.observations.push('键盘：Tab 覆盖跳转链接、两单、重置、驳回、批准；Enter/Space 可操作；焦点环 3px 实线；驳回对话框焦点循环受控，Esc 可关闭并回到驳回按钮。');
    } finally {
      await opened.context.close();
    }
  });

  /* ------------------------------------------------------------------
   * 6) Required initial screenshots at 1366x768 and 1920x1080
   * ------------------------------------------------------------------ */
  const requiredScreenshots = [];
  await runCase('initial-screenshots', 'CG-001 初始截图：1366×768 与 1920×1080 各一张，默认状态正确', async (rec) => {
    for (const spec of [
      { width: 1366, height: 768, file: 'screenshots/cg-001-initial-1366x768.png' },
      { width: 1920, height: 1080, file: 'screenshots/cg-001-initial-1920x1080.png' }
    ]) {
      const opened = await openPage(browser, spec.width, spec.height);
      const { page } = opened;
      try {
        expectCheck(rec, `${spec.width}×${spec.height} 默认打开 CG-001`, await text(page, '#detailOrderNo') === 'CG-001', await text(page, '#detailOrderNo'));
        expectCheck(rec, `${spec.width}×${spec.height} 初始状态待审`, await text(page, '#statusChip') === '待主管审核', await text(page, '#statusChip'));
        expectCheck(rec, `${spec.width}×${spec.height} 初始总额 50,000.00`, await text(page, '#detailTotal') === '¥50,000.00', await text(page, '#detailTotal'));
        const dims = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight, innerWidth: window.innerWidth, innerHeight: window.innerHeight }));
        expectCheck(rec, `${spec.width}×${spec.height} 无横向溢出`, dims.scrollWidth === spec.width, dims);
        const file = await shot(page, spec.file, false);
        const size = pngSize(file);
        expectCheck(rec, `${spec.width}×${spec.height} 截图尺寸正确`, size.width === spec.width && size.height === spec.height, size);
        expectCheck(rec, `${spec.width}×${spec.height} 仅本地文件请求`, opened.requests.every((url) => url.startsWith('file://')) && opened.failedRequests.length === 0, { requests: opened.requests, failed: opened.failedRequests });
        expectCheck(rec, `${spec.width}×${spec.height} 无页面脚本错误`, opened.pageErrors.length === 0, opened.pageErrors);
        requiredScreenshots.push({ path: path.join(OUT, spec.file), width: size.width, height: size.height, bytes: fs.statSync(file).size, sha256: sha256(file) });
      } finally {
        await opened.context.close();
      }
    }
  });

  /* ------------------------------------------------------------------
   * 7) Contrast, live status text, placeholder, offline file load
   * ------------------------------------------------------------------ */
  await runCase('a11y-offline', '对比度 ≥ 4.5:1、文字状态提示、占位符对比度与断网双击加载', async (rec) => {
    const opened = await openPage(browser, 1366, 768);
    const { page } = opened;
    try {
      const initialScan = await scanContrast(page);
      expectCheck(rec, '初始页面可见文字对比度全部 ≥ 4.5:1', initialScan.failures.length === 0, initialScan.failures.slice(0, 5));
      expectCheck(rec, '初始页面最差对比度仍高于 4.5:1', initialScan.worst[0] && initialScan.worst[0].ratio >= 4.5, initialScan.worst[0]);

      const placeholder = await page.evaluate(() => {
        const textarea = document.getElementById('rejectReason');
        const style = getComputedStyle(textarea, '::placeholder');
        return { color: style.color, background: getComputedStyle(textarea).backgroundColor };
      });
      const pFg = parseColor(placeholder.color);
      const pBg = parseColor(placeholder.background);
      expectCheck(rec, '驳回原因占位文字对比度 ≥ 4.5:1', pFg && pBg && contrastRatio(pFg, pBg) >= 4.5, { placeholder: placeholder, ratio: pFg && pBg ? Math.round(contrastRatio(pFg, pBg) * 100) / 100 : null });

      await page.locator('#rejectBtn').click();
      await page.waitForTimeout(140);
      await page.locator('#confirmReject').click();
      await page.waitForTimeout(160);
      const modalScan = await scanContrast(page);
      expectCheck(rec, '驳回对话框与错误提示对比度全部 ≥ 4.5:1', modalScan.failures.length === 0, modalScan.failures.slice(0, 5));
      expectCheck(rec, '空原因错误使用 alert 文本角色', await page.locator('#reasonError').getAttribute('role') === 'alert' && await page.locator('#reasonError').isVisible(), true);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(140);

      const statusRegions = await page.evaluate(() => ({
        bannerRole: document.getElementById('resultBanner').getAttribute('role'),
        bannerLive: document.getElementById('resultBanner').getAttribute('aria-live'),
        srRole: document.getElementById('srStatus').getAttribute('role'),
        srLive: document.getElementById('srStatus').getAttribute('aria-live')
      }));
      expectCheck(rec, '结果提示条和屏幕阅读器状态区均为 status live region', statusRegions.bannerRole === 'status' && statusRegions.bannerLive === 'polite' && statusRegions.srRole === 'status' && statusRegions.srLive === 'polite', statusRegions);

      await page.locator('#approveBtn').click();
      await page.waitForTimeout(300);
      const approvedScan = await scanContrast(page);
      expectCheck(rec, '批准后状态页面可见文字对比度全部 ≥ 4.5:1', approvedScan.failures.length === 0, approvedScan.failures.slice(0, 5));
      expectCheck(rec, '批准后可见文字状态提示存在', await page.locator('#resultBanner').isVisible() && (await text(page, '#resultBanner')).includes('已下达'), await text(page, '#resultBanner'));
      rec.observations.push('对比度扫描（初始/弹窗/批准后）均 0 失败；初始最差 ' + initialScan.worst[0].ratio + ':1，批准后最差 ' + approvedScan.worst[0].ratio + ':1；占位符 ' + (pFg && pBg ? Math.round(contrastRatio(pFg, pBg) * 100) / 100 : 'n/a') + ':1。');
    } finally {
      await opened.context.close();
    }

    const offlineContext = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
    await offlineContext.setOffline(true);
    const offlinePage = await offlineContext.newPage();
    const offlineErrors = [];
    offlinePage.on('pageerror', (error) => offlineErrors.push(String(error.message || error)));
    try {
      await offlinePage.goto(FILE_URL, { waitUntil: 'load', timeout: 10000 });
      await offlinePage.waitForTimeout(220);
      expectCheck(rec, '断网状态可加载本地 index.html', await text(offlinePage, '#detailOrderNo') === 'CG-001', await text(offlinePage, '#detailOrderNo'));
      expectCheck(rec, '断网加载无脚本错误', offlineErrors.length === 0, offlineErrors);
      rec.observations.push('断网（context.setOffline(true)）后加载 file:///index.html 成功，页面默认打开 CG-001。');
    } finally {
      await offlineContext.close();
    }
  });

  /* ------------------------------------------------------------------
   * Summaries
   * ------------------------------------------------------------------ */
  const failed = cases.filter((c) => !c.pass);
  const payload = {
    generatedAt: new Date().toISOString(),
    startedAt,
    page: FILE_URL,
    browser: 'Chromium ' + browserVersion,
    requiredScreenshots,
    fourResults: cases.filter((c) => ['approve-cg-001', 'approve-cg-002', 'reject-empty-blocked', 'reject-success'].includes(c.id)).map((c) => ({
      id: c.id,
      title: c.title,
      pass: c.pass,
      observations: c.observations,
      evidence: c.evidence,
      checks: c.checks
    })),
    additionalResults: cases.filter((c) => !['approve-cg-001', 'approve-cg-002', 'reject-empty-blocked', 'reject-success'].includes(c.id)),
    allCases: cases,
    passedCases: cases.length - failed.length,
    totalCases: cases.length,
    pass: failed.length === 0,
    checksFailed: failed.map((c) => ({ id: c.id, error: c.error }))
  };
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(payload, null, 2), 'utf8');

  console.log('\nSummary: ' + payload.passedCases + '/' + payload.totalCases + ' cases passed');
  console.log('Results: ' + RESULTS_FILE);
  console.log('Required screenshots:');
  requiredScreenshots.forEach((s) => console.log('  ' + s.path + '  ' + s.width + 'x' + s.height));

  await browser.close();
  if (!payload.pass) {
    console.error('One or more checks failed.');
    process.exit(1);
  }
})();
