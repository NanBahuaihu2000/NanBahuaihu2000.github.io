const drawings={
 layers:'<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 11 9 5 9-5M3 15l9 5 9-5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
 files:'<path d="M8 3h8l4 4v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M15 3v5h5M9 12h8M9 16h6"/>',
 hist:'<path d="M3 10a9 9 0 1 1 .5 6M3 4v6h6"/><path d="M12 7v5l3 2"/>',reset:'<path d="M3.5 10.5a8.5 8.5 0 1 1 1.4 6M3.5 4.5v6h6"/>',
 down:'<path d="m7 10 5 5 5-5"/>',right:'<path d="m9 6 6 6-6 6"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',back:'<path d="M20 12H4m6-6-6 6 6 6"/>',
 building:'<path d="m3 9 9-6 9 6v12H3V9Z"/><path d="M8 21v-9h8v9M8 15h8M8 18h8"/>',stack:'<path d="m3 7 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',check:'<path d="m5 12 4 4L19 6"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
 shield:'<path d="M12 2.5 20 6v6c0 4.5-2.8 7.2-8 10-5.2-2.8-8-5.5-8-10V6l8-3.5Z"/><path d="m8 12 2.5 2.7L16 9"/>',
 box:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Z"/><path d="m3 7 9 5 9-5m-9 5v10M7 4.7l9 5"/>',
 person:'<circle cx="12" cy="8" r="3.7"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
 pen:'<path d="m15 5 4 4M4 20l4-1 13-13-3-3L5 16l-1 4ZM13 21h8"/>',
 wallet:'<path d="M21 8H5a2 2 0 0 1 0-4l13-1v5M3 6v13a2 2 0 0 0 2 2h16V8"/><path d="M21 12h-5v5h5"/>',send:'<path d="m21 3-7 18-4-8-8-4 19-6Z"/><path d="m10 13 6-6"/>',
 route:'<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h8a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h8"/>',
 switch:'<path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>', split:'<path d="M12 21v-6m0 0L5 8V3m7 12 7-7V3M2 6l3-3 3 3m8 0 3-3 3 3"/>',
 tag:'<path d="M3 3h8l10 10-8 8L3 11V3Z"/><circle cx="7.5" cy="7.5" r="1"/>', pin:'<path d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>'
};
function ic(name,size=18){return '<svg class="ic" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(drawings[name]||'')+'</svg>'}
const id1='CG-001',id2='CG-002',warehouse='徐州中心仓',delivery='2026-12-05',purchaser='吴桐',supervisor='林珂';
const rice=['东北粳米','10 kg / 袋','甲供方',600,'袋',5000],oil=['一级大豆油','5 L / 桶','乙供方',240,'桶',8000],flour=['高筋小麦粉','25 kg / 袋','乙供方',9,'袋',8889];
function initial(){return [
 {id:id1,source:'自动缺口采购',time:'09:16',rows:[rice,[...oil.slice(0,3),250,...oil.slice(4)]],state:'pending',events:[]},
 {id:id2,source:'手动补库采购',time:'09:42',rows:[rice,oil,flour],state:'pending',events:[]}
]}
let orders=initial(),selected=id2,queue='pending',tab='items',query='',activeModal=null;
const money=n=>(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const total=d=>d.rows.reduce((s,r)=>s+r[3]*r[5],0), bySup=(d,s)=>d.rows.filter(r=>r[2]===s).reduce((a,r)=>a+r[3]*r[5],0);
const current=()=>orders.find(d=>d.id===selected), over=d=>total(d)>5000000;
const stateText={pending:'待采购主管审核',finance:'待财务复核',issued:'已下达',rejected:'已驳回'};
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brand=(size=27)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m16 2 12 6.8L16 16 4 8.8 16 2Z" fill="currentColor"/><path d="m4 12.3 10 6v10.2l-10-6V12.3Zm24 0-10 6v10.2l10-6V12.3Z" fill="currentColor"/></svg>';
const pill=d=>'<span class="status '+d.state+'"><i></i>'+stateText[d.state]+'</span>';
const button=(action,label,icon='',cls='')=>'<button type="button" class="'+cls+'" data-action="'+action+'">'+(icon?ic(icon,16):'')+label+'</button>';
const avatar=()=>'<div class="identity"><span class="avatar">林</span><span>林珂<small>采购主管</small></span></div>';
const resetBtn=()=>button('reset','重置演示','reset','resetbtn');
const orderPick=()=>button('orders','切换采购单','switch','btn soft');
const historyBtn=()=>button('history','审批记录','hist','plainbtn');
const field=(k,v)=>'<div class="field"><span>'+k+'</span><strong>'+v+'</strong></div>';
const amount=n=>'<span class="num">¥'+money(n)+'</span>';
function splitRows(d){return ['甲供方','乙供方'].map((s,i)=>'<span class="supplierkey s'+i+'"><i></i>'+s+' <b>'+amount(bySup(d,s))+'</b></span>').join('')}
function actions(d){return d.state==='pending'?'<div class="actions">'+button('reject','驳回','','btn reject')+button('approve','审核通过','check','btn primary')+'</div>':'<div class="actions">'+button('history','查看审批记录','hist','btn soft')+'</div>'}
function after(d){return {pending:over(d)?'主管通过后转交财务复核':'主管通过后按供应商下达',finance:'等待另一名财务人员复核',issued:'已按供方明细拆发任务',rejected:'已退回采购员，保留本版记录'}[d.state]}
function docTable(d,kind='simple'){
 let group=kind==='paper',head='<thead><tr><th>商品 / 规格</th>'+(group?'':'<th>供应商</th>')+'<th class="r">采购数量</th><th class="r">含税单价</th><th class="r">含税金额</th></tr></thead>';
 function row(r,i){return '<tr><td><div class="product">'+(kind==='flow'?'<span class="lineid">'+String(i+1).padStart(2,'0')+'</span>':'')+'<span><b>'+r[0]+'</b><small>'+r[1]+'</small></span></div></td>'+(group?'':'<td><span class="supname">'+r[2]+'</span></td>')+'<td class="r">'+r[3]+' '+r[4]+'</td><td class="r num">'+money(r[5])+'</td><td class="r num lineprice">'+money(r[3]*r[5])+'</td></tr>'}
 let rows=group?['甲供方','乙供方'].map((s,i)=>'<tr class="grouprow"><td colspan="3">'+ic('box',14)+s+'</td><td class="r">小计　'+amount(bySup(d,s))+'</td></tr>'+d.rows.filter(r=>r[2]===s).map(row).join('')).join(''):d.rows.map(row).join('');
 return '<table><caption class="sr">采购行明细，单价与金额单位为人民币元</caption>'+head+'<tbody>'+rows+'</tbody></table>'
}
function records(d){return [...d.events.map(e=>({title:e.title,who:'采购主管 · 林珂',time:e.time,detail:e.detail})).reverse(),{title:d.id===id1?'自动提交采购':'提交采购单',who:d.id===id1?'系统 · 缺口复核后自动提交':'采购员 · 吴桐',time:'12-03 '+d.time,detail:'V1 进入采购主管审核'}].map(e=>'<div class="record"><span class="recorddot"></span><div><strong>'+safe(e.title)+'</strong><small>'+safe(e.who)+'　·　'+safe(e.time)+'</small><p>'+safe(e.detail)+'</p></div></div>').join('')}
const stages=d=>[['采购提交',d.id===id1?'系统自动提交':'采购员 · 吴桐','send'],['主管审核','采购主管 · 林珂','shield'],...(over(d)?[['财务复核','另一名财务人员','wallet']]:[]),['任务下达','按供方拆发','box']];
function stageState(d,i){if(i===0||d.state==='issued')return 'done';if(i===1)return d.state==='rejected'?'declined':d.state==='pending'?'now':'done';return d.state==='finance'&&i===2?'now':'later'}
const stageLabel={done:'已完成',now:'进行中',later:'待流转',declined:'已驳回'};
function choose(id){selected=id;queue=current().state==='pending'?'pending':'handled';query='';tab='items';render()}
function toast(msg){let t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),2500)}
const dialog=document.getElementById('dialog');
function modal(type,arg){let d=current(),title='',content='',foot='';activeModal={type,id:d.id};
 if(type==='orders'){title='采购单据';content=orders.slice().reverse().map(o=>'<button class="pickrow" data-select="'+o.id+'"><span><b class="num">'+o.id+'</b><small>'+o.source+' · '+stateText[o.state]+'</small></span><strong>'+amount(total(o))+'</strong>'+ic('right',16)+'</button>').join('')}
 if(type==='history'){title='审批记录';content='<div class="modalref">'+d.id+'　·　V1</div>'+records(d)}
 if(type==='reset'){title='恢复演示初始状态？';content='<p>两笔采购单将恢复到待采购主管审核，重新打开 CG-002。</p>';foot=button('confirm-reset','重置演示','','btn primary')}
 if(type==='approve'){if(d.state!=='pending')return;title='确认审核通过？';content='<div class="decisionref"><b>'+d.id+'</b>'+amount(total(d))+'</div><p>'+(over(d)?'整单含税金额超过 50,000.00 元。通过后转交另一名财务人员复核，供方任务仍不可见。':'整单含税金额等于 50,000.00 元。通过后复核各行报价、资格与交期，并按供方、到货仓和交货时间下达。')+'</p>';foot=button('confirm-approve',over(d)?'通过并转财务':'通过并下达','check','btn primary')}
 if(type==='reject'){if(d.state!=='pending')return;title='驳回采购单';content='<div class="modalref">'+d.id+'　·　V1</div><label for="reason">驳回原因 <span class="required">必填</span></label><textarea id="reason" required placeholder="填写采购员需要修改的内容"></textarea><p class="muted">'+(d.id===id1?'驳回将释放本版未生效的报价额度及缺口占用。':'驳回后保留本版记录，由采购员修改并以新版本重提。')+'</p><p id="error" role="alert"></p>';foot=button('confirm-reject','确认驳回','','btn danger')}
 if(type==='node'){const i=Number(arg),s=stages(d)[i];title=s[0];content='<div class="modalref">'+d.id+'　·　'+stageLabel[stageState(d,i)]+'</div><p>'+[d.id===id1?'销售缺口已复核，系统自动提交主管审核。':'采购员吴桐已提交手动补库采购单。','主管按整单含税金额审核，不按单家供方金额判断。',...(over(d)?['整单超过 50,000.00 元，须由另一名财务人员复核。']:[]),'最终通过后，按供应商、到货仓或直发站点及交货时间拆发本方明细。'][i]+'</p>'}
 let cancel=foot?button('close','取消','','btn soft'):'';
 dialog.innerHTML='<div class="modalhead"><h2>'+title+'</h2><button data-action="close" class="iconbtn" aria-label="关闭">'+ic('x')+'</button></div><div class="modalbody">'+content+'</div>'+(foot?'<div class="modalfoot">'+cancel+foot+'</div>':'');
 if(!dialog.open)dialog.showModal();if(type==='reject')document.getElementById('reason').focus();
}
function decide(approve){const d=current();if(!dialog.open||activeModal?.id!==d.id||activeModal?.type!==(approve?'approve':'reject')||d.state!=='pending')return;
 let reason=approve?'':document.getElementById('reason').value.trim();if(!approve&&!reason){document.getElementById('error').textContent='请填写驳回原因。';document.getElementById('reason').focus();return}
 d.state=approve?(over(d)?'finance':'issued'):'rejected';d.events.push({title:approve?'主管审核通过':'主管驳回',time:'12-03 10:00',detail:approve?after(d):reason});queue='handled';dialog.close();render();toast(stateText[d.state]+' · '+d.id);
}
document.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();return}
 let el=e.target.closest('button[data-action],button[data-select]');if(!el)return;
 if(el.dataset.select){if(dialog.open)dialog.close();choose(el.dataset.select);return}
 let a=el.dataset.action;
 if(a==='close')dialog.close();
 else if(a==='confirm-reset'){orders=initial();dialog.close();choose(id2);toast('已恢复演示初始状态')}
 else if(a==='confirm-approve'||a==='confirm-reject')decide(a==='confirm-approve');
 else if(a==='tab'){tab=el.dataset.value;render()}
 else if(a==='queue'){queue=el.dataset.value;query='';render()}
 else if(a==='work'){if(dialog.open)dialog.close();choose(selected)}
 else modal(a,el.dataset.index)
});
function render(){document.getElementById('app').innerHTML=screen(current())}
render();
