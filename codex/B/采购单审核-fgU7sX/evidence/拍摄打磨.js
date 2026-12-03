async page => {
  await page.setViewportSize({width:1366,height:768});
  await page.reload();
  await page.screenshot({path:'evidence/第一轮-CG-001.png'});
  await page.locator('[data-order="CG-002"]').click();
  await page.screenshot({path:'evidence/第一轮-CG-002.png'});
  await page.getByRole('button',{name:'批准',exact:true}).click();
  await page.screenshot({path:'evidence/第一轮-批准确认.png'});
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'驳回',exact:true}).click();
  await page.getByRole('button',{name:'确认驳回',exact:true}).click();
  await page.screenshot({path:'evidence/第一轮-原因错误.png'});
  await page.keyboard.press('Escape');
  await page.reload();
  await page.setViewportSize({width:1920,height:1080});
  await page.screenshot({path:'evidence/第一轮-宽屏.png'});
}
