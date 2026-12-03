const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const Model = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../output/src/model.js'), 'utf8') + '\nModel');
const people = Model.people;
const command = (d, action, extra = {}) => ({ orderId:d.id, version:d.version, stage:d.state, action, ...extra });
const act = (store, d, actor, action, fields) => Model.run(store, command(d, action, fields), people[actor]);
const heldQuantities = order => Array.from(order.rows, row => row.heldQuantity);
const counts = s => [s.tasks.length, s.receipts.size, ...s.orders.map(o => [o.events.length, o.versions.length, heldQuantities(o)])];
const check = (title, fn) => { fn(); console.log('通过',title); };

check('两种重置起点、销售来源、含税合计、种子单提交重放', () => {
  const s=Model.create(), [a,b]=s.orders;
  assert.equal(a.state,'pending'); assert.equal(b.state,'pending');
  assert.equal(a.submittedAt,'2026-12-03 09:16'); assert.equal(b.submittedAt,'2026-12-03 09:42');
  assert.equal(Model.total(a.rows),5000000); assert.equal(Model.total(b.rows),5000001);
  assert.ok(a.rows.every(r=>r.sourceLine)); assert.ok(b.rows.every(r=>r.sourceLine===null));
  const before=counts(s);
  assert.ok(Model.run(s,{orderId:'CG-002',version:1,stage:'draft',action:'submit'},people.buyer).repeated);
  assert.deepEqual(counts(s),before);
  assert.ok(Model.create('start').orders.every(o=>o.state==='draft' && heldQuantities(o).every(q=>q===0)));
});

check('缺口驳回、留痕、快照、释放、V2重占与临界值直接下达', () => {
  const s=Model.create('start'), [a]=s.orders;
  const submit=command(a,'submit');
  assert.ok(Model.run(s,submit,people.buyer).ok);
  assert.deepEqual(heldQuantities(a),[600,250]);
  const before=counts(s);
  assert.ok(Model.run(s,submit,people.buyer).repeated);
  assert.deepEqual(counts(s),before);
  assert.equal(act(s,a,'supervisor','reject',{reason:'   '}).ok,false);
  assert.deepEqual(counts(s),before);
  assert.ok(act(s,a,'supervisor','reject',{reason:'核实到货安排'}).ok);
  assert.equal(a.rejectedAtStage,'pending');
  assert.ok(a.rows.every(r=>r.heldQuantity===0));
  assert.equal(a.versions[0].reason,'核实到货安排');
  assert.equal(a.versions[0].totalCents,5000000);
  assert.ok(a.versions[0].who.includes('林珂'));
  assert.ok(a.versions[0].time);
  assert.ok(a.versions[0].rows[0].heldQuantity===600);
  assert.equal(act(s,a,'buyer','resubmit',{quantities:[601,250]}).ok,false);
  assert.equal(a.version,1);
  const redo=command(a,'resubmit',{note:'已核实到货时间。',quantities:[600,250]});
  assert.ok(Model.run(s,redo,people.buyer).ok);
  assert.ok(Model.run(s,redo,people.buyer).repeated);
  assert.equal(a.version,2); assert.equal(a.state,'pending'); assert.deepEqual(heldQuantities(a),[600,250]);
  assert.equal(a.versions[0].note,'');
  assert.equal(act(s,a,'supervisor','approve').ok,true);
  assert.equal(a.state,'issued'); assert.deepEqual(heldQuantities(a),[0,0]);
  assert.equal(a.financeId,'');
  assert.equal(Model.total(Model.tasksFor(s,people.supplierA)[0].rows),3000000);
  assert.equal(Model.total(Model.tasksFor(s,people.supplierB)[0].rows),2000000);
});

check('超一分钱财务加签和重复审批、角色与数据隔离', () => {
  const s=Model.create(), [,b]=s.orders;
  assert.equal(act(s,b,'finance','approve').ok,false);
  assert.equal(act(s,b,'buyer','approve').ok,false);
  assert.equal(act(s,b,'supplierA','approve').ok,false);
  const pass=command(b,'approve');
  assert.ok(Model.run(s,pass,people.supervisor).ok);
  assert.equal(b.state,'finance'); assert.equal(s.tasks.length,0);
  const stage=counts(s);
  assert.ok(Model.run(s,pass,people.supervisor).repeated);
  assert.deepEqual(counts(s),stage);
  assert.equal(act(s,b,'supervisor','approve').ok,false);
  const final=command(b,'approve');
  assert.ok(Model.run(s,final,people.finance).ok);
  assert.equal(b.state,'issued'); assert.equal(b.supervisorId,'supervisor'); assert.equal(b.financeId,'finance');
  assert.equal(s.tasks.length,2);
  const after=counts(s);
  assert.ok(Model.run(s,final,people.finance).repeated);
  assert.deepEqual(counts(s),after);
  const a=Model.tasksFor(s,people.supplierA), e=Model.tasksFor(s,people.supplierB);
  assert.equal(a.length,1); assert.equal(e.length,1);
  assert.equal(a[0].rows.length,1); assert.equal(e[0].rows.length,2);
  assert.equal(Model.total(e[0].rows),2000001); assert.equal(Model.total(a[0].rows),3000000);
  assert.equal(Model.tasksFor(s,people.supervisor).length,0);
  assert.ok(!JSON.stringify(e).match(/甲供方|sourceLine|quoteLimit|events|held|applicant/));
  assert.equal(Model.tasksFor(s,{...people.supplierA,supplier:'乙供方'})[0].supplier,'甲供方');
  assert.equal(Model.run(s,final,{...people.supplierA,role:'finance'}).ok,false);
});

check('财务驳回后按新总额恢复主管起审并跨过原门槛', () => {
  const s=Model.create(), [,b]=s.orders;
  assert.ok(act(s,b,'supervisor','approve').ok);
  assert.ok(act(s,b,'finance','reject',{reason:'末行数量应为八袋'}).ok);
  assert.equal(b.versions[0].stage,'finance');
  assert.equal(b.rejectedAtStage,'finance');
  const stale={orderId:b.id,version:1,stage:'finance',action:'approve'};
  assert.ok(act(s,b,'buyer','resubmit',{quantities:[600,240,8],note:'已修正数量。'}).ok);
  assert.equal(b.state,'pending'); assert.equal(b.version,2);
  assert.equal(Model.total(b.rows),4991112);
  assert.equal(Model.total(b.versions[0].rows),5000001);
  assert.ok(!Model.run(s,stale,people.finance).ok);
  assert.ok(act(s,b,'supervisor','approve').ok);
  assert.equal(b.state,'issued'); assert.equal(s.tasks.length,2);
  assert.ok(s.tasks.every(t=>t.version===2));
});

check('申请人自审、同一人员两签、伪造身份和脏输入保护', () => {
  const s=Model.create(), [,b]=s.orders;
  b.applicantId='supervisor';
  assert.ok(!act(s,b,'supervisor','approve').ok);
  b.applicantId='buyer';
  assert.ok(act(s,b,'supervisor','approve').ok);
  b.supervisorId='finance';
  assert.ok(!act(s,b,'finance','approve').ok);
  b.supervisorId='supervisor';
  b.applicantId='finance';
  assert.ok(!act(s,b,'finance','approve').ok);
  assert.ok(!Model.run(s,command(b,'approve'),{id:'supervisor',role:'finance'}).ok);
  const draft=Model.create('start'), [a]=draft.orders;
  for(const invalid of [[0,2],[3.1,2],['3',2],[],[Infinity,2]]){
    assert.ok(!act(draft,a,'buyer','submit',{quantities:invalid}).ok);
    assert.equal(a.state,'draft'); assert.deepEqual(heldQuantities(a),[0,0]);
  }
});

check('报价/资格/交期复核失败整单退回，按仓和交期拆发', () => {
  for(const mutate of [
    r=>{r.qualified=false},r=>{r.quoteValid=false},r=>{r.earliestDelivery='2026-12-06'}
  ]){
    const s=Model.create(), [a]=s.orders;
    mutate(a.rows[1]); assert.ok(act(s,a,'supervisor','approve').ok);
    assert.equal(a.state,'rejected'); assert.deepEqual(heldQuantities(a),[0,0]); assert.equal(s.tasks.length,0);
    assert.ok(a.versions[0].reason);
  }
  for(const [field,value] of [['warehouse','西仓'],['delivery','2026-12-06']]){
    const s=Model.create(), [,b]=s.orders;
    b.rows[2][field]=value;
    assert.ok(act(s,b,'supervisor','approve').ok); assert.ok(act(s,b,'finance','approve').ok);
    assert.equal(s.tasks.length,3); assert.equal(Model.tasksFor(s,people.supplierB).length,2);
    assert.equal(s.tasks[2][field],value);
  }
});
