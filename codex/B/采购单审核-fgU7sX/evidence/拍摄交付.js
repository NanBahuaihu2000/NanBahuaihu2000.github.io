async page => {
  await page.context().setOffline(true);
  await page.setViewportSize({width:1366,height:768});
  await page.reload();
  await page.screenshot({path:'CG-001-1366x768.png'});
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.screenshot({path:'evidence/第二轮-批准确认.png'});
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.screenshot({path:'evidence/第二轮-原因错误.png'});
  await page.reload();
  await page.setViewportSize({width:1920,height:1080});
  await page.screenshot({path:'CG-001-1920x1080.png'});
  await page.setViewportSize({width:375,height:812});
  await page.screenshot({path:'evidence/第二轮-窄屏.png',fullPage:true});
  await page.setViewportSize({width:1440,height:900});
  await page.screenshot({path:'evidence/第二轮-1440x900.png'});
}
