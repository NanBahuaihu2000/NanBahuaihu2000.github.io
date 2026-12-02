# 术语与关键词索引

有链接的术语以对应章节为准，其余以本表为准。字段见[数据字典](../05-data/dictionary.md)，关联见[实体关系](../05-data/entities.md)。

## 参与方与角色

| 术语 | 含义 |
| --- | --- |
| 甲方 | 经营采购与配送的中间商 |
| [供应商](../02-modules/master-data.md#req-006) | 向甲方供货的上游主体 |
| [客户](../02-modules/master-data.md#req-005) | 接受配送的下游客户，含机关事业单位、学校、企业、经销商、零售门店及散客档案 |
| [内部角色、食品安全负责人](../04-rules/access-control.md#角色与数据范围) | 内部角色承担采购、财务、仓储、质检、配送、总管理职责；食品安全负责人单独授权，负责资质核查、质量事件、冻结召回、公开追溯审核及监管授权导出 |
| [消费者](../02-modules/orders-and-inventory.md#req-010) | 无需登录即可扫码查询公开溯源信息的人 |

## 单据与对象

| 术语 | 含义 |
| --- | --- |
| [商品合集、合集价](../02-modules/master-data.md#req-004) | 按客户配置、按时段生效的销售目录；合集价为目录行的含税销售价 |
| [供货条件](../02-modules/master-data.md#供货条件) | 商品与入围供应商间约定的结算关系 |
| [销售订单 / 订单行](../02-modules/orders-and-inventory.md#req-007) | 记录下单、审核、履约与变更 |
| [采购单 / 备货单 / 采购行](../02-modules/orders-and-inventory.md#req-023) | 采购单记录计划和审批，备货单记录审批后推送给各供应商的任务 |
| [实际批次](../05-data/entities.md) | 供货、生产与质量追溯的实物单元 |
| [随货码 / 箱码 / 子码 / 溯源码](../02-modules/orders-and-inventory.md#req-010) | 商品追溯标识，码值唯一且不可预测 |
| [入库事件 / 出库单 / 运单](../04-rules/documents-and-integrations.md#单据) | 分次过账与配送的作业单据 |
| [有效验收（有效签收）](../03-states/delivery-and-after-sales.md#验收状态) | 人员、版本与数量凭据齐备的验收结果 |
| [售后工单](../03-states/delivery-and-after-sales.md#售后状态) | 记录沟通、退换货、赔付与退款结果 |
| [召回单](../02-modules/orders-and-inventory.md#recall-order) | 食品安全负责人按商品及实际批次发起，记录通知、回执、回收与处置；结案后批次仍隔离 |
| [公众溯源反馈](../02-modules/orders-and-inventory.md#trace-feedback) | 公众扫码校验通过后匿名提交的反馈，采购受理，质量线索转食品安全负责人 |
| [对账单 / 调整单 / 发票 / 核销回执](../02-modules/reconciliation-and-integrations.md#req-015) | 对账、开票与结算凭据 |

## 数量、价格与库存口径

| 术语 | 含义 |
| --- | --- |
| [主单位 / 辅单位 / 换算系数](../04-rules/quantities-and-pricing.md#单位与换算) | 库存、对账与同步统一换算为主单位 |
| [现存 / 锁定 / 可用 / 待检](../04-rules/quantities-and-pricing.md#库存数量与过账) | 四种库存数量口径 |
| [实拣 / 装箱](../02-modules/orders-and-inventory.md#分拣装箱)、[实发 / 实收 / 拒收 / 缺件](../03-states/delivery-and-after-sales.md#验收状态) | 各次分拣、发运与验收的实量 |
| [计划量 / 下达量 / 到货量 / 合格入库量 / 关闭量](../03-states/orders-and-procurement.md#采购履约进度) | 独立记录的采购进度 |
| [含税金额 / 税额 / 税率快照](../04-rules/quantities-and-pricing.md#金额与数量) | 人民币含税计价及税率依据 |
| [信用占用](../04-rules/quantities-and-pricing.md#信用占用) | 订单履约与应收款占用的客户信用额度 |

## 状态

| 对象 | 定义位置 |
| --- | --- |
| 交易 | [订单状态与订单行数量进度](../03-states/orders-and-procurement.md#订单状态) · [供应商状态](../03-states/orders-and-procurement.md#供应商状态) |
| 仓储与质量 | [收货与内部放行](../03-states/warehouse-and-quality.md#收货与内部放行) · [供应商报告](../03-states/warehouse-and-quality.md#供应商报告) · [出库进度](../03-states/warehouse-and-quality.md#出库进度) · [批次质量冻结](../03-states/warehouse-and-quality.md#质量冻结) |
| 交付 | [配送进度](../03-states/delivery-and-after-sales.md#配送进度) · [验收状态](../03-states/delivery-and-after-sales.md#验收状态) · [售后状态](../03-states/delivery-and-after-sales.md#售后状态) |
| 财务 | [对账 / 开票 / 结算](../03-states/reconciliation.md)各自推进 |

## 流程与动作

| 术语 | 含义 |
| --- | --- |
| [销售缺口采购 / 补库存采购](../02-modules/orders-and-inventory.md#req-023) | 前者为销售缺口向供应商下达备货，后者无来源销售订单 |
| [供应商直发](../02-modules/orders-and-inventory.md#供应商直发) | 核验后由供应商直送客户站点，按供应商批次记录实际履约 |
| [合集报价](../02-modules/master-data.md#合集报价) | 供应商就本次合集提交价格与数量，采购确认后形成有效采购价和可供上限 |
| [自动下达 / 手动下达](../02-modules/orders-and-inventory.md#审核与拆单) | 销售审核后自动生成待批采购单，或由采购员就保留的缺口手动提交审批 |
| [质检放行](../02-modules/orders-and-inventory.md#内部质检) | 检验合格或有依据的免检放行 |
| [让步扣重 / 查验拒收](../02-modules/orders-and-inventory.md#仓管收货) | 实称短少时扣重，按实收量流转；拒收由仓管发起、采购员授权，隔离退回 |
| [改派](../02-modules/master-data.md#供货条件) | 关闭未供部分，重新指派供应商 |
| [一键备货 / 分批备货](../02-modules/orders-and-inventory.md#供应商备货) | 供应商的两种备货应答方式 |
| [一键快发](../02-modules/orders-and-inventory.md#分拣装箱) | 批量确认装箱转待发运，不提前扣减库存 |
| [异人授权](../04-rules/access-control.md#角色与数据范围) | 收货拒收、低于合集价或超信用额度须他人复核 |
| [关联新单](../02-modules/orders-and-inventory.md#改单与取消) / [关联调整单](../02-modules/reconciliation-and-integrations.md#req-015) | 分别承接部分发运变更、锁账后变更 |
| [红冲](../02-modules/reconciliation-and-integrations.md#req-017) | 按回执反向处理已开票金额 |

## 编号与关键字

[REQ / AC](../README.md#req-ac) 是需求与验收场景的稳定编号。[温区](../02-modules/master-data.md#req-001)指储运温度档位；[客户分类、账期](../02-modules/master-data.md#req-005)分别指档案类别和结算周期。[预警类型](../02-modules/orders-and-inventory.md#req-009)涵盖库存与证照，[同步状态](../04-rules/documents-and-integrations.md#外部同步)记录外部任务进度。
