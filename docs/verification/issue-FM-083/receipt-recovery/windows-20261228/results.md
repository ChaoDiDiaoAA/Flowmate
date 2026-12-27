# FM-083 · #225 · 三类操作查回

基线 5aa4f3c，Windows、Chrome 159.0.8154.113、Bun 1.4.5。请求层局部交付。通用操作的 observeOperation 已由单票核查调用。新 pendingReceipt 在隔离浏览器中单独加载，现有业务页各自的提交逻辑未改。后续页面按各自 Issue 接线，#227 承接 G18。

1. [三类身份与回执](../U01/FM-083-TC-01/results.md)。同一未决范围只允许 begin 成功一次。调用方先取得原键保留成功的结果才可写入。卸载时通过 restrictedRequest.clear 取消读取，保留查询凭证。只有可信宿主收到 OA 操作号时才用 bindApproval 绑定。recover 只发 GET。
2. [断线、旧快照、冲突](../U02/FM-083-TC-02/results.md)。流通知只触发重读。服务端在原查询响应头提供 X-Flowmate-Sequence，客户端按完整授权快照恢复。前后端须配套部署。未提供历史逐帧重放接口。
3. [基线](../U01/FM-083-TC-03/results.md)及[候选](../U02/FM-083-TC-03/results.md)。[恢复及清理](../U02/FM-083-TC-04/results.md)。

```powershell
bun --no-env-file run typecheck
bun --no-env-file run --cwd apps/web build
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/receipt-recovery.integration.test.ts ./tests/oa/applicant-view.integration.test.ts ./tests/contracts/command-receipts.integration.test.ts ./tests/contracts/object-permissions.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts ./tests/contracts/same-origin-api.integration.test.ts
```

三步退出码 0。23 项通过、252 个断言，无跳过。OCR delegate 以工作区为基线，81 项中审查 3 项，排除 77 份已有文档及 1 个测试。另查新增测试、通用操作读取器和补料、OA 路由。未发现阻断项。全套工程检查归 W11 出口。未执行远程 CI、企业送审、支付或入账。
