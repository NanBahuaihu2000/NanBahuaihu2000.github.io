async page => {
  const assert = (condition, message) => { if (!condition) throw Error(message); };
  const errors = [];
  const network = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) network.push(request.url()); });
  await page.context().setOffline(true);
  await page.reload();
  const get = name => page.getByRole('button',{name,exact:true});
  const testContrast = async state => {
    const result = await page.evaluate(() => {
      const activeDialog = document.querySelector('dialog[open]');
      const root = activeDialog || document.body;
      const colors = new Map();
      const rgb = color => color.match(/[\d.]+/g).map(Number);
      const luminance = color => rgb(color).slice(0,3).map(value => {
        value /= 255;
        return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
      }).reduce((sum, value, index) => sum + value * [.2126,.7152,.0722][index],0);
      const ratio = (first,second) => {
        const values = [first,second].map(luminance).sort((a,b)=>b-a);
        return (values[0]+.05)/(values[1]+.05);
      };
      const elements = [...root.querySelectorAll('*')].filter(el =>
        el.getClientRects().length && !el.closest('.sr-only') &&
        [...el.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()));
      for (const el of elements) {
        const fg = getComputedStyle(el).color;
        let bg;
        for (let parent = el; parent; parent = parent.parentElement) {
          bg = getComputedStyle(parent).backgroundColor;
          if (bg !== 'rgba(0, 0, 0, 0)') break;
        }
        if (!colors.has(fg + bg)) colors.set(fg+bg,{sample:el.textContent.trim(),fg,bg,value:ratio(fg,bg)});
      }
      return [...colors.values()].sort((a,b)=>a.value-b.value);
    });
    assert(result.length > 0, state + ' 无颜色样本');
    const minimum = result[0];
    assert(minimum.value >= 4.5, state + ' 对比度不足 ' + JSON.stringify(minimum));
    return state + ' | ' + result.length + ' 组正文颜色，最低 ' + minimum.value.toFixed(2) + ':1（' + minimum.sample + '）';
  };
  const notes = [];
  for (const [width,height] of [[1366,768],[1920,1080],[1440,900],[375,812]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(narrow => document.querySelector('.table-wrap').tabIndex === (narrow ? 0 : -1),width === 375);
    const sizes = await page.evaluate(() => ({
      pageWidth:document.documentElement.scrollWidth, tableWidth:document.querySelector('.table-wrap').clientWidth,
      tableContent:document.querySelector('.table-wrap').scrollWidth,
      tableTab:document.querySelector('.table-wrap').tabIndex,
      lastControl:document.querySelector('#approve').getBoundingClientRect().bottom,
      specimen:document.querySelector('.checks').getBoundingClientRect().bottom
    }));
    assert(sizes.pageWidth === width, width + ' 页面横溢');
    if (width >= 1366) {
      assert(sizes.tableWidth === sizes.tableContent, width + ' 桌面表格横溢');
      assert(sizes.lastControl < height && sizes.specimen < height, width + ' 关键内容未完整出现');
    } else {
      assert(sizes.tableTab === 0, '窄屏表格缺少滚动焦点');
    }
    notes.push('布局通过 | ' + width + '×' + height);
  }
  await page.setViewportSize({width:1366,height:768});
  notes.push(await testContrast('CG-001 待审'));
  await page.locator('[data-order="CG-002"]').click();
  notes.push(await testContrast('CG-002 待审'));
  await get('批准').click();
  notes.push(await testContrast('批准确认'));
  await get('确认批准').click();
  notes.push(await testContrast('待财务复核'));
  await page.locator('[data-order="CG-001"]').click();
  await get('驳回').click();
  await get('确认驳回').click();
  notes.push(await testContrast('驳回必填错误'));
  await page.locator('#reason').fill('请核对示例原因。');
  await get('确认驳回').click();
  notes.push(await testContrast('已驳回'));
  await page.reload();
  await get('批准').click();
  await get('确认批准').click();
  notes.push(await testContrast('已下达'));
  await page.reload();
  assert(network.length === 0, '存在外部请求：' + network.join(', '));
  assert(errors.length === 0, errors.join('\n'));
  notes.push('通过 | file:// 离线，外部 HTTP(S) 请求 0，页面异常 0');
  return notes.join('\n');
}
