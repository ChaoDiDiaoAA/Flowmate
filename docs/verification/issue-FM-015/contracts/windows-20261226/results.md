# FM-015 · 单票提问与候选保存

[Issue #50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) · [计划](../../../../plans/v2.2/FM-015-PLAN.md) · 695cfda · 2026-12-26

## U01 · TC-01、02、05、06、08、17 至 26

直接调用原 calculateInvoiceAmounts，100 加 13 得 113.00，200 加 26 得 226.00，0.10 加 0.20 得 0.30。沿用原十进制实现。按销售方原页和原块核对已填税号，测试同块购销方、只有买方、前缀相同但长度不同的编号和原销售方标签。没有买方号码回填。销售方缺失时桌面显示原件未载明。标签识别限当前支持的中英文销售方和税号标记。没有充分依据时不自动保存确定值。

## U02 · TC-03、11 至 16、27

POST 校验 job、当前文档版本、财务保存权限和原始请求号，复用 FM-009 的受理逻辑。返回 inputId、sessionId 和 runId。GET 只投影已持久化版本。同键同意图重放只返回原受理结果。经办人申请保存被拒绝，异票返回 404。

基线 owner 8 项通过。最终四文件 55 项通过，378 条断言。原 SQLite 事务回归覆盖取消、超时、撤权、提交失败、原调用及候选只写一次。桌面用真实 Electron、测试材料和受控提供方完成导入、startTask、工具保存、候选查询与历史回读。类型检查和桌面构建通过。

## U03 · TC-04、07、09、10、28

真实 Chrome 和本机处理器，输入、调用和模型结果通过隔离测试端口提供。B 端对两票分别问答，再走中止、失联和确认保存。5 个独立输入只有 1 个保存成功，回显待复核。C 和手机没有保存按钮。父级 100 次结果块变更期间，另一张票的 DOM 变动为 0。四个视口横向溢出 0。

| 窗口 | 前 | 后 |
|---|---|---|
| b-1440 | [提问前](b-1440-before.png) | [回执](b-1440-after.png) |
| c-1280 | [提问前](c-1280-before.png) | [回执](c-1280-after.png) |
| mobile-390 | [提问前](mobile-390-before.png) | [回执](mobile-390-after.png) |
| mobile-360 | [提问前](mobile-360-before.png) | [回执](mobile-360-after.png) |

受控端口从请求复算至返回候选凭证的毫秒数，前三次 2.9、1.7、1.7，预热 1.9。20 次热样本 1.8、1.8、1.9、2、1.9、1.6、1.9、1.9、1.8、1.8、1.8、1.8、2.1、1.9、1.8、1.7、1.7、1.7、2.3、1.9。p95 为 2.1。24 个请求每个重放一次再改参一次，保存计数 24，改参全部 409。该计时不包含真实模型和生产存储。

## 复验

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/employee-invoice/owner.integration.test.ts ./tests/finance/invoice-candidates.integration.test.ts ./tests/employee-invoice/validation.unit.test.ts ./tests/core/storage/tool-calls.integration.test.ts
bun --no-env-file run typecheck
bun --no-env-file run build:desktop
node node_modules/@playwright/test/cli.js test tests/desktop/desktop.e2e.test.ts --grep 'desktop completes import, Start Task' --workers=1 --reporter=line --output=test-results/fm014-window
```

临时根、浏览器和测试服务已清理。Figma 额度限制，原稿对照待验。Web 受理端口需要集成方在同一个真实业务事务里入队并登记回执。没有发起真实企业业务、模型计费或导出。未执行远程 CI。
