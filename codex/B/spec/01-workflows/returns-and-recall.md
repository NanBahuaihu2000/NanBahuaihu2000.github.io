# 售后、退货与召回

受理、可处理量及财务结果见[售后反馈](../02-modules/logistics-and-after-sales.md#req-014)。退货复检上架见[仓库作业](../02-modules/orders-and-inventory.md#入库上架)。

```mermaid
flowchart TD
  A[客户售后或交付异常] --> B[采购调查与工单处理]
  B --> C{处置}
  C -->|沟通结案| D[保存客户确认与结果]
  C -->|退款或赔付| E[财务审核与凭证]
  C -->|退货换货| F[原批次退货待检]
  F --> G{封装完好、来源和完整储运记录可核实且复检合格}
  G -->|是| H[重新上架]
  G -->|否| I[隔离退供或处置]
  C -->|换货或补送| J[关联补发单]
  J --> K[正常出库签收]
  E --> L[独立扣款与返利，锁账后走调整单]
  F --> L
  K --> L
  C -->|直发退货| R[供应商按原批次接收处置]
  R --> L
```

食品安全事件可随时上报，按商品及实际批次发起召回单。

```mermaid
flowchart TD
  A[食品安全负责人发起召回单] --> B[冻结在库及直发批次，暂停在途交付]
  B --> C[定位在途与已交付去向，通知客户并取得回执]
  C --> D[逐签收行登记回收、处置方式及凭证]
  D --> E[混箱整箱核实或安全分离]
  E --> F{实物核清或未追回已登记}
  F -->|否| D
  F -->|是| G[食品安全负责人复核结案]
  G --> H[退款或冲抵由售后工单办理]
```

召回单字段、通知回执及监管凭证见[全链路溯源](../02-modules/orders-and-inventory.md#recall-order)。状态见[召回单](../03-states/warehouse-and-quality.md#召回单)与[质量冻结](../03-states/warehouse-and-quality.md#质量冻结)。退货、退款与补发均不得重复冲减或重复累计原单签收量，验收见[售后](../06-acceptance/scenarios.md#ac-014)及[溯源](../06-acceptance/scenarios.md#ac-010)。
