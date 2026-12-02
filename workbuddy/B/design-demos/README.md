# 第一阶段交付 · 三个设计方向

徐州供应链项目 · 中文桌面管理后台静态交互稿 · 本次仅覆盖 REQ-023 / AC-023-04 采购审批与下达。
双击任一 `.html` 即可离线打开，无 CDN、无外部字体、无网络请求，数据与资源均在文件内。

## 三方向（各一句话取舍）

| 方向 | HTML | 1440×900 真实浏览器截图 | 设计取舍 |
| --- | --- | --- | --- |
| **dir-1 单据审阅台** | `dir-1.html` | `dir-1-1440x900.png` | 把审批还原成「读单据 → 签批」，以单据头、逐行明细与右侧窄签批栏的信息顺序服务主管与财务的审阅习惯，整页只留一处彩色用于越阈值提示。 |
| **dir-2 阈值流程台** | `dir-2.html` | `dir-2-1440x900.png` | 把 50,000.00 与 50,000.01 的一分之差做成可量读的越线标尺，让本次验收核心一眼可判，代价是日常批量处理效率略低。 |
| **dir-3 分栏工作台** | `dir-3.html` | `dir-3-1440x900.png` | 以左列表 + 中详情 + 右操作的分栏结构保证多单并列与可重复演示的操作效率，取消圆角与装饰边框，只靠网格与字重建立秩序。 |

三版骨架互异（居中单据＋签批栏 / 流程条＋阈值标尺＋分栏 / 左列表＋中详情＋右操作），气质互异
（安静克制 / 中性带一处大胆 / 冷静高密度），不挤在同一外观家族。

## 三版统一的初始状态（保证可横比、可重复演示）

- 角色：采购主管 · 周振；页面：采购管理 › CG-002 审批详情
- CG-002 状态「待采购主管审核」；CG-001 同为「待采购主管审核」；两单均未产生任何审批动作
- CG-001 自动缺口采购，整单含税 ¥50,000.00（甲 ¥30,000.00 / 乙 ¥20,000.00）
- CG-002 手动补库采购，整单含税 ¥50,000.01（甲 ¥30,000.00 / 乙 ¥20,000.01）
- 角色可切换（采购员 / 采购主管 / 两名财务 / 甲供方 / 乙供方），单据可切换，Tab / 弹窗 / 必填校验均可点击

**三版已通过真实点击冒烟测试**：通过弹窗、驳回原因必填校验、供应商角色下隐藏审批操作、单据切换、无 JS 报错。
方向初稿不推进业务状态；完整状态流转在选定方向后的第二阶段交付。

## 业务依据（不编造规则）

规格链路：`spec/README.md` → `02-modules/orders-and-inventory.md#req-023` →
`06-acceptance/scenarios.md#ac-023`（AC-023-04）→ `03-states/orders-and-procurement.md` →
`04-rules/access-control.md` → `04-rules/quantities-and-pricing.md` → `01-workflows/procurement.md` →
`00-overview` / `glossary` / `dictionary`。

关键结论：**按整单含税总额审批**；通过且不超过 50,000 元 → 已下达；超过 50,000 元 → 待财务复核，
须**另一名财务人员**通过；驳回留原因、操作人、时间与原版并释放未生效额度；重复提交或通过返回原结果；
获批前供方不可见任务，获批后按各自明细拆发；供应商仅见本方任务及采购价。

**规格未定义的业务决定**（共 7 项，含演示字段值、财务账号数量、重提是否可改金额、已终止触发入口、
申请人不得自审的演示形式、供应商字段边界、离线字体降级）已逐条标在 `../directions.md` 第二节；
页面底部也标注了哪些字段是虚构补齐的演示数据。

## 实际执行的技能步骤（简记）

**花叔 Design（方向探索与截图打磨）**
1. 完整读取 `SKILL.md` 并正式加载；执行开工三件事：`learn.py`（无偏好记录）、
   `design_lint.py ledger`（外观账本为空）、`capabilities.py`（WorkBuddy / CodeBuddy，T0+T1）；
   `HUASHU_DESIGN_HOME` 设为工作区下 `.huashu-design`。
2. 路由到 web 模块，读 `references/modules/web.md`、`typography.md`、`directions.md`、
   `design-styles.md` 网页/中文与东亚分区，并打开 `sheet-web.jpg` 样张总览。
3. 秒数轮盘 `S=24` → 网页区 5 号「纯 CSS 几何插画」、中文与东亚区 1 号「吕敬人书籍设计」。
4. 按三套逻辑各出两个候选，写成六张方向卡（`../directions.md`）；挑三张做完整版，另三张留作备选。
5. 三个完整版各过一轮打磨环（`../polish-log.md`，dir-2 追加一轮），每版先记「最伤三处」再改再截。
6. Gate 文件物化：`../polish-log.md`、`../direction-approved.md`。

**UI UX Pro Max（桌面采购后台的设计系统与交互建议）** —— `search.py` 共 10 次检索：

| # | 检索词 | 参数 |
| --- | --- | --- |
| 1 | `enterprise procurement approval admin dashboard` | `--design-system --density 8 -p "Xuzhou Supply Chain"` |
| 2 | `approval workflow confirmation dialog` | `--domain ux -n 5` |
| 3 | `status badge data table enterprise` | `--domain ux -n 5` |
| 4 | `internal admin dashboard data table dense`（窄化重试） | `--design-system --density 8 -p "Procurement Console" -f markdown` |
| 5 | `role based visibility disabled action` | `--domain ux -n 4` |
| 6 | `tabular numbers financial table` | `--domain ux -n 4` |
| 7 | `status icon accessible label` | `--domain icons -n 4` |
| 8 | `multi step approval progress indicator` | `--domain ux -n 4` |
| 9 | `chinese CJK typography font stack` | `--domain typography -n 4` |
| 10 | `enterprise admin conservative navy` | `--domain color -n 4` |

**采用的建议**：密度 8/10 的 Data-Dense Dashboard；Corporate Navy/Grey 保守状态色语义；
多步流程步骤指示器；不可逆操作二次确认；成功 toast；`role="status" aria-atomic` 完整短语播报；
禁用态 `opacity + cursor-not-allowed`；紧凑控件用原生 `button + aria-pressed/selected`；
表格 `overflow-x-auto`；金额千分位与 `tabular-nums`；统一线性 SVG 图标族、不用 emoji；
4.5:1 对比、可见焦点环、`prefers-reduced-motion`、hover 150–300ms；中文用西文在前／中文在后的
fallback 链、`font-synthesis:none`、`line-break:strict`、直角引号。

**未采用的建议（附理由）**：首次检索返回的 Glassmorphism 深色 + 绿色强调 + Real-Time Operations
Landing 的 Hero/CTA/Logo 墙结构（与中文采购审批后台不符，且属花叔点名的「AI 感」外观）；
Fira Code / Fira Sans（不覆盖中文且依赖 Google Fonts CDN，违反离线要求）；
Enterprise Gateway 的营销门户结构（Mega menu / Contact Sales）；Bold Typography、Cyberpunk 等风格配置
（与严谨财务语境冲突）。窄化重试后改采 Data-Dense Dashboard + 保守蓝灰配色语义。

## 工具状态（如实）

- **正常运行**：`learn.py`、`design_lint.py ledger`、`capabilities.py`、UI UX Pro Max `search.py`（10 次）、
  系统 Google Chrome headless（生成 1440×900 真实浏览器 PNG，尺寸经 `sips` 核验）、iframe 真实点击冒烟测试。
- **未能运行**：`ref_board.py`（报「需要 Playwright」，参考板未生成）、`verify.py`（报「playwright未安装」）、
  `polish.py shot`、`design_lint.py check`（报「体检跳过：没装 Python 版 playwright」）；
  三个 Python 解释器均 `import playwright` 失败；Pillow/PIL 亦未安装，像素级底边分析未运行。
- **替代做法**：打磨环改用「Chrome headless 截原尺寸图 → 逐张人工看图 → 记入 `polish-log.md`」；
  用 1440×1200 诊断图目视确认 900px 内无内容被硬裁；可读性与红线人工核对。
  现实参照候选因未亲眼看到参考板，**只借机制层，未声称量过色板或版面数字**（见 `../directions.md` 第六节）。
- **离线字体**：不引 Google Fonts CDN，改用显式系统中文栈（PingFang SC / Hiragino Sans GB /
  Microsoft YaHei / Noto Sans CJK SC）+ `tabular-nums`。

## 下一步

提交三个方向后停下，等待选择。另三个备选方向卡在 `../directions.md`；选定后进入第二阶段，
交付入口 `output/index.html`。
