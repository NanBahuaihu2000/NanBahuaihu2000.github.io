function supplierScreen(person, tasks, selectedId) {
  const owned = tasks.filter(task => task.supplier === person.supplier);
  const task = owned.find(item => item.id === selectedId) || owned[0];
  const title = `<div class="ctitle"><div><h1>我的供货任务</h1><p>${safe(person.supplier)} <i></i> 已下达任务</p></div></div>`;

  if (!task) {
    return `<main class="supplier-page">${title}
      <section class="cpanel supply-empty" aria-labelledby="empty-supply-title">
        <span class="supply-empty-icon">${ic('box', 34)}</span>
        <h2 id="empty-supply-title">暂无已下达任务</h2>
        <p>采购单正式下达后，本方需要供货的明细将显示在这里。</p>
      </section>
    </main>`;
  }

  const ownRows = item => item.rows.filter(row => row.supplier === person.supplier);
  const rows = ownRows(task);
  const queue = owned.map(item => {
    const selected = item.id === task.id;
    const itemRows = ownRows(item);
    return `<button type="button" class="supply-choice" data-task="${safe(item.id)}" aria-current="${selected ? 'true' : 'false'}">
      <span class="supply-choice-head"><strong>${safe(item.orderId)}</strong>${ic('right', 15)}</span>
      <small>${safe(item.warehouse)} · ${safe(item.delivery)} 到货</small>
      <span class="supply-choice-foot"><span>${itemRows.length} 行明细</span><b class="num">¥${money(Model.total(itemRows))}</b></span>
    </button>`;
  }).join('');
  const detailRows = rows.map((row, index) => `<tr>
    <td><div class="product"><span class="lineid">${String(index + 1).padStart(2, '0')}</span><span><b>${safe(row.name)}</b><small>${safe(row.spec)}</small></span></div></td>
    <td class="r">${safe(row.quantity)} ${safe(row.unit)}</td>
    <td class="r num">${money(row.unitCents)}</td>
    <td class="r num lineprice">${money(row.quantity * row.unitCents)}</td>
  </tr>`).join('');

  return `<main class="supplier-page">${title}
    <div class="supply-workspace">
      <section class="cpanel supply-queue" aria-label="本方任务列表">
        <div class="sectionhead"><div class="sectitle">${ic('list', 19)}<h2>任务列表</h2></div><span class="number">${owned.length} 笔</span></div>
        <div class="supply-choices">${queue}</div>
      </section>
      <article class="supply-detail" aria-label="当前供货任务">
        <div class="map supply-ticket">
          <div class="maphead">
            <div><div class="supply-eyebrow">来源采购单</div><div class="mapid"><h2>${safe(task.orderId)}</h2><span class="status issued"><i></i>已下达</span></div></div>
            <div class="maptotal"><span>本方任务含税金额（元）</span><strong><em>¥</em>${money(Model.total(rows))}</strong></div>
          </div>
          <div class="supply-facts">
            <div><small>供货任务号</small><strong>${safe(task.id)}</strong></div>
            <div><small>到货仓库</small><strong>${safe(task.warehouse)}</strong></div>
            <div><small>要求到货日</small><strong>${safe(task.delivery)}</strong></div>
          </div>
        </div>
        <section class="cpanel datacard supply-lines">
          <div class="sectionhead"><div class="sectitle">${ic('box', 19)}<h2>本方供货明细</h2><span class="number">${rows.length} 行</span></div><small>单位：人民币元</small></div>
          <table><caption class="sr">本任务的供货商品、数量、含税单价与金额</caption>
            <thead><tr><th scope="col">商品 / 规格</th><th scope="col" class="r">供货数量</th><th scope="col" class="r">含税单价</th><th scope="col" class="r">含税金额</th></tr></thead>
            <tbody>${detailRows}</tbody>
            <tfoot><tr><th scope="row" colspan="3">本方含税合计</th><td class="r num">¥${money(Model.total(rows))}</td></tr></tfoot>
          </table>
        </section>
      </article>
    </div>
  </main>`;
}
