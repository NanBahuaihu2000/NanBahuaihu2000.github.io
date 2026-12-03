async page => {
  const root = page.url().includes('/drafts/') ? new URL('../',page.url()) : new URL('.',page.url());
  await page.context().setOffline(true);
  await page.setViewportSize({width:1366,height:768});
  await page.goto(new URL('index.html', root).href);
  await page.screenshot({path:'evidence/正式-基线-1366x768.png'});
  await page.setViewportSize({width:1920,height:1080});
  await page.screenshot({path:'evidence/正式-基线-1920x1080.png'});
}
