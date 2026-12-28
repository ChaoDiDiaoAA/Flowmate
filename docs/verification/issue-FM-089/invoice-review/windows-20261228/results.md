# FM-089 · #231 · 原件复核与补件

基线 6c8b3bd。Windows，Bun 1.4.5，Chrome 159，PostgreSQL 17。使用真实浏览器、产品同源分派和票面复核处理器。组件夹具提供合成原件、角色和可控回执。补件与费用来源分别使用独立 PostgreSQL 测试库。没有发起真实送审、支付或入账。

| 用例 | 证据 |
|---|---|
| TC-01 | [字段与决定](U01/FM-089-TC-01/results.md) · [宽屏](review.png) · [接受](accepted.png) · [退回](returned.png) |
| TC-02 | [反例](U02/FM-089-TC-02/results.md) · [差额](mismatch.png) · [版本冲突](conflict.png) · [撤权](revoked.png) |
| TC-03 | [基线](U01/FM-089-TC-03/results.md) · [候选](U02/FM-089-TC-03/results.md) |
| TC-04 | [查回与清理](U02/FM-089-TC-04/results.md) |

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/invoice-review.integration.test.ts ./tests/finance/supplement-receipts.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts ./tests/finance/evidence-locator.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/oa/source.integration.test.ts
bun --no-env-file run --cwd apps/web build
```

两个测试命令分别在新建的隔离库执行。第一组 13 项、124 断言，第二组 3 项、63 断言，无跳过。类型检查、构建通过。OCR delegate 工作区 83 项，审查 3 项组件差异，排除 79 份在先文档和默认过滤的 1 项测试，覆盖 3.61%。另读测试、调用方和处理器。主索引刷新超时，使用本仓库的 CodeGraph 增量索引及源码核对。

对照 Figma DT-04 31:172、B-04 24:96、C-05 25:149、M-06 24:141。证据限共享组件，画面使用合成票据和触控视口。复核导出移交 #232，分端挂载、正式身份、实体设备和整页视觉验收仍待验证。远程 CI 未执行。
