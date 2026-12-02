# 徐州供应链业务规格

<a id="req-ac"></a>

**REQ** 是业务要求，**AC** 是可观察的验收结果。如 `AC-001-01` 是 `REQ-001` 的首个场景。编号只作引用，审批与验证状态另行确认。实施范围以业务要求为准，技术方案与内部接口由实施方确定。

## 推荐阅读顺序

<a id="共享定义"></a>

| 要查什么 | 入口 |
| --- | --- |
| 业务范围、角色入口与术语 | [业务全景](00-overview/README.md) · [术语索引](00-overview/glossary.md) |
| 跨部门流程与异常去向 | [采购入库](01-workflows/procurement.md) · [订单履约](01-workflows/fulfillment.md) · [修改与取消](01-workflows/changes-and-cancellation.md) · [售后与召回](01-workflows/returns-and-recall.md) · [对账结算](01-workflows/reconciliation.md) |
| 模块需求与验收 | [REQ 与 AC 对照](#按模块阅读) · [全部场景](06-acceptance/scenarios.md) |
| 状态与数量进度 | [订单与采购](03-states/orders-and-procurement.md) · [配送与售后](03-states/delivery-and-after-sales.md) · [仓储与质量](03-states/warehouse-and-quality.md) · [对账、开票与结算](03-states/reconciliation.md) |
| 共享规则与数据 | [权限](04-rules/access-control.md) · [数量、价格与信用](04-rules/quantities-and-pricing.md) · [单据、时间与同步](04-rules/documents-and-integrations.md) · [实体关系](05-data/entities.md) · [数据字典](05-data/dictionary.md) |

## 按模块阅读

| 需求 | 业务定义 | 验收场景 |
| --- | --- | --- |
| REQ-001 | [商品档案与多供应商](02-modules/master-data.md#req-001) | [AC-001](06-acceptance/scenarios.md#ac-001) |
| REQ-002 | [计量单位与换算](02-modules/master-data.md#req-002) | [AC-002](06-acceptance/scenarios.md#ac-002) |
| REQ-003 | [仓库库区库位](02-modules/master-data.md#req-003) | [AC-003](06-acceptance/scenarios.md#ac-003) |
| REQ-004 | [商品合集](02-modules/master-data.md#req-004) | [AC-004](06-acceptance/scenarios.md#ac-004) |
| REQ-005 | [客户管理](02-modules/master-data.md#req-005) | [AC-005](06-acceptance/scenarios.md#ac-005) |
| REQ-006 | [供应商与招投标](02-modules/master-data.md#req-006) | [AC-006](06-acceptance/scenarios.md#ac-006) |
| REQ-007 | [订单全流程](02-modules/orders-and-inventory.md#req-007) | [AC-007](06-acceptance/scenarios.md#ac-007) |
| REQ-008 | [仓储与库存台账](02-modules/orders-and-inventory.md#req-008) | [AC-008](06-acceptance/scenarios.md#ac-008) |
| REQ-009 | [库存预警与拦截](02-modules/orders-and-inventory.md#req-009) | [AC-009](06-acceptance/scenarios.md#ac-009) |
| REQ-010 | [全链路溯源](02-modules/orders-and-inventory.md#req-010) | [AC-010](06-acceptance/scenarios.md#ac-010) |
| REQ-011 | [物流档案与分配](02-modules/logistics-and-after-sales.md#req-011) | [AC-011](06-acceptance/scenarios.md#ac-011) |
| REQ-012 | [定位与冷链监控](02-modules/logistics-and-after-sales.md#req-012) | [AC-012](06-acceptance/scenarios.md#ac-012) |
| REQ-013 | [双方电子签收](02-modules/logistics-and-after-sales.md#req-013) | [AC-013](06-acceptance/scenarios.md#ac-013) |
| REQ-014 | [售后反馈](02-modules/logistics-and-after-sales.md#req-014) | [AC-014](06-acceptance/scenarios.md#ac-014) |
| REQ-015 | [采购销售对账](02-modules/reconciliation-and-integrations.md#req-015) | [AC-015](06-acceptance/scenarios.md#ac-015) |
| REQ-016 | [收银双向同步](02-modules/reconciliation-and-integrations.md#req-016) | [AC-016](06-acceptance/scenarios.md#ac-016) |
| REQ-017 | [金蝶 EAS 同步](02-modules/reconciliation-and-integrations.md#req-017) | [AC-017](06-acceptance/scenarios.md#ac-017) |
| REQ-018 | [第三方承运协作](02-modules/reconciliation-and-integrations.md#req-018) | [AC-018](06-acceptance/scenarios.md#ac-018) |
| REQ-019 | [报表与看板](02-modules/reporting-and-operations.md#req-019) | [AC-019](06-acceptance/scenarios.md#ac-019) |
| REQ-020 | [公告](02-modules/reporting-and-operations.md#req-020) | [AC-020](06-acceptance/scenarios.md#ac-020) |
| REQ-021 | [消息](02-modules/reporting-and-operations.md#req-021) | [AC-021](06-acceptance/scenarios.md#ac-021) |
| REQ-022 | [审计日志](02-modules/reporting-and-operations.md#req-022) | [AC-022](06-acceptance/scenarios.md#ac-022) |
| REQ-023 | [采购管理](02-modules/orders-and-inventory.md#req-023) | [AC-023](06-acceptance/scenarios.md#ac-023) |

## 编号与引用规则

REQ 用三位序号，AC 追加两位场景号。新增顺延；已发布编号不得复用、重排，移章沿用。`#req-001` 和 `#ac-001` 分别定位需求和验收组。验收组回链需求；单个场景用完整 AC 编号。目录外同样引用稳定编号或固定锚点。
