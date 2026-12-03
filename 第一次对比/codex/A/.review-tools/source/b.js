function screen(d){const status=d.state==='pending'?'等待主管签审':stateText[d.state];
return '<header class="bhead"><div class="bwrap"><div class="brand"><span class="bmark">'+brand(25)+'</span><strong>徐州供应链</strong></div><div class="bheadsep"></div><nav aria-label="采购管理">'+button('work','采购审批','','navsel')+button('orders','采购单据')+button('history','审批记录')+'</nav><div class="bheadtools">'+resetBtn()+avatar()+'</div></div></header>'+
'<main class="bpage"><div class="btitle"><div><div class="bread">采购管理 '+ic('right',12)+' 采购审批</div><h1>单据审核</h1></div>'+orderPick()+'</div><div class="blayout">'+
'<article class="paper"><div class="paperbrand"><span>'+ic('building',15)+'徐州运营中心</span><b>采购单号 <strong>'+d.id+'</strong></b></div><div class="paperheading"><div class="orn"></div><h2>采购审核单</h2><div class="orn"></div></div><div class="papersub">'+d.source+'<i></i>版本 V1</div>'+
'<div class="paperfields">'+field('提交人',d.id===id1?'系统自动提交':'吴桐 · 采购员')+field('提交时间','2026-12-03 '+d.time)+field('到货仓库',warehouse)+field('要求到货日',delivery)+'</div>'+
'<div class="paperlines"><div class="sectionhead"><h3>采购清单</h3><small>人民币 / 元（含税）</small></div>'+docTable(d,'paper')+'</div>'+
'<div class="papertotal"><div><span>整单含税合计</span><small>2 家供方 · '+d.rows.length+' 行明细</small></div><b class="amount"><em>¥</em>'+money(total(d))+'</b></div><div class="paperbottom"><span>'+ic('files',14)+'采购单 '+d.id+'</span><span>第 1 页 / 共 1 页</span></div></article>'+
'<aside class="bside"><section class="signcard"><header><div class="signtitle">'+ic('pen',22)+'<h2>主管签审</h2></div><span class="sidever">V1</span></header><div class="signbody">'+pill(d)+'<h3>本单审批要求</h3>'+
'<div class="rulevalue"><span>财务加签门槛</span>'+amount(5000000)+'</div><div class="rulevalue"><span>整单与门槛差额</span><b>'+(over(d)?'+':'')+amount(total(d)-5000000)+'</b></div>'+
'<div class="decisionnote">'+ic(over(d)?'route':'send',17)+'<div><strong>'+(over(d)?'需财务复核':'主管通过即可下达')+'</strong><p>'+(over(d)?'主管签审后，交由另一名财务人员复核。':'整单含税金额未超过加签门槛。')+'</p></div></div>'+
'<div class="signer"><span>本环节审核人</span><b>林珂 · 采购主管</b></div>'+actions(d)+'</div></section>'+
'<section class="logcard"><div class="sectionhead"><h3>签审轨迹</h3><button data-action="history" class="iconbtn" aria-label="查看审批记录">'+ic('hist',17)+'</button></div><div class="trail"><div><i class="done">'+ic('check',9)+'</i><strong>采购已提交</strong><small>12-03 '+d.time+' · '+(d.id===id1?'系统':'吴桐')+'</small></div><div><i class="present"></i><strong>'+status+'</strong><small>'+(d.state==='pending'?'当前环节 · 林珂':after(d))+'</small></div></div></section></aside>'+
'</div></main>'}
