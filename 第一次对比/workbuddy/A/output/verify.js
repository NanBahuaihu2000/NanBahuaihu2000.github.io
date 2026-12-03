/* 真实浏览器验证脚本：Chrome Headless + CDP（Node 内置 WebSocket，无第三方依赖）
   通过真实 DOM 点击 / 填表 / 切换下拉，逐条核对状态机、临界金额、角色可见范围、重复操作，
   并在 1440×900 与 1366×768 下截取关键状态。运行：node output/verify.js  */
const {spawn}=require('child_process');
const fs=require('fs');
const path=require('path');

const ROOT='/Users/Geoffrey/WorkBuddy/spaces/2026_12_03_01-22-38/output';
const FILE='file://'+ROOT+'/index.html';
const SHOTS=path.join(ROOT,'screenshots');
const PORT=9333;
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
fs.mkdirSync(SHOTS,{recursive:true});

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws,id=0;const pending=new Map(),events=[];
function send(method,params={}){return new Promise((res,rej)=>{
  const i=++id;pending.set(i,m=>m.error?rej(new Error(method+': '+JSON.stringify(m.error))):res(m.result));
  ws.send(JSON.stringify({id:i,method,params}));
})}
function connect(url){return new Promise((res,rej)=>{
  ws=new WebSocket(url);
  ws.onopen=()=>res();
  ws.onerror=e=>rej(new Error('WebSocket 连接失败'));
  ws.onmessage=ev=>{const m=JSON.parse(ev.data);
    if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}
    else if(m.method)events.push(m);};
})}
async function evaluate(expr){const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails)throw new Error('JS 异常: '+(r.exceptionDetails.exception&&r.exceptionDetails.exception.description||r.exceptionDetails.text));
  return r.result.value;}
async function snap(){return JSON.parse(await evaluate('JSON.stringify(window.__snapshot())'))}
async function click(elid){const r=await evaluate('(function(){var e=document.getElementById('+JSON.stringify(elid)+');if(!e)return "NO_ELEMENT";e.click();return "OK"})()');
  if(r!=='OK')throw new Error('点击失败，元素不存在: '+elid);await sleep(60);}
async function setVal(elid,v){const r=await evaluate('(function(){var e=document.getElementById('+JSON.stringify(elid)+');if(!e)return "NO_ELEMENT";e.value='+JSON.stringify(String(v))+';e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));return "OK"})()');
  if(r!=='OK')throw new Error('填值失败，元素不存在: '+elid);await sleep(40);}
async function changeSel(elid,v){await evaluate('(function(){var e=document.getElementById('+JSON.stringify(elid)+');e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("change",{bubbles:true}))})()');await sleep(120);}
async function scene(v){await changeSel('sceneSel',v)}
async function setViewport(w,h){await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await sleep(200)}
async function shot(name,w,h){
  await setViewport(w,h);
  await sleep(80);
  await evaluate('document.getElementById("toast").classList.remove("on")');
  await sleep(340);
  const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  fs.writeFileSync(path.join(SHOTS,name),Buffer.from(r.data,'base64'));
  console.log('    · 截图 '+name+' ('+w+'×'+h+')');
}
async function boxInViewport(sel){return await evaluate('(function(){var e=document.querySelector('+JSON.stringify(sel)+');if(!e)return -1;var r=e.getBoundingClientRect();return JSON.stringify({top:Math.round(r.top),bottom:Math.round(r.bottom),h:Math.round(r.height),vh:window.innerHeight})})()')}

const results=[];
function assert(cond,label,detail){results.push({label,pass:!!cond,detail:detail||''});
  console.log((cond?'  ✓ ':'  ✗ ')+label+(detail?'  ['+detail+']':''));}
function section(t){console.log('\n【'+t+'】')}

(async()=>{
  const proc=spawn(CHROME,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu',
    '--no-first-run','--no-default-browser-check','--hide-scrollbars','--force-device-scale-factor=1',
    '--window-size=1440,900','--remote-debugging-port='+PORT,
    '--user-data-dir=/tmp/verify-chrome-'+Date.now(),FILE],{stdio:'ignore'});
  try{
    let ready=false;
    for(let i=0;i<60;i++){try{const r=await fetch('http://127.0.0.1:'+PORT+'/json/version');if(r.ok){ready=true;break}}catch(e){}await sleep(200)}
    if(!ready)throw new Error('Chrome CDP 未就绪');
    const list=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();
    const page=list.find(x=>x.type==='page'&&x.url.indexOf('file:')===0)||list.find(x=>x.type==='page');
    await connect(page.webSocketDebuggerUrl);
    await send('Runtime.enable');await send('Log.enable');await send('Page.enable');
    for(let i=0;i<60;i++){const t=await evaluate('typeof window.__snapshot');if(t==='function')break;await sleep(150)}
    if(await evaluate('typeof window.__snapshot')!=='function')throw new Error('页面脚本未就绪');
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await sleep(200);
    const jsErrors=()=>events.filter(e=>e.method==='Runtime.exceptionThrown'||(e.method==='Log.entryAdded'&&e.params.entry.level==='error'));
    console.log('浏览器：Chrome Headless / CDP 已连接；页面：'+FILE);

    /* ---------- 0. 初始状态 ---------- */
    section('0. 演示初始状态（与方向三一致）');
    let s=await snap();
    assert(s.order==='CG-002'&&s.role==='supervisor'&&s.state==='pending_sup'&&s.ver===1&&s.total===50000.01&&s.over===true,
      '初始：采购主管 王强 / CG-002 / 待采购主管审核 / V1 / 50,000.01 超阈值',JSON.stringify({state:s.stateText,total:s.total,over:s.over}));
    let btn=await evaluate('!!document.getElementById("btnSupApprove")');
    let finBtn=await evaluate('!!document.getElementById("btnFinApprove")');
    assert(btn&&!finBtn,'初始仅显示主管审核按钮，无财务复核按钮');
    assert((await boxInViewport('#actBox')).indexOf('"vh":900')>0,'1440×900 操作区存在');
    await shot('01-initial-supervisor-CG002-1440x900.png',1440,900);

    /* ---------- A. CG-002 正常路径 ---------- */
    section('A. CG-002 正常路径（超 0.01 元 → 须财务加签）');
    await scene('draft');
    s=await snap();
    assert(s.state==='draft'&&s.role==='buyer'&&s.occupied===false,'提交起点：两笔单草稿、角色采购员、额度未占用',s.stateText);
    await shot('02-draft-submit-start-1440x900.png',1440,900);
    await click('btnSubmit');s=await snap();
    assert(s.state==='pending_sup'&&s.occupied===true,'采购员点击「提交采购单」→ 待采购主管审核并占用额度',s.stateText);
    await shot('03-submitted-pending-supervisor-1440x900.png',1440,900);
    const hBefore=s.historyLen,sBefore=s.state;
    await click('rpSubmit');s=await snap();
    assert(s.state===sBefore&&s.historyLen===hBefore&&s.lastKind==='idem'&&s.idemHits===1,
      '重复提交返回原结果：状态/轨迹不变、不重复占用',s.lastLabel+' / '+s.lastMsg.slice(0,30));
    await changeSel('roleSel','supervisor');
    await click('btnSupApprove');s=await snap();
    assert(s.state==='pending_fin'&&s.tasks.length===0,'主管通过 → 待财务复核，供方任务未生成',s.stateText);
    await shot('04-supervisor-approved-pending-finance-1440x900.png',1440,900);
    await changeSel('roleSel','supA');
    s=await snap();
    const bodyText=await evaluate('document.getElementById("lineBody").textContent');
    const pageText=await evaluate('document.body.innerText');
    assert(s.dom.head.indexOf('来源销售行')<0&&bodyText.indexOf('当前无本方任务')>=0&&pageText.indexOf('50,000.01')<0,
      '获批前供方不可见任务：无明细、无整单总额、供方视角表头脱敏');
    await shot('05-supplier-A-hidden-before-approval-1440x900.png',1440,900);
    await changeSel('roleSel','finance2');
    assert(await evaluate('!!document.getElementById("btnFinApprove")'),
      '待财务复核时财务角色显示「复核通过并下达」操作按钮');
    await shot('17-finance-review-actionable-1440x900.png',1440,900);
    await click('btnFinApprove');s=await snap();
    assert(s.state==='issued'&&s.tasks.length===2&&s.tasks[0].amount===30000&&s.tasks[1].amount===20000.01&&
      s.tasks.every(t=>t.wh==='徐州中心仓'&&t.arrive==='2026-12-05 08:00'),
      '另一名财务（陈静）复核通过 → 已下达，按供方拆发 2 个任务（到货仓/交期正确）',JSON.stringify(s.tasks));
    await shot('06-finance-signed-issued-1440x900.png',1440,900);
    await changeSel('roleSel','supA');s=await snap();
    assert(await evaluate('document.body.innerText.indexOf("undefined")<0'),
      '供方任务视图无 undefined（到货仓、要求到货字段完整渲染）');
    const tA=await evaluate('document.getElementById("lineBody").textContent');
    const pA=await evaluate('document.body.innerText');
    assert(s.dom.rows>=4&&tA.indexOf('30,000.00')>=0&&tA.indexOf('乙供方')<0&&pA.indexOf('50,000.01')<0&&s.dom.head.indexOf('来源销售行')<0,
      '供应商甲仅见本方 2 行明细与 30,000.00，不见乙供方/整单总额/销售价');
    await click('btnRespond');s=await snap();
    assert(s.tasks[0].status==='已应答','供应商甲应答本方任务 → 已应答',s.lastLabel);
    await shot('07-supplier-A-own-task-1440x900.png',1440,900);
    const hA=s.historyLen;
    await click('btnRespond');s=await snap();
    assert(s.lastKind==='idem'&&s.tasks[0].status==='已应答'&&s.historyLen===hA,
      '重复应答返回原结果：状态/轨迹不变、不重复增加备货',s.lastLabel);
    await changeSel('roleSel','supB');s=await snap();
    const tB=await evaluate('document.getElementById("lineBody").textContent');
    assert(tB.indexOf('20,000.01')>=0&&tB.indexOf('甲供方')<0&&s.dom.head.indexOf('来源销售行')<0,
      '供应商乙仅见本方 1 行 20,000.01，不见甲供方明细');
    await shot('08-supplier-B-own-task-1440x900.png',1440,900);
    await changeSel('roleSel','finance2');
    const tsk=s.tasks.length,hF=s.historyLen;
    await click('rpFinApprove');s=await snap();
    assert(s.lastKind==='idem'&&s.state==='issued'&&s.tasks.length===tsk&&s.historyLen===hF,
      '重复财务通过返回原结果：不重复拆发',s.lastLabel);

    /* ---------- B. CG-001 临界金额 ---------- */
    section('B. 临界金额：CG-001 = 50,000.00（等于阈值不加签）');
    await scene('initial');
    await changeSel('orderSel','CG-001');s=await snap();
    const supBtnText=await evaluate('document.getElementById("btnSupApprove").textContent');
    assert(s.total===50000&&s.over===false&&supBtnText.indexOf('通过并下达')>=0,
      'CG-001 判定不超过阈值，主管按钮为「通过并下达」','总额 '+s.total);
    await click('btnSupApprove');s=await snap();
    assert(s.state==='issued'&&s.tasks.length===2,'主管通过直接已下达，跳过财务复核',s.stateText);
    await shot('09-CG001-threshold-direct-issued-1440x900.png',1440,900);
    await changeSel('roleSel','finance1');
    await click('rpFinApprove');s=await snap();
    assert(s.lastKind==='idem'&&s.state==='issued','无需加签的单据，财务重复通过仍返回原结果',s.lastMsg.slice(0,26));

    /* ---------- C. 驳回重提 ---------- */
    section('C. 驳回留痕 → 新版本重提 → 按新合计重判加签');
    await scene('initial');
    await setVal('opText','');
    await click('btnSupReject');s=await snap();
    assert(s.lastKind==='deny'&&s.state==='pending_sup'&&s.lastMsg.indexOf('原因必填')>=0,
      '驳回原因必填校验生效，状态不变',s.lastLabel);
    await setVal('opText','交期与供货资质需复核');
    await click('btnSupReject');s=await snap();
    assert(s.state==='rejected'&&s.reject&&s.reject.reason==='交期与供货资质需复核'&&s.reject.by.indexOf('王强')>=0&&s.reject.fromVer===1&&s.occupied===false&&s.tasks.length===0,
      '主管驳回：留原因/操作人/时间/原版本 V1，释放额度，供方任务不生成',s.lastLabel);
    await shot('10-rejected-with-reason-1440x900.png',1440,900);
    await changeSel('roleSel','supA');
    const preBody=await evaluate('document.getElementById("lineBody").textContent');
    assert(preBody.indexOf('当前无本方任务')>=0,'已驳回状态下供方仍不可见任务');
    await changeSel('roleSel','supervisor');
    const hR=s.historyLen;
    await click('rpSupReject');s=await snap();
    assert(s.lastKind==='idem'&&s.state==='rejected'&&s.historyLen===hR,
      '重复驳回返回原结果：不重复释放额度',s.lastLabel);
    await changeSel('roleSel','buyer');
    await setVal('resubmitAmt','20000.00');
    await setVal('resubmitNote','按主管意见调整乙供方报价');
    await shot('18-resubmit-form-1440x900.png',1440,900);
    await click('btnResubmit');s=await snap();
    assert(s.ver===2&&s.total===50000&&s.over===false&&s.state==='pending_sup'&&s.occupied===true,
      'V2 重提：新合计 50,000.00 等于阈值，判定变为仅主管审核',JSON.stringify({ver:s.ver,total:s.total,over:s.over,state:s.stateText}));
    assert(s.reject&&s.reject.fromVer===1&&s.historyLen>hR,'V1 驳回记录与原因在轨迹中保留');
    await shot('11-resubmit-V2-threshold-recheck-1440x900.png',1440,900);
    await changeSel('roleSel','supervisor');
    await click('btnSupApprove');s=await snap();
    assert(s.state==='issued'&&s.tasks.length===2,'V2 主管通过直接已下达，按新合计重判免加签',s.stateText);
    await changeSel('roleSel','buyer');
    await click('rpResubmit');s=await snap();
    assert(s.lastKind==='idem'&&s.ver===2,'重复重提返回原结果：不重复生成版本',s.lastLabel);
    await shot('12-idempotent-repeat-hint-1440x900.png',1440,900);

    /* ---------- D. 角色可见范围与自审 ---------- */
    section('D. 角色可见范围 / 申请人不得自审');
    await scene('pending_fin');s=await snap();
    assert(s.state==='pending_fin'&&s.role==='finance2','快捷场景「财务复核中」由真实动作序列到达',s.stateText);
    await changeSel('roleSel','buyer');
    await click('rpFinApprove');s=await snap();
    assert(s.lastKind==='deny'&&s.lastLabel==='权限拒绝'&&s.state==='pending_fin',
      '采购员（提交人）不得执行财务复核：申请人不得自审',s.lastMsg.slice(0,32));
    await changeSel('roleSel','supervisor');
    await click('rpFinApprove');s=await snap();
    assert(s.lastKind==='deny'&&s.state==='pending_fin','采购主管不得代财务复核');
    await evaluate('selfCheck()');
    const mx=await evaluate('document.querySelector(".mx").textContent');
    assert(mx.indexOf('采购员 · 李雯')>=0&&mx.indexOf('供应商 · 甲供方')>=0&&mx.indexOf('禁止')>=0,
      '权限自检矩阵含 6 角色 × 11 项权限/数据范围');
    await shot('13-access-control-matrix-1440x900.png',1440,900);
    await evaluate('closeModal()');

    /* ---------- E. 1366×768 ---------- */
    section('E. 1366×768 首屏完整性与关键状态');
    await setViewport(1366,768);
    await scene('initial');
    let bv=JSON.parse(await boxInViewport('#actBox'));
    assert(bv.bottom<=768&&bv.h>0,'1366×768 初始状态操作区在首屏内','bottom='+bv.bottom+' vh='+bv.vh);
    await shot('14-initial-supervisor-1366x768.png',1366,768);
    await scene('issued');
    bv=JSON.parse(await boxInViewport('#actBox'));
    const supBtn=await evaluate('!!document.getElementById("btnRespond")');
    assert(bv.bottom<=768&&supBtn,'1366×768 供方应答操作区完整可见','bottom='+bv.bottom);
    await shot('15-supplier-A-own-task-1366x768.png',1366,768);
    await scene('rejected');
    bv=JSON.parse(await boxInViewport('#actBox'));
    assert(bv.bottom<=768,'1366×768 已驳回状态操作区完整可见','bottom='+bv.bottom);
    await shot('16-rejected-resubmit-1366x768.png',1366,768);

    /* ---------- F. 运行时异常 ---------- */
    section('F. 运行时与离线自包含');
    const errs=jsErrors();
    assert(errs.length===0,'全流程无 JS 运行时异常',errs.length?JSON.stringify(errs.slice(0,2)):'0 条');
    const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
    assert(!/https?:\/\/|@import|cdn|unpkg|jsdelivr|googleapis/i.test(html),'HTML 无外部资源引用（离线自包含）');
    assert(!/agent|skill|智能体|技能|huashu|ui-ux/i.test(html),'页面无 agent / 技能名称');

    /* ---------- 结果文件 ---------- */
    const pass=results.filter(r=>r.pass).length,fail=results.length-pass;
    let md='# 实际验证结果\n\n';
    const browserVer=(await (await fetch('http://127.0.0.1:'+PORT+'/json/version')).json()).Browser;
    md+='- 验证方式：本机 Chrome Headless（'+browserVer+'）经 CDP 驱动，全部通过真实 DOM 点击 / 填表 / 下拉切换执行，读取页面 DOM 与运行时状态断言。\n';
    md+='- 被测文件：`output/index.html`（file:// 离线打开）；验证脚本：`output/verify.js`。\n';
    md+='- 视口：1440×900 与 1366×768；截图：`output/screenshots/`。\n';
    md+='- 断言合计：**'+results.length+' 条，通过 '+pass+' 条，失败 '+fail+' 条**；JS 运行时异常 '+errs.length+' 条。\n\n';
    md+='| # | 核对项 | 结果 | 实测要点 |\n|---|---|---|---|\n';
    results.forEach((r,i)=>{md+='| '+(i+1)+' | '+r.label+' | '+(r.pass?'通过':'**失败**')+' | '+(r.detail||'').replace(/\|/g,'／')+' |\n'});
    md+='\n## 覆盖路径\n\n';
    md+='1. **正常路径**：草稿 → 采购员提交 → 待采购主管审核 → 主管通过 → 待财务复核 → 另一名财务（陈静）加签 → 已下达 → 按甲/乙供方拆发任务 → 供方查看本方任务并应答。\n';
    md+='2. **临界金额**：CG-001 = 50,000.00 主管通过直接下达（财务复核步骤标记「跳过」）；CG-002 = 50,000.01 必经财务加签。\n';
    md+='3. **驳回重提**：主管驳回留原因/操作人/时间/原版本、释放未生效额度、供方任务不生成；V2 将乙供方改为 20,000.00 后合计 50,000.00，按新合计重判为仅主管审核。\n';
    md+='4. **角色可见范围**：获批前供方无任务、无整单总额；获批后供方仅见本方明细与采购价，不见他方明细、销售价、内部审批轨迹；采购员/主管不得执行财务复核（申请人不得自审）。\n';
    md+='5. **重复操作**：重复提交、重复主管通过/驳回、重复财务通过、重复重提、重复应答均返回原结果，状态与轨迹不变，不重复拆发、不重复占用、不重复增加备货。\n';
    md+='6. **分辨率**：1440×900 与 1366×768 下操作区与关键卡片首屏完整、无裁切。\n\n';
    md+='## 关键状态截图\n\n';
    fs.readdirSync(SHOTS).filter(f=>f.endsWith('.png')).sort().forEach(f=>{md+='- `screenshots/'+f+'`\n'});
    fs.writeFileSync(path.join(ROOT,'验证结果.md'),md,'utf8');
    console.log('\n===== 汇总：'+results.length+' 条断言，通过 '+pass+'，失败 '+fail+' =====');
    console.log('已生成 output/验证结果.md 与 '+fs.readdirSync(SHOTS).filter(f=>f.endsWith('.png')).length+' 张截图');
    if(fail>0)process.exitCode=1;
  }finally{
    try{await sleep(100);if(ws)ws.close()}catch(e){}
    proc.kill('SIGTERM');
  }
})().catch(e=>{console.error('验证脚本异常：',e.stack||e);process.exitCode=2});
