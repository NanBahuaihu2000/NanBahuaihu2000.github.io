const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(path.resolve(path.dirname(process.execPath),'../lib/node_modules/playwright'));
(async()=>{
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try{
for(const name of ['a','b','c']){
 const ctx=await browser.newContext({viewport:{width:1440,height:900},offline:true,locale:'zh-CN'});
 const p=await ctx.newPage();
 const click=a=>p.locator('[data-action="'+a+'"]:visible').first().click();
 const modalText=()=>p.locator('dialog').innerText();
 await p.goto(pathToFileURL(path.resolve('design-demos',name+'.html')).href);
 const details=p.locator('.status').first();
 assert.equal(await details.innerText(),'待采购主管审核');
 await click('approve');assert.match(await modalText(),/另一名财务/);await click('confirm-approve');assert.equal(await details.innerText(),'待财务复核');
 assert.equal(await p.locator('[data-action=approve]').count(),0);
 await click('reset');await click('confirm-reset');
 await click('reject');await click('confirm-reject');assert.match(await modalText(),/请填写驳回原因/);
 await p.locator('#reason').fill('请补充到货安排');await click('confirm-reject');assert.equal(await details.innerText(),'已驳回');
 await click('history');assert.match(await modalText(),/请补充到货安排/);await click('close');
 await click('orders');await p.locator('dialog [data-select="CG-001"]').click();
 await click('approve');assert.match(await modalText(),/等于 50,000.00/);await click('confirm-approve');assert.equal(await details.innerText(),'已下达');
 await p.reload();assert.equal(await details.innerText(),'待采购主管审核');assert.match(await p.locator('.metric,.papertotal,.maptotal').innerText(),/50,000\.01/);
 console.log(name+' 通过：主管两种金额分支、必填原因、驳回历史、不可重复批准、重置及重新打开');await ctx.close();
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
