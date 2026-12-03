/* Run from any directory with Node.js and Playwright. Set CHROME_PATH for another Chrome install. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let playwright;
try {
  playwright = require('playwright');
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error;
  playwright = require(path.resolve(path.dirname(process.execPath), '../lib/node_modules/playwright'));
}

const output = path.resolve(__dirname, '..');
const screenshots = path.join(output, 'screenshots');
const evidence = [];
const results = [];
const target = pathToFileURL(path.join(output, 'index.html')).href;
const sizeList = [{ width: 1440, height: 900 }, { width: 1366, height: 768 }];
const viewportLabel = size => size.width + '×' + size.height;
const errorText = error => error instanceof Error ? error.message : String(error);

async function runFlow(browser, viewport) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, offline: true, reducedMotion: 'reduce',
    locale: 'zh-CN', timezoneId: 'Asia/Shanghai'
  });
  const page = await context.newPage();
  page.setDefaultTimeout(3500);
  const remote = [];
  const errors = [];
  const visited = [];
  const report = { size: viewportLabel(viewport), remote, errors, visited, checks: [] };
  results.push(report);
  page.on('request', req => { if (/^(https?|wss?):/.test(req.url())) remote.push(req.url()); });
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', req => errors.push(req.url() + ' ' + req.failure()?.errorText));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

  const action = key => page.locator('[data-action="' + key + '"]:visible').first();
  const main = () => page.locator('main:visible').innerText();
  const dialog = () => page.locator('dialog:visible');
  const has = async (locator, value) => assert.match(await locator.innerText(), value);
  const click = key => action(key).click();
  const firstViewport = viewport.width === 1440;
  async function expectState(expected) {
    const container = page.locator('main[data-state]:visible');
    assert.equal(await container.getAttribute('data-state'), expected, (await main()).slice(0, 340));
  }
  async function layout(label) {
    const measurements = await page.evaluate(() => {
      const mainButtons = [...document.querySelectorAll('main [data-action]')].filter(el => {
        const key = el.getAttribute('data-action');
        return ['approve', 'reject', 'submit', 'resubmit'].includes(key) && el.getClientRects().length;
      });
      return {
        width: innerWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth,
        documentHeight: document.documentElement.scrollHeight,
        buttonBounds: mainButtons.map(el => {
          const r = el.getBoundingClientRect();
          return { text: el.innerText, left: Math.floor(r.left), top: Math.floor(r.top),
            right: Math.ceil(r.right), bottom: Math.ceil(r.bottom) };
        })
      };
    });
    assert.equal(measurements.width, viewport.width);
    assert.equal(measurements.height, viewport.height);
    assert.ok(measurements.documentWidth <= viewport.width, '横向溢出 ' + label);
    visited.push({ label, ...measurements });
  }
  async function screenshot(file, label) {
    await page.evaluate(async () => { await document.fonts.ready; });
    const image = await page.screenshot({ path: path.join(screenshots, file), animations: 'disabled' });
    assert.equal(image.readUInt32BE(16), viewport.width);
    assert.equal(image.readUInt32BE(20), viewport.height);
    evidence.push({ file, label, size: viewportLabel(viewport) });
  }
  async function selectRole(role) {
    await click('roles');
    await page.locator('[data-role="' + role + '"]:visible').click();
  }
  async function selectOrder(id) {
    await click('orders');
    await page.locator('[data-order="' + id + '"]:visible').click();
  }
  async function reset(mode) {
    await click('reset');
    await page.locator('[data-mode="' + mode + '"]:visible').click();
  }
  async function closeDialog() {
    const close = dialog().locator('[data-action=close]:visible').first();
    if (await close.count()) await close.click();
    else await page.keyboard.press('Escape');
    assert.equal(await dialog().count(), 0);
  }
  async function commit(key, double = false) {
    await click(key);
    const confirm = action('confirm');
    if (double) {
      // Two physical clicks at the same location. The second click runs after the first has redrawn the page.
      const box = await confirm.boundingBox();
      assert.ok(box, '确认按钮未显示');
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 15 });
    } else {
      await confirm.click();
    }
  }
  async function retry(expected) {
    await click('retry');
    await has(page.locator('#toast'), /已返回原结果/);
    if (await dialog().count()) await closeDialog();
    await expectState(expected);
  }
  async function readDialog(key) {
    await click(key);
    const text = await dialog().innerText();
    await closeDialog();
    return text;
  }
  async function checkEmptySupplier(role) {
    await selectRole(role);
    const text = await main();
    assert.doesNotMatch(text, /CG-00[12]|30,000|20,000|50,000|一级大豆油|东北粳米|高筋小麦粉/);
    assert.match(text, /暂无|尚无|尚未|没有|无已下达/);
    await layout('供方获批前空态');
  }
  async function supplierTask(role, own, blocked, amounts, commodity, hidden) {
    await selectRole(role);
    const scan = async () => {
      const text = await main();
      assert.doesNotMatch(text, new RegExp(blocked + '|50,000|采购主管|销售价|销售单价|' + hidden));
      return text;
    };
    let text = await scan();
    const ids = await page.locator('[data-task]:visible').evaluateAll(elements => elements.map(el => el.dataset.task));
    assert.equal(new Set(ids).size, ids.length, '任务号重复');
    assert.equal(ids.length, 2, '两笔获批单各产生一个本方任务');
    const seen = new Set();
    for (const id of ids) {
      await page.locator('[data-task="' + id + '"]:visible').click();
      text = await scan();
      assert.match(text, new RegExp(own));
      assert.match(text, new RegExp(commodity));
      const detail = page.locator('.supply-detail');
      const orderId = (await detail.locator('h2').first().innerText()).trim();
      assert.ok(Object.hasOwn(amounts, orderId), '任务对应正确采购单');
      assert.ok(!seen.has(orderId), '同一采购单在相同仓、日只有一个本方任务');
      seen.add(orderId);
      const total = await detail.locator('.maptotal strong').innerText();
      assert.equal(total.replace(/\s/g, ''), '¥' + amounts[orderId]);
    }
    assert.equal(seen.size, 2);
    await layout('本方任务 · ' + own);
    return ids;
  }
  async function rejectAt(role, reason) {
    await selectRole(role);
    await click('reject');
    await action('confirm').click();
    await has(dialog().locator('#error'), /填写|不能为空/);
    await page.locator('#reason').fill(reason);
    await action('confirm').click();
    await expectState('rejected');
    assert.match(await readDialog('history'), new RegExp(reason));
  }
  async function record(label, steps) {
    try {
      await steps();
      report.checks.push({ label, pass: true });
    } catch (error) {
      report.checks.push({ label, pass: false, error: errorText(error) });
      throw new Error(report.size + ' / ' + label + '\n' + errorText(error), { cause: error });
    }
  }

  try {
    await page.goto(target, { waitUntil: 'networkidle' });
    await record('初始状态与角色权限', async () => {
      await expectState('pending');
      assert.match(await main(), /CG-002/);
      assert.match(await main(), /50,000\.01/);
      await layout('默认主管审核 CG-002');
      if (firstViewport) await screenshot('01-supervisor.png', '初始主管审核 CG-002');
      await checkEmptySupplier('supplierA');
      if (!firstViewport) await screenshot('02-supplier-empty.png', '获批前供应商任务为空');
      await checkEmptySupplier('supplierB');
      await selectRole('buyer');
      assert.equal(await action('approve').count(), 0);
      await selectRole('finance');
      assert.equal(await action('approve').count(), 0);
    });
    await record('两笔草稿提交与重试', async () => {
      await reset('start');
      await expectState('draft');
      await selectOrder('CG-001');
      assert.match(await main(), /自动缺口/);
      await commit('submit', true);
      await expectState('pending');
      const history = await readDialog('history');
      await retry('pending');
      assert.equal(await readDialog('history'), history, '重试提交没有追加审批记录');
      await selectOrder('CG-002');
      assert.match(await main(), /手动补库/);
      await commit('submit');
      await expectState('pending');
    });
    await record('50,000.00 元主管直达并按供方拆发', async () => {
      await selectRole('supervisor');
      await selectOrder('CG-001');
      await expectState('pending');
      assert.match(await main(), /50,000\.00/);
      await commit('approve', true);
      await expectState('issued');
      const history = await readDialog('history');
      await retry('issued');
      assert.equal(await readDialog('history'), history);
      await layout('CG-001 已下达');
      if (firstViewport) await screenshot('03-boundary-issued.png', 'CG-001 恰好 50,000.00 元，主管通过后已下达');
      for (const [role, otherName, mine] of [
        ['supplierA', '乙供方', /30,000\.00/], ['supplierB', '甲供方', /20,000\.00/]
      ]) {
        await selectRole(role);
        const text = await main();
        assert.doesNotMatch(text, new RegExp(otherName + '|CG-002|50,000'));
        assert.match(text, mine);
        assert.equal(await page.locator('[data-task]:visible').count(), 1);
      }
    });
    await record('50,000.01 元独立财务复核与重复审批', async () => {
      await selectRole('supervisor');
      await selectOrder('CG-002');
      await commit('approve', true);
      await expectState('finance');
      assert.equal(await action('approve').count(), 0);
      await retry('finance');
      await selectRole('buyer');
      assert.equal(await action('approve').count(), 0);
      await selectRole('supplierB');
      assert.doesNotMatch(await main(), /CG-002|20,000\.01|50,000/);
      await selectRole('finance');
      await selectOrder('CG-002');
      await expectState('finance');
      await layout('财务办理 CG-002');
      if (!firstViewport) await screenshot('04-finance.png', 'CG-002 转交另一名财务人员复核');
      await commit('approve', true);
      await expectState('issued');
      const ledger = await readDialog('history');
      await retry('issued');
      assert.equal(await readDialog('history'), ledger);
      assert.match(ledger, /财务/);
      assert.match(ledger, /林珂/);
      assert.match(ledger, /沈晴/);
    });
    await record('两家供应商的独立任务、金额与字段', async () => {
      const a = await supplierTask('supplierA', '甲供方', '乙供方',
        { 'CG-001': '30,000.00', 'CG-002': '30,000.00' }, '东北粳米', '一级大豆油|高筋小麦粉|20,000');
      const b = await supplierTask('supplierB', '乙供方', '甲供方',
        { 'CG-001': '20,000.00', 'CG-002': '20,000.01' }, '一级大豆油', '东北粳米|30,000');
      assert.equal(new Set([...a, ...b]).size, 4, '四项任务各有独立任务号');
      if (firstViewport) await screenshot('05-supplier-tasks.png', '乙供方只能查看本方已下达任务');
    });
    await record('主管驳回、缺口占用释放、保留旧版并重提', async () => {
      await reset('review');
      await selectOrder('CG-001');
      const before = await readDialog('facts');
      for (const scope of ['报价', '缺口']) {
        assert.ok(before.includes(scope + '待审占用 600 袋'));
        assert.ok(before.includes(scope + '待审占用 250 桶'));
      }
      const reason = '请核实缺口数量与到货安排';
      await rejectAt('supervisor', reason);
      const after = await readDialog('facts');
      for (const scope of ['报价', '缺口']) {
        assert.ok(after.includes(scope + '待审占用 0 袋'));
        assert.ok(after.includes(scope + '待审占用 0 桶'));
      }
      assert.notEqual(before, after);
      await selectRole('buyer');
      await selectOrder('CG-001');
      await click('resubmit');
      await page.locator('#note').fill('已复核两条缺口数量并确认到货安排');
      await action('confirm').click();
      await expectState('pending');
      assert.match(await main(), /V2/);
      const restored = await readDialog('facts');
      for (const scope of ['报价', '缺口']) {
        assert.ok(restored.includes(scope + '待审占用 600 袋'));
        assert.ok(restored.includes(scope + '待审占用 250 桶'));
      }
      const note = await readDialog('history');
      assert.match(note, new RegExp(reason));
      assert.match(note, /V1/);
      assert.match(note, /V2/);
      assert.match(note, /释放/);
      await click('history');
      if (firstViewport) await screenshot('06-revision-history.png', '主管驳回后重提，保留原版、原因与释放记录');
      const version = dialog().locator('[data-version]').first();
      assert.ok(await version.count(), '历史原版可打开');
      await version.click();
      await has(dialog(), /V1/);
      await has(dialog(), /50,000\.00/);
      await has(dialog(), /林珂/);
      await has(dialog(), new RegExp(reason));
      await has(dialog(), /600 袋/);
      if (await dialog().count()) await closeDialog();
      await selectRole('supervisor');
      await selectOrder('CG-001');
      await commit('approve');
      await expectState('issued');
    });
    await record('财务驳回后降额重提，按新整单重新路由', async () => {
      await reset('review');
      await commit('approve');
      await expectState('finance');
      const reason = '请按复核后的补库数量调整';
      await rejectAt('finance', reason);
      await checkEmptySupplier('supplierB');
      await selectRole('buyer');
      await selectOrder('CG-002');
      await click('resubmit');
      const quantities = page.locator('input[data-qty]');
      const rice = quantities.first();
      assert.equal(await rice.inputValue(), '600');
      await rice.fill('599');
      await page.locator('#note').fill('补库首行调减 1 袋，保留其他行');
      await action('confirm').click();
      await expectState('pending');
      assert.match(await main(), /49,950\.01/);
      await selectRole('supervisor');
      await selectOrder('CG-002');
      await layout('CG-002 V2 变更后的审批路径');
      if (!firstViewport) await screenshot('07-recalculated.png', 'CG-002 V2 降至 49,950.01 元，重新进入主管审核');
      await commit('approve');
      await expectState('issued');
      const history = await readDialog('history');
      assert.match(history, new RegExp(reason));
      assert.match(history, /V2/);
    });
    await record('恢复初始场景与离线加载', async () => {
      await reset('review');
      await expectState('pending');
      assert.match(await main(), /CG-002/);
      assert.match(await main(), /50,000\.01/);
      assert.doesNotMatch(await main(), /49,950\.01/);
      assert.deepEqual(remote, []);
      assert.deepEqual(errors, []);
    });
  } finally {
    await context.close();
  }
}

async function main() {
  await fs.mkdir(screenshots, { recursive: true });
  const chrome = process.env.CHROME_PATH ||
    (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined);
  const browser = await playwright.chromium.launch({ executablePath: chrome, headless: true });
  const version = browser.version();
  try {
    for (const size of sizeList) {
      await runFlow(browser, size);
    }
  } finally {
    const result = { version, offline: true, protocol: 'file:', results, screenshots: evidence };
    await fs.writeFile(path.join(__dirname, 'results.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result.results.map(r => ({ size: r.size, checks: r.checks })), null, 2));
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
