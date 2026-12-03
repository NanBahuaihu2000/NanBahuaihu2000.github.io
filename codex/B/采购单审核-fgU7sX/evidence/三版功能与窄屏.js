async page => {
  const root = new URL('.',page.url());
  await page.context().setOffline(true);
  await page.setViewportSize({width:1366,height:768});
  for (const direction of ['A','B','C']) {
    await page.goto(new URL('drafts/'+direction+'.html',root).href);
    const approve = page.getByRole('button',{name:'批准',exact:true});
    if (!(await page.locator('#doc-id').innerText()).includes('CG-001')) throw Error(direction+' 默认单据不符');
    await page.locator('[data-order="CG-002"]').click();
    await approve.click();
    await page.getByRole('button',{name:'确认批准',exact:true}).click();
    if (await page.locator('#state').innerText() !== '待财务复核') throw Error(direction+' 批准结果不符');
  }
  await page.goto(new URL('index.html',root).href);
  await page.setViewportSize({width:375,height:812});
  await page.waitForFunction(() => document.querySelector('.table-wrap').tabIndex === 0);
  for (let count = 0; count < 3; count++) await page.keyboard.press('Tab');
  if (!(await page.locator('.table-wrap').evaluate(el=>document.activeElement === el))) throw Error('窄屏 Tab 未聚焦表格');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('.table-wrap').scrollLeft > 0);
  await page.setViewportSize({width:1366,height:768});
  await page.reload();
  return '通过 | A/B/C 均可切单并批准 CG-002；375px 下 Tab 进入表格，方向键可滚动查看行金额';
}
