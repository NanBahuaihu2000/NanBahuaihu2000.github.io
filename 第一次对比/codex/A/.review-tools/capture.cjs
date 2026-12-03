const fs = require('node:fs/promises')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require(path.resolve(path.dirname(process.execPath), '../lib/node_modules/playwright'))

const workspace = path.resolve(__dirname, '..')
const smoke = process.argv.includes('--smoke')
const viewport = { width: 1440, height: 900 }
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

async function capture(browser, html, png) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, locale: 'zh-CN', timezoneId: 'Asia/Shanghai',
    offline: true, reducedMotion: 'reduce'
  })
  try {
    const page = await context.newPage()
    const errors = []
    const remote = []
    const failed = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', event => { if (event.type() === 'error') errors.push(event.text()) })
    page.on('request', request => { if (/^(https?|wss?):/.test(request.url())) remote.push(request.url()) })
    page.on('requestfailed', request => failed.push({ url: request.url(), reason: request.failure()?.errorText }))
    await page.goto(pathToFileURL(html).href, { waitUntil: 'networkidle' })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    const layout = await page.evaluate(() => {
      const visible = element => {
        const rect = element.getBoundingClientRect()
        if (!rect.width || !rect.height || rect.top < 0 || rect.left < 0 || rect.bottom > innerHeight || rect.right > innerWidth) return false
        const style = getComputedStyle(element)
        if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
        return hit && (element.contains(hit) || hit.contains(element))
      }
      const controls = Array.from(document.querySelectorAll('button,[role="button"],a,input[type="submit"]'))
        .map(element => ({
          label: (element.innerText || element.value || element.getAttribute('aria-label') || '').trim(),
          visible: visible(element),
          disabled: Boolean(element.disabled || element.getAttribute('aria-disabled') === 'true')
        })).filter(item => /驳回|通过|同意/.test(item.label))
      const text = document.body.innerText
      return {
        viewport: [innerWidth, innerHeight],
        document: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
        cg002: text.includes('CG-002'),
        supervisor: text.includes('采购主管'),
        amount: /50,000\.01/.test(text),
        approvalActions: controls,
        horizontalOverflow: document.documentElement.scrollWidth > innerWidth
      }
    })
    const image = await page.screenshot({ path: png, animations: 'disabled', scale: 'css' })
    const dimensions = [image.readUInt32BE(16), image.readUInt32BE(20)]
    const visible = layout.approvalActions.filter(item => item.visible && !item.disabled)
    const pass = !errors.length && !remote.length && !failed.length && layout.cg002 && layout.supervisor &&
      layout.amount && !layout.horizontalOverflow && visible.some(item => /驳回/.test(item.label)) &&
      visible.some(item => /通过|同意/.test(item.label)) && dimensions.join(',') === '1440,900'
    return { file: path.basename(png), dimensions, ...layout, errors, failed, remote, pass }
  } finally { await context.close() }
}

async function main() {
  process.env.TMPDIR = path.join(__dirname, 'chrome-tmp')
  await fs.mkdir(process.env.TMPDIR, { recursive: true })
  const folder = smoke ? __dirname : path.join(workspace, 'design-demos')
  const names = smoke ? ['sample'] : ['a', 'b', 'c']
  if (smoke) {
    await fs.writeFile(path.join(folder, 'sample.html'), '<!doctype html><meta charset="utf-8"><h1>采购主管审核 CG-002</h1><p>¥50,000.01</p><button>驳回</button><button>审核通过</button>')
  }
  const browser = await chromium.launch({ executablePath: chrome, headless: true })
  try {
    const results = []
    for (const name of names) {
      results.push(await capture(browser, path.join(folder, name + '.html'), path.join(folder, name + '.png')))
    }
    const report = { browser: browser.version(), results }
    console.log(JSON.stringify(report, null, 2))
    if (!smoke) await fs.writeFile(path.join(__dirname, 'browser-results.json'), JSON.stringify(report, null, 2))
    if (results.some(item => !item.pass)) process.exitCode = 1
  } finally { await browser.close() }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
