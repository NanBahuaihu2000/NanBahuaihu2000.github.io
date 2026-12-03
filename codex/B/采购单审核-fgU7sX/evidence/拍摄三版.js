async page => {
  await page.context().setOffline(true);
  await page.setViewportSize({width:1366,height:768});
  const base = new URL('../', page.url().includes('/drafts/') ? page.url() : new URL('drafts/',page.url()));
  for (const direction of ['A','B','C']) {
    await page.goto(new URL('drafts/'+direction+'.html',base).href);
    await page.screenshot({path:'drafts/'+direction+'-1366x768.png'});
    await page.screenshot({path:'drafts/'+direction+'-full.png', fullPage:true});
  }
}
