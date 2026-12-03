# 打磨记录

页面：`index.html`（正式版，方向 D2 审阅台的样式与结构）
截图工具：`huashu-design/scripts/polish.py shot index.html --viewport 1366x768`（本页是固定高度工作台，内容区内部滚动，因此 polish 脚本只截到 1 屏；关键状态另用 Playwright 截取，见下）

---

## 第 1 轮 · 2026-12-03

截图：`polish/index/round-1/桌面-01.png`（1366×768 初始态）
辅助截图：`shots/dir-2-before-1366.png`、`shots/dir-2-check-approved.png`、`shots/dir-2-check-rejected.png`（首轮修复前的版本，用于核对状态语义）

### 最伤的三处

1. **1366 首屏折线切断「审批记录」标题和首条记录（结构问题）**
   - 哪一屏 / 哪个元素：1366×768 初始态，左侧单据卡底部 `record-section`；测量：内容区 clientHeight 624，doc 卡 706，`#recTitle` top=725、第一条记录 top=754，均被状态栏/折线切断。
   - 怎么不对：首屏只露出「审批记录 1 条」的半行标题，记录不可见，像页面坏了；「提交后可查」在首屏无法兑现。
   - 改法：把「审批记录」从审批详情内容里拆出来，做成第三个信息层 tab（审批详情 / 审批流程 / 审批记录），详情层只保留事实与行项目。改后 doc 卡 604px，内容区不再内部滚动（624/624），记录随时可从 tab 进入。

2. **CG-002 批准后的状态色和文案会让人误以为整单已完结（信息语义问题）**
   - 哪一屏 / 哪个元素：CG-002 批准后，tab 圆点、状态标签、结果标题、右栏节点、顶部计数。
   - 怎么不对：`待财务复核` 与 `已下达` 同为绿色；右栏节点写「已结束」，顶部写「全部已处理」；而实际还要另一名财务复核，主管批准不等于下达。这是本任务最要避免的误判。
   - 改法：新增琥珀语义色（`#8A5A00` / `#FBF3E2` / `#E6D6B4`）；`待财务复核` 的 tab 圆点、状态标签、结果条背景、结果标题、右栏结果标题、批准后去向全部改为琥珀；右栏节点改为「主管审批已完成 · 待财务复核」；顶部计数从「全部已处理/待审」改为「主管待审 N 单」。

3. **左侧静态导航看起来可点却没有反应（演示边界不清楚）**
   - 哪一屏 / 哪个元素：1366 / 1920 的左侧导航「供应商档案 / 库存与补货 / 对账与付款 / 待我审批 / 我已审批」。
   - 怎么不对：它们与当前页「采购单审核」同形制，像一级导航链接，但整页是单页演示，点了没有反应，属于假控件暗示。
   - 改法：在导航下增加常驻说明「演示页仅开放「采购单审核」，其他章节为静态示意。」，并保留 `is-static`（cursor: default）与无 hover 暗示。

### 这一轮改了什么

- `index.html`：新增 `审批记录` 第三信息层；`state.layer` 支持 detail/flow/record；`selectLayer` 播报对应名称；详情层移除记录区。
- 新增琥珀语义色变量与 `dot.finance`、`tag-finance`、`result-strip[data-kind="finance"]`、`rr-title.finance`、`route-title.finance`、`dlg-block .t.finance` 样式；`renderTabs` / `resultStripHtml` / `resultBlockHtml` / `routeHtml` / `renderRail` 按 `res.status` 区分已下达 / 待财务复核。
- 顶部计数文案改为「主管待审 N 单」，nav badge 加 `title`。
- 侧栏加演示范围说明。
- 同时补齐：跳过链接（首 Tab 可见）、`main` 的 `tabindex="-1"`、全按钮 44px、`scroll-padding`、可见滚动条、`aria-label` 带单号+状态+金额、`aria-live` 记录更新播报。

复截：`polish/index/round-2/桌面-01.png`、`shots/final-1366x768-cg001.png`、`shots/final-1920x1080-cg001.png`、`shots/final-state-record-tab-initial.png`。

---

## 第 2 轮 · 2026-12-03

截图：`polish/index/round-2/桌面-01.png`（1366×768 初始态）
辅助截图：`shots/final-state-cg002-approved.png`、`shots/final-state-cg002-flow.png`、`shots/final-state-cg001-record.png`、`shots/final-state-rejected-record.png`

### 最伤的三处

1. **「审批记录」入口没有数量/新记录提示，审批后“可查”没有被看见**
   - 哪一屏 / 哪个元素：层 tab「审批记录」与结果条。
   - 怎么不对：第三层 tab 只写「审批记录」，批准/驳回后虽然记录从 1 条变 2 条，但页面上没有变化提示；主管可能不知道完整的审批留痕在哪里查。
   - 改法：tab 内加记录数量徽标（初始 1，审批后 2，`aria-label="审批记录，N 条"`）；结果条增加「审批记录已更新，可在「审批记录」中查看完整留痕。」；记录区标题改为「N 条 · 只增不删」；`submitResult` 的 `aria-live` 播报追加「审批记录已更新」。

2. **顶部「待审 N 单」与财务复核待办混淆**
   - 哪一屏 / 哪个元素：顶部 topbar 的 `topCount`。
   - 怎么不对：主管把 CG-001、CG-002 都批完后显示「待审 0 单」，但 CG-002 仍在「待财务复核」，读者容易理解成全部办结。
   - 改法：文案改为「主管待审 N 单」，明确是主管本人的待审范围；nav badge 同步 `title`。

3. **「审批流程」里财务复核当前节点用了绿色，和已通过同色**
   - 哪一屏 / 哪个元素：CG-002 批准后「审批流程」tab 中的「财务复核（条件节点）·当前节点」。
   - 怎么不对：节点圆点、当前节点标签为绿色，而该节点实际在等待另一名财务处理，不是已完成；与已下达的绿色语义冲突。
   - 改法：给条件节点加 `data-tone="finance"`，当前态圆点与「当前节点」标签改为琥珀；完成态仍为绿色。

### 这一轮改了什么

- `index.html`：`.layer-count` 徽标；结果条 `.rs-record-hint`；记录区 meta「只增不删」；`announce` 追加记录更新；`renderCounts` 文案/`title`；`flowHtml` 的 `financeStep` 加 `tone: 'finance'`，渲染 `data-tone`，CSS 增加琥珀当前节点。
- 复截：`shots/final-1366x768-cg001.png`、`shots/final-1920x1080-cg001.png`、`shots/final-state-record-tab-initial.png`、`shots/final-state-cg002-approved.png`、`shots/final-state-cg002-flow.png`、`shots/final-state-rejected.png`、`shots/final-state-rejected-record.png`。

---

## 复核轮（第 3 次查看，不再改）

- 再次逐张看 1366×768 / 1920×1080 初始态、CG-001 已下达、CG-002 待财务复核、CG-002 审批流程、空原因报错、驳回成功、审批记录层、审批详情的键盘焦点与滚动。
- 结论：未再发现「值得改的三处」。保留的已知取舍：
  - 1366×768 下内容区不滚动；这是把审批记录拆成独立层后的结果，详情/流程/记录三层各自完整展示。
  - 1920×1080 下正文卡与右栏下方留出约 300px 工作台底色：固定高度工作台 + 单页内容的结构选择，不强行拉高卡片。
  - 结果标题在「详情结果条 / 右栏审批结果 / 审批记录」出现三次，分别服务「当面看结果」「边看边决策」「审计留痕」三个语境，保留。
  - 左栏导航为演示上下文，已在侧栏写明「其他章节为静态示意」。

## 工具检查

- `design_lint.py check index.html`：红灯 0；黄灯 1 类「中点连接 2 处」——分别是 spec 逐字固定的「已下达 · 按供应商拆发 2 份备货任务」与页脚「演示数据 · 刷新页面恢复初始状态」，不是顺手模板装饰，保留。
- `offline.py index.html`：生成离线副本与原文件 70KB，断网首屏像素差 0.0%；原文件本身无外部依赖，`index.offline.html` 已清理，交付仍为 `index.html`。
- 静态检查：`http://`/`https://` 0 处；`localStorage`/`sessionStorage`/`IndexedDB`/`document.cookie` 0 处。

## 最终截图

- 1366×768：`shots/final-1366x768-cg001.png`
- 1920×1080：`shots/final-1920x1080-cg001.png`
- 交互状态：`shots/final-state-*.png`（二次确认框、CG-001 已下达、CG-002 待财务复核、审批流程、空原因报错、驳回成功、审批记录层、初始记录层）
- 三版方向对比（历史）：`shots/compare-three-1366.png`
