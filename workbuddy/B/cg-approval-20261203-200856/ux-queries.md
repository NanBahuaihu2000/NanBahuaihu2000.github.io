# ui-ux-pro-max 查询与应用清单

> 触发条件：正式版沿用 Dir 1 样式后，对「尚未解决的交互或可访问性问题」按 `ui-ux-pro-max/SKILL.md` 查询。
> 查询方式：`python3 /Users/Geoffrey/.agents/skills/ui-ux-pro-max/scripts/search.py "<query>" --domain ux -n <N>`（单一意图、2–5 个词，结果均来自 `ux-guidelines.csv`，标记为 Web/All 平台）。
> 下表记录**实际查到的规则**与**在正式版中的落地方式**；未查到精确匹配的项在末尾如实标注。

| # | 查询 | 查到的规则（Category / Issue / Severity） | 正式版落地 |
|---|---|---|---|
| 1 | `error summary validation` | Forms/Accessibility · Focusable Error Summary（High）；Accessibility · Error Messages（High）；Forms · Error Placement（High） | 空原因驳回时：内联错误置于 textarea 下方并用 `aria-describedby` 关联；错误块 `role="alert"`；焦点移回第一个无效字段 textarea（单字段表单无需顶部 summary）；保留内联错误 |
| 2 | `focus visible keyboard` | Interaction · Focus States（High）；Accessibility · Focus Not Obscured Enhanced / Minimum（Medium/High） | 所有交互元素 `:focus-visible` 3px 实心焦点环 + 2px offset；底部固定操作条以 `html{scroll-padding-bottom:...}` 预留，保证焦点不被固定条遮挡；tablist 支持 ←/→/Home/End |
| 3 | `live status announcement` | Accessibility · Contextual Live Badge Updates（High）；Forms · Submit Feedback（High） | 单一 `role="status" aria-live="polite" aria-atomic="true"` 区域，播报完整上下文短句（如「CG-002 已批准，状态待财务复核，须由另一名财务人员接手」），不播报裸数字；同时更新可见文字状态提示 |
| 4 | `destructive confirmation action` | Interaction · Confirmation Dialogs（High）；Feedback · Confirmation Messages（Medium） | 驳回作为不可逆动作：不直接提交，先展开独立「驳回原因」步骤（`驳回` → 填写 → `提交驳回`），提供「取消」退出；提交后给出结果卡片与文字反馈 |
| 5 | `color contrast 4.5` | Accessibility · Color Contrast（High）；Accessibility · Color Only（High） | 全部正文/标签色对按 ≥4.5:1 选取，并用脚本对渲染后的实际 `color`/`background-color` 计算 WCAG 比值复核；状态一律「文字 + 图标/前缀」，不靠颜色单独表意 |
| 6 | `required field label` | Forms · Required Indicators（Medium）；Forms · Error Placement（High） | 驳回原因有可见 `<label for>`、红色 `*`（`aria-hidden`）+ 屏幕阅读器可读「（必填）」、`required aria-required="true"`；帮助文字常驻；仅空格视为未填写 |
| 7 | `disabled state clarity` | Interaction · Disabled States（Medium）；Typography · Heading Clarity（Medium） | 已决定后按钮 `disabled` + 0.45 透明度 + `cursor:not-allowed`，并在旁附可见文字说明；结果标题用 tabindex="-1" 接收焦点 |
| 8 | `reduced motion` | Animation · Reduced Motion（High）；Animation · Excessive Motion（High） | `@media (prefers-reduced-motion: reduce)` 关闭全部过渡；页面不使用入场动画，仅保留状态切换的即时反馈 |
| 9 | `duplicate submit prevention` | Forms · Submit Feedback（High）— 该查询未返回「幂等」专门条目 | 按 REQ-023「重复提交或通过返回原结果」自行实现：`state[id].result` 存在即直接返回原结果、`records` 恒为 1 条；此处如实标注：**ui-ux-pro-max 未查到幂等专门规则，依据 spec 实现** |
| 10 | `color not only indicator` | Accessibility · Color Only（High）（另返回 Accessible Authentication，与本页无关，已排除） | 阈值落点、状态徽标、错误提示、批准去向均同时有文字与图形/前缀；不依赖红绿区分 |

**查询结论**：正式版需解决的交互/可访问性问题共 8 类，均有 `ux` 域的验证结果支撑；第 9 类（重复操作幂等）由 spec 明确规定，数据集无对应条目，已如实标注。查询结果未持久化到项目目录（按 SKILL.md「不持久化未验证输出」的要求，仅在本清单中记录已核对的规则 ID 与内容）。

**正式版具体改动（相对 Dir 1 初稿）**
- 增加跳转主内容链接（skip link）、`role="tablist/tab/tabpanel"` 与方向键导航、结果标题焦点接收。
- 增加可见文字状态提示条（不只是底部一行）：顶部状态徽标 + 底部状态行 + `aria-live` 播报三者一致。
- 驳回错误块改为 `role="alert"`，并与 textarea 通过 `aria-describedby` 关联；空原因时 `aria-invalid="true"`。
- 按钮禁用态加入 `cursor:not-allowed` 与文字说明；增加 `prefers-reduced-motion`。
- 补齐 `1366×768` 小视口：压缩首屏纵向节奏，确保金额、阈值落点、去向、明细、合计、操作条同屏可见。
- 所有颜色对经脚本实测 ≥4.5:1，见 `test-results.md`。
