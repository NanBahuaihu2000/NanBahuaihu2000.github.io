# 采购单审核 · 单页交互稿（正式版）

面向有审批权限的采购主管的 PC 端「采购单审核」单页。两张手动补库存演示单（CG-001 / CG-002）同页切换，主管核对明细、整单金额和批准后去向，再批准或驳回。纯前端、无后端、断网可双击打开。

## 打开方式

直接双击 **`index.html`**（或拖进 Chrome / Edge）。不需要服务器、不需要联网。

- 默认打开 CG-001，左上两个单号可切换，也可用键盘 `← / →` 切换。
- 审批操作在右侧「审批」栏；批准需二次确认，驳回原因必填。
- 刷新页面恢复初始演示数据。
- 页面文件为单文件自包含：CSS/JS 内联、系统字体、内联 SVG，无任何外部请求。

## 交付物

| 文件 | 说明 |
|---|---|
| `index.html` | **正式交付页**（70KB，单文件，离线可开） |
| `shots/final-1366x768-cg001.png` | CG-001 初始态截图，1366×768 |
| `shots/final-1920x1080-cg001.png` | CG-001 初始态截图，1920×1080 |
| `shots/final-state-*.png` | 关键状态截图（二次确认、CG-001 已下达、CG-002 待财务复核、审批流程、空原因报错、驳回成功、审批记录层等） |
| `docs/acceptance-report.md` | 浏览器实测报告（33/33 通过，含四项必测、键盘、焦点、对比度） |
| `docs/requirements-extract.md` | 需求提取：主管要作的判断、所需字段、容易误判的审批边界 |
| `docs/spec.md` | 三方向共同设计 spec（数据、交互、可访问性、技术约束） |
| `direction-approved.md` | 六张方向卡、三版对比、AI 代选依据（用户明确授权跳过人工选稿） |
| `directions.md` | 六张方向卡（最佳设计师 ×2、现实参照 ×2、秒数轮盘 ×2） |
| `polish-log.md` | 正式版至少两轮截图打磨记录 + 复核结论 |
| `design-demos/dir-1.html` / `dir-2.html` / `dir-3.html` | 三版完整初稿（保留） |
| `shots/dir-*-before/after-*.png`、`shots/compare-three-1366.png` | 三版截图与同视口对比图 |
| `docs/polish-dir-1.md` / `docs/polish-dir-2.md` / `docs/polish-dir-3.md` | 三版各自的一轮截图打磨记录 |
| `refs/` | 研究与参考截图（飞书审批、SAP Fiori、方向样张），仅用于设计过程，不进入交付页 |
| `.huashu-design/` | 本次任务 `HUASHU_DESIGN_HOME`（设在输出目录内）的外观账本 |

## 实测结果摘要

完整报告见 `docs/acceptance-report.md`（2026-12-03 20:36，Chromium/Playwright，file:// 加载）。

| 必测项 | 结果 | 关键证据 |
|---|---|---|
| 批准 CG-001 → 已下达 | PASS | 结果标题「已批准 · 已下达」；按供应商拆发 2 份：甲粮油 ¥24,000.00 / 乙粮油 ¥26,000.00 |
| 批准 CG-002 → 待财务复核 | PASS | 结果标题「已批准 · 待财务复核」；转交财务专员李静；明确「主管批准不等于下达」 |
| 空原因驳回被拦截 | PASS | 错误文字「请填写驳回原因后再提交。」可见；对话框不关闭、状态不变、焦点回原因框、`aria-invalid=true` |
| 填写原因后驳回成功 | PASS | 状态「已驳回」；原因全文可见；「审批记录」层含 2 条记录、驳回原因、审批人、时间 |

其他：33/33 项通过；157 个文本节点对比度检查 0 违规；键盘可完成全部操作（含跳过导航、两单方向键切换、三层信息 tab、对话框 Tab 不逃逸、Esc 关闭并还焦）；1366×768 与 1920×1080 无横向滚动；零外部请求；控制台零报错；刷新恢复初始；重复审批不产生第二次结果。

## 工具检查

- `design_lint.py check index.html`：红灯 0；黄灯 1 类「中点连接 2 处」为 spec 固定文案（保留）。
- `offline.py`：断网首屏像素差 0.0%；原页零外部依赖，`index.offline.html` 副本已清理，交付文件仍为 `index.html`。
- 静态检查：无 `http(s)` 外部地址；无 `localStorage` / `sessionStorage` / `IndexedDB` / `cookie` 持久化。

## 设计方法与来源

- 需求依据（只读）：`/Users/Geoffrey/www/supply-chain/FDE-work-1/spec/` 中 REQ-023、AC-023-04、04-rules/access-control。
- 流程依据：`/Users/Geoffrey/github/k/knowledge/AI笔记/AI设计.md`「从需求文档到交互稿」。
- 设计流程与 gate：`huashu-design`（六张方向卡 → 三版完整初稿 → 选稿 → 正式版 ≥2 轮截图打磨）。
- 交互/可访问性查询：`ui-ux-pro-max`（查询记录见 `docs/ux-queries.md`）。
- 三版同数据、同视口对比：`shots/compare-three-1366.png`；AI 选稿依据：`direction-approved.md`。

## 明确未验证 / 边界

- 浏览器仅实测 Chromium（Playwright）；Chrome / Edge 同引擎，但未在 Safari / Firefox 手工复核。
- 未物理断网双击验证；以「零外部请求 + file:// 加载 + 单文件自包含」等效验证。
- 未做 VoiceOver / NVDA 屏幕阅读器人工实测；已完成语义、`aria-live`、焦点管理、键盘路径检查。
- 财务复核操作不在本页办理；CG-002 批准后只呈现「待财务复核」与接手人。
- 审批记录仅存在于当前页面会话；刷新恢复初始演示数据（按任务要求）。
- 页面不展示税率/税额明细（演示数据只给了含税总额），金额口径统一标「含税」。
- 应用外壳左侧其他章节为静态示意，侧栏已写明演示范围。
