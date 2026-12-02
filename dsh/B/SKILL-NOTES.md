# 本轮技能执行简记

## 花叔 Design

- 读取 `SKILL.md`，按 DeepSeek Harness 的说明把 `HUASHU_DESIGN_HOME` 设为当前工作区的 `.huashu-design`。
- 启动三件事：`learn.py 徐州 供应链 采购审批 桌面管理后台`（无历史偏好）、`design_lint.py ledger`（外观账本为空）、`capabilities.py`（T0；playwright 可用，无生图工具）。本轮是桌面后台，主角素材是数据与单据本身，不需要照片或生图。
- 读模块手册 `references/modules/web.md`、`references/directions.md`、`references/polish-loop.md`；打开 `sheet-web.jpg`、`sheet-east.jpg` 和抽到的两张单张样张 `web/06-bold-big-type.jpg`、`east/06-hk-street-signs.jpg`。
- 写六张方向卡到 `directions.md`，按“最佳设计师 ×2 / 现实参照 ×2 / 秒数轮盘 ×2”组织，挑三张做完整版；秒数 S=06，网页抽到 06 巨型字，东亚抽到 06 香港街招（后者只做备选）。
- 现实参照：`ref_board.py` 截取 Ramp Spend Management 产品页（`refs/ramp-1.jpg`），`ref_card.py measure` 得 92% 中性白、0% 彩色、十段内容占比 21/18/5/3/10/6/8/6/6/16；飞书审批产品页（`refs/feishu-product-1.jpg`）得 85% 浅色底、15% 彩色。Stripe 仪表盘的 ref_board 截出来接近纯色（懒加载/反爬），未采用，也没有假装看过。
- 三个方向各一个自包含 HTML，无 CDN、无外部字体、无图片请求；用本机 Chromium 以 1440×900 截初始状态。`polish.py shot` 各跑一轮，按 `polish-loop.md` 的八个问题挑最伤的三处并改，记录在 `design-demos/polish-log.md`。
- `design_lint.py check` 三版均无红灯、无模板装饰；`design_lint.py compare` 显示三版色板/骨架拉开（骨架相关 −0.04 / 0.01 / −0.00）。
- 没有品牌资产协议和 `brand-spec.md`：这是虚构项目名“徐州供应链”，没有真实 logo / VI 可取；页面里的标记是自己画的供应链横线符号，不冒充任何真实品牌。

## UI UX Pro Max

检索词与实际用法：

| 查询 | 结果/采用 |
| --- | --- |
| `enterprise procurement approval back-office desktop admin --design-system -p "Xuzhou Supply Chain" --density 8 --variance 5` | 返回 Swiss Minimalism + Hero/Features/CTA 的营销页骨架和蓝橙配色。后台不适用，只采用“轻量阴影、清晰层级、200–250ms hover、对比度与键盘焦点”这几条 |
| `enterprise admin dashboard operations --domain product` | 命中 B2B Service / Analytics Dashboard；采用“专业蓝 + 中性灰、信息密度优先”的方向，不采用 landing page 模式 |
| `procurement enterprise back office --domain product` | 0 条命中；换更宽关键词后仍以企业后台/分析型产品为依据 |
| `swiss minimalist enterprise data dense --domain style` | 命中 **Data-Dense Dashboard**；采用 12 栏网格、8–12px 间距、36px 行高、240px 侧栏、56px 顶栏、12–14px 表格字号、粘性表头、行 hover |
| `dense data table approval --domain ux` | 采用“宽表用横向滚动/卡片降级、批量操作”的思路；三版在 1440 均无横向溢出 |
| `role based access permission admin --domain ux` | 采用“关键文案不可只靠截断；紧凑控件要有语义和可见状态” |
| `confirmation dialog destructive action --domain ux` | 采用：通过/驳回前确认、成功 toast、驳回为不可逆动作 |
| `sticky table header scroll` / `status badge color text` / `toast success message` / `stepper approval progress` / `empty state no results` | 采用状态“颜色 + 文字 + 圆点”三重表达、toast 3.8 秒自动消失、审批链步骤指示、禁用态 |
| `approval workflow audit trail --domain ux` | 0 条命中；审批记录改用规格里的“保留原审批记录及原因”直接实现 |
| `professional chinese enterprise dashboard --domain typography` | 命中 Noto Sans SC；因离线交付改用 PingFang SC / 宋体 / 微软雅黑本地字体栈，避免网络字体 |
| `enterprise finance trust --domain color` | 命中 Banking/Traditional Finance 的深海军蓝 + 金 + 浅灰；只借“信任深色 + 一个暖金属点”的关系，三版各自从题材重新取色（墨绿、松烟、黑白红） |

采用的交互/可访问性建议：

- 金额右对齐、等宽数字（tabular-nums），分/角/元不因字宽跳动。
- 状态不只靠颜色：文字 + 圆点/图标；驳回红、待审琥珀、已下达绿。
- 审批链用步骤指示，不用抽象流程图；财务复核节点明确写“另一名财务”。
- 通过/驳回都有确认对话框；驳回原因必填，确认后按钮进入禁用态，toast 反馈结果。
- 12px 标签下限、14px 正文、4.5:1 对比度、2–3px 可见焦点环；出问题的浅灰和红字已按 lint 结果修过。
- 未采用：营销页 Hero 结构、蓝橙品牌色、240px 固定侧栏、移动端安全区/触控规则（本阶段是 1440×900 桌面）。

## 工具未运行/无结果

- ui-ux-pro-max 的 `--domain product "procurement enterprise back office"` 与 `--domain ux "approval workflow audit trail"` 均返回 0 条；已换关键词并明确说明不是数据库匹配。
- 花叔 `ref_board.py` 对 Stripe 仪表盘截图失败（接近纯色），改用 Ramp 与飞书两个能亲眼看到的参照；没有把未看到的 Stripe 页面写进方向卡。
- 其余脚本（learn / capabilities / ref_card / polish / design_lint / Playwright 截图）均实际执行成功。

## 第二阶段（选定方向 1：白纸裁决）

- 用户原话「1」已写入 `direction-approved.md`；正式入口 `output/index.html`，样式与交互由方向 1 长出来，没有换骨架。
- 完成：采购提交、主管通过/驳回、超线转另一名财务、财务通过/驳回、驳回留原因与额度释放、修改数量后 v2 重提、按新合计重判审批层级、供方按本方明细查看、角色/供方切换、重置演示、审批记录、重复操作锁。
- 花叔：`polish.py shot output/index.html` 跑 2 轮（见 `output/polish-log.md`）；`design_lint.py check` 在 1440×900 与 1366×768 均无红灯/模板装饰；`design_lint.py ledger add output/index.html --project 徐州供应链采购审批` 记入外观账本；15 张关键状态截图在 `screenshots/`。
- UI UX Pro Max：本阶段没有再新增检索词，沿用第一阶段的 Data-Dense Dashboard、确认对话框、成功 toast、审批步骤指示、状态“颜色+文字+圆点”、12px 标签/4.5:1 对比度、等宽数字建议；未采用其营销页 Hero 与移动端规则。
- Playwright 实际验证全部通过：正常路径、CG-001 恰好 50,000、CG-002 50,000.01、主管驳回重提、财务驳回重提、重复确认、供方 A/B 数据隔离、1440/1366 布局；控制台错误 0，外部请求 0。详细数字见 `VERIFICATION.md`。
- 工具均实际执行成功；本阶段没有工具失败或无结果需要说明。
