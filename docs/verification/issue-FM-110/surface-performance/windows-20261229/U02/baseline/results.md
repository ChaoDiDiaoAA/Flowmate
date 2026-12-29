# FM-110 · U02 · baseline

先运行正式场景，再在同一台 Chrome 上比较三种列表。正式 UI 发票汇总使用 limit=20。另用真实 GET /api/v1/ledger?currency=CNY&limit=40 贯穿全部游标，验证跨用户拒绝和撤权。实验原型使用隔离工作区 GET /oa/claims 的每页 40 条响应，不把审批模拟接口当作真实平台。
