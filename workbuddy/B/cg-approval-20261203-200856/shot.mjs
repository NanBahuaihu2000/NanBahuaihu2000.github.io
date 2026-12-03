import { chromium } from '/Users/Geoffrey/.agents/skills/huashu-design/node_modules/playwright/index.mjs';
import path from 'path';

const [, , html, out, w = '1440', h = '900', full = '0'] = process.argv;
if (!html || !out) { console.error('usage: node shot.mjs <html> <out.png> [w] [h] [full]'); process.exit(1); }
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto('file://' + path.resolve(html), { waitUntil: 'load' });
await page.waitForTimeout(250);
await page.screenshot({ path: out, fullPage: full === '1' });
console.log('shot: ' + out + '  errors=' + (errors.length ? errors.join(' | ') : 'none'));
await browser.close();
