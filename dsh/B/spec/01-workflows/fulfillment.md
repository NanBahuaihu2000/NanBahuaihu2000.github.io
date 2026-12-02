# 下单到有效签收

各下单入口均使用客户适用的合集与配送快照，来源见[基础档案](../02-modules/master-data.md)。

```mermaid
flowchart TD
  A[客户自助、采购代下或导入] --> B[订单提交]
  B --> C{自动审核条件满足}
  C -->|否| D[人工审核，必要时财务授权]
  D -->|驳回| B
  D -->|放行| E[锁定合格库存并占用信用额度]
  C -->|是| E
  E -->|仓内履约缺口| F[采购审批到合格入库]
  E -->|直发缺口| R[采购审批及食品安全核验]
  R --> S[供应商直发并记录在途]
  S --> L
  F --> G[来源订单分配与仓库任务]
  E -->|已落实库存部分| G
  G --> H[分拣装箱与箱码核对]
  H --> I[调度与装车核对]
  I --> J[司机确认实际发运]
  J --> K[在途位置与温控监控]
  K --> L[司机交付与客户验收签名]
  L --> M{有效验收}
  M -->|实收| N[订单回写与销售对账]
  M -->|拒收或缺件| O[售后与剩余履约处理]
```

| 节点 | 业务规则 |
| --- | --- |
| 导入、审核、库存缺口、跨仓任务 | [订单全流程](../02-modules/orders-and-inventory.md#req-007) |
| 放行、库位、FIFO、分批入库、快发及部分发运 | [仓库作业](../02-modules/orders-and-inventory.md#req-008) |
| 运力资格、合送、路线失败与计费 | [物流与运费](../02-modules/logistics-and-after-sales.md#req-011) |
| 温控、定位、设备补传与配送异常 | [在途监控](../02-modules/logistics-and-after-sales.md#req-012) |
| 分批分站、学校联检、离线纸签与签收更正 | [电子签收](../02-modules/logistics-and-after-sales.md#req-013) |

订单头按[各行数量进度](../03-states/orders-and-procurement.md#订单状态)归并。部分缺货不阻断已落实部分，出库、签收、对账各记状态。

验收见[订单](../06-acceptance/scenarios.md#ac-007)、[物流](../06-acceptance/scenarios.md#ac-011)、[签收](../06-acceptance/scenarios.md#ac-013)。
