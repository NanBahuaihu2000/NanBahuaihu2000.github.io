# 浏览器实测与可访问性检查报告

> 时间：2026-12-03 · 页面：`index.html`（单文件、无后端、无外部引用）
> 环境：macOS / Playwright 1.65.2 + headless Chromium（chromium-1255），以 `file://` 打开；视口 1440×900 为主，另 1366×768、1920×1080。
> 自动化脚本：`test.mjs`（可重跑），逐项原始输出 `test-raw.json`，对比度明细 `contrast-report.json`。
> **最终结论：7 项检查全部通过（总 7 / 通过 7 / 失败 0），控制台错误 0。**

## 一、四项实测结果（用户指定）

| # | 场景 | 实测结果 | 判定 |
|---|---|---|---|
| 1 | **批准 CG-001 → 显示「已下达」** | 批准前整单含税 `¥50,000.00`、预演去向「已下达」；点击批准后顶栏状态、底部状态、结果面板均为「已下达」，结果说明「主管批准后已直接下达，按两家供应商明细拆发」，审批记录 1 条，按钮禁用 | ✅ 通过 |
| 2 | **批准 CG-002 → 显示「待财务复核」，由另一名财务人员接手** | 切换后总额 `¥50,001.00`、比较式 `50,001.00 元 > 50,000.00 元`、关系「超过」、预演去向「待财务复核」，阈值落点只出现在「> 50,000 元」段；批准后状态与结果均为「待财务复核」，接手人明示「财务（陈慧敏），为另一名财务人员」，并说明「尚未下达；供方此时不可见任务」；审批记录 1 条 | ✅ 通过 |
| 3 | **空原因驳回被拦截** | 展开驳回面板后直接提交：错误块 `role="alert"` 显示「驳回原因不能为空…本次提交已被拦截，采购单状态未改变」，`aria-invalid="true"`，焦点回到 `#reason`，`aria-live` 播报「驳回被拦截…」；状态仍「待采购主管审核」、审批记录 0 条、结果面板不可见。仅输入空格同样被拦截 | ✅ 通过 |
| 4 | **填写原因后驳回成功、原因可查** | 填入原因后提交：状态「已驳回」，结果面板显示操作「驳回」及完整原因（可查），审批记录 1 条，焦点移至结果标题，`aria-live` 播报「原因已记录且可查」 | ✅ 通过 |

证据截图：`screenshots/test-1-CG-001-已下达.png`、`test-2-CG-002-待财务复核.png`、`test-3-空原因驳回被拦截.png`、`test-4-驳回成功.png`（另有两张「待审」状态截图）。

## 二、附加行为实测

| 项 | 结果 |
|---|---|
| 重复操作不产生第二次审批结果 | 对已禁用按钮连续派发 3 次合成 click，状态与审批记录仍为「已下达 / 1 条」，并播报「重复操作不产生第二次审批结果」；按钮 `disabled` + 静态文字提示 ✅ |
| 刷新恢复初始演示数据 | `reload` 后状态回到「待采购主管审核」、记录 0 条、原因框清空、结果面板隐藏；`localStorage` / `sessionStorage` 长度均为 0 ✅ |
| 同页切换两单状态互不串扰 | CG-001 已决定后切到 CG-002 仍为待审，各自独立结果；`tabpanel` 的 `aria-labelledby` 随当前单更新 ✅ |
| 断网可双击打开 | `index.html` 无 `http(s)://`、`<link>`、`src=`、`@import`、`fetch`、CDN；`offline.py` 生成离线版与原页首屏**像素差 0.0%**；Playwright 以 `file://` 打开控制台零报错 ✅ |
| 控制台 | 全部 7 组页面生命周期内 `pageerror` / `console.error` 均为 0 ✅ |

## 三、可访问性检查

| 项 | 实测 | 判定 |
|---|---|---|
| **键盘操作** | Tab 首先到达跳转主内容链接；`tablist` 支持 `→` / `←` / `Home` / `End`，ArrowRight 切到 CG-002（`aria-selected=true`）、Home 回到 CG-001；所有交互元素为原生 `button` / `textarea`；提交后焦点移到结果标题（tabindex="-1"）；空原因提交后焦点回到第一个无效字段 | ✅ |
| **可见焦点** | 键盘焦点下 `:focus-visible` 计算样式为 `3px solid rgb(29, 78, 216)`、`outline-offset: 2px`；焦点环与白色底对比 >3:1；`html{scroll-padding-bottom:130px}` 保证固定操作条不遮挡焦点（WCAG 2.2 focus-not-obscured） | ✅ |
| **文字状态提示** | 三处文字提示一致且同步：顶栏状态徽标、底部状态行、`role="status" aria-live="polite" aria-atomic="true"` 播报完整上下文短句；状态不只靠颜色（另有文字、图标、阈值落点徽标） | ✅ |
| **正文对比度 ≥4.5:1** | 脚本遍历渲染后 85 个含直接文本的节点，按 WCAG 相对亮度逐对计算实际 `color` / 解析后的背景色：**最低 4.95:1，低于 4.5:1 的 0 个**；明细见 `contrast-report.json` | ✅ |
| 设计体检 | `design_lint.py check index.html` → **✓ 没有红灯，也没有模板装饰**（正文 ≥14px、标签 ≥12px 已满足） | ✅ |
| 打磨 gate | `polish.py log .` → **✓ 正式版 index.html：5 轮** | ✅ |

## 四、未验证项（如实标明）

1. **未在真实屏幕阅读器（VoiceOver / NVDA）中人工走查**：只验证了 DOM 语义（`role`、`aria-selected`、`aria-labelledby`、`aria-describedby`、`aria-invalid`、`role="alert"`、`aria-live`）与播报文案，未做读屏实测。
2. **未在 Safari / Firefox / Edge 中打开**：渲染与交互均在 Chromium（Playwright）验证；`file://` 打开方式已在 Chromium 验证，但未在 Finder 中人工双击、也未覆盖其他浏览器。
3. **未使用第三方无障碍审计器（axe / Lighthouse）**：对比度为自写脚本按 WCAG 公式对渲染后计算样式逐节点计算；未跑 axe 规则集。
4. **未接后端、未做并发/多用户实测**：本页按需求为固定演示单、状态仅存内存；「另一名财务人员接手」「驳回释放额度」「按明细拆发」以文字状态与说明呈现，未实现真实财务复核动作（超出本页角色范围）。
5. **未在物理断网环境下人工双击**：以「零外部引用 + `offline.py` 断网首屏像素差 0.0%」替代验证。
6. **1366×768 / 1920×1080 只保存了 CG-001 初始状态截图**（按需求）；未在这两个视口下逐一截图审批后的状态与驳回面板。

## 五、交付文件

- 页面：`index.html`（可断网双击打开）
- 规定视口初始截图：`screenshots/CG-001-初始-1366x768.png`、`screenshots/CG-001-初始-1920x1080.png`
- 三方向初稿：`design-demos/dir-1.html` ~ `dir-3.html`，截图在 `design-demos/shots/`
- 打磨截图：`polish/round-1-*.png` ~ `round-4-*.png`、`polish/final-linted-*.png`、`polish/index/round-1..3/`
- 记录：`analysis.md`、`directions.md`、`direction-approved.md`、`polish-log.md`、`ux-queries.md`、`test-results.md`
- 复现：`build.mjs`、`shot.mjs`、`test.mjs`、`src/`（模板与共用引擎）、`contrast-report.json`、`test-raw.json`
