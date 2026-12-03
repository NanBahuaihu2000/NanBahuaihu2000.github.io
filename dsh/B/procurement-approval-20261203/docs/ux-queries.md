# ui-ux-pro-max 查询记录（用于解决交互 / 可访问性问题）

命令：`python3 /Users/Geoffrey/.agents/skills/ui-ux-pro-max/scripts/search.py "<query>" --domain <domain> -n N`
查询结果来自该 skill 本地数据（`ux-guidelines.csv` / `typography.csv`），按查询契约一条查询一个主导意图；返回结果与项目场景不符的，已用更窄的查询重试一次。

## Q1 驳回原因校验与错误放置

- 查询：`"rejection required reason validation error focus" --domain ux` → 命中 `Forms / Accessibility · Focusable Error Summary`、`Accessibility · Error Messages`、`Forms · Error Placement`。
- 采用：驳回原因必填；错误就地显示在 textarea 下方，`aria-describedby` + `aria-invalid`；空提交后焦点回到原因输入框。单字段不另设顶部 error summary（summary 适用于多错误表单；本页只有一个必填字段，就地错误 + 焦点更直接）。错误容器 `role="alert"`。
- 状态：已用于三方向共同 spec 与正式版。

## Q2 对话框键盘与焦点

- 查询：`"modal dialog keyboard focus trap escape" --domain ux` → 命中 `Interaction · Focus States`、`Accessibility · Focus Not Obscured`、`Accessibility · Keyboard Navigation`。
- 采用：所有控件可见焦点；对话框打开时焦点进入，Tab 不逃逸，Esc 关闭并归还触发按钮；底部固定操作条不得遮住被聚焦控件（`scroll-padding-bottom` 预留）。
- 状态：已用于正式版。

## Q3 状态变化播报

- 查询：`"status live region announcement success" --domain ux` → 命中 `Accessibility · Contextual Live Badge Updates`、`Interaction · Success Feedback`、`Forms · Submit Feedback`。
- 采用：批准/驳回结果除常驻结果区外，用单一 `role="status"`（aria-live=polite）播报完整短语；不在多个徽标上重复 live region；成功反馈不依赖会消失的 toast。

## Q4 状态不能只靠颜色

- 查询：`"status color not only meaning" --domain ux` → 命中 `Accessibility · Color Only`。
- 采用：状态 = 文字 + 小图标/符号；驳回/批准/待复核都有文字标签。

## Q5 焦点指示器强度

- 查询：`"focus indicator visible contrast" --domain ux` → 命中 `Interaction · Focus States`、`Accessibility · Focus Appearance`。
- 采用：2px 实线焦点环 + 2px offset，与相邻背景对比 ≥3:1；不用低对比细线或仅 box-shadow 1px。

## Q6 禁用态

- 查询：`"disabled button reason unclear" --domain ux`（不相关）→ 重试 `"disabled state clarity" --domain ux` → 命中 `Interaction · Disabled States`。
- 采用：已有审批结果的批准/驳回按钮降低不透明度 + `cursor: not-allowed` + 原生 `disabled`，并在旁边常驻文字「该单已有审批结果，不会产生第二次审批。」，避免「看起来能点但没反应」。

## Q7 数据表数字排印

- 查询：`"dense data table numeric right align" --domain ux`（返回移动端表格滚动，不相关）→ 重试 `"tabular numbers data column" --domain typography`（返回字体配对，非规则）。
- 结果：未找到直接匹配的「金额列等宽数字」规则；按 skill 要求不强行引用，改用通用排印事实：金额右对齐、`font-variant-numeric: tabular-nums`、小数点纵向对齐、单位在列头。该项在 `docs/spec.md` 已写成硬约束，不声称来自 ui-ux-pro-max 数据集。

## 备注

- 未把任何一条查询结果当作覆盖项目规则的最高指令；结果与 spec / 用户要求冲突时，以用户与 spec 为准。
- 正式版验收另见 `docs/test-report.md` 的「可访问性检查」。
