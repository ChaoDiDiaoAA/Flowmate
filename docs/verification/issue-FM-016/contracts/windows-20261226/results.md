# FM-016 · 人工编辑和决定

[Issue #51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) · [计划](../../../../plans/v2.2/FM-016-PLAN.md) · 7ea7e3b · 2026-12-26

## U01、U02 · TC-01 至 03、06、07、09 至 11、20 至 23、38、39、41

- 原事务基线 3 项通过。使用真实 SQLite 和 InvoiceEditService，先核对当前逐票权限，再调用原操作查询及候选仓储。同键重放一份保存回执，候选仍为 2 个。无改动返回 200，实际新增返回 201。旧窗口修改或接受时返回 412，保留草稿。dirty 为真、未补税号或拒绝原因空白时均未接受。
- 虚构样票未税 200、税额 18、合计 200。提交接受被拒。改为 218 并保存后，第三版可明确接受。后续票号、销售方或金额变更需要重新复核，未发送企业申请。
- 原桌面表单与主进程已核对窗口、对象、填写回执、dirty 和修订。沿用现有机制。真实 Electron 用受控模型和文件对话框验证 8 条路径，含 Fill 输入未知、保存丢响应、接受及拒绝丢响应、重选、手工复核、保存后刷新失败及导出。

## U03、U04 · TC-04、05、12 至 19、24 至 37、40

每个视口使用独立测试库和两个 Chrome 页面。通过 createWebApi 验证测试会话与防伪头。明确授予相应测试人复核权。首窗口补录 TESTSELLER001 和人工说明，另一个页面保留原草稿。B 端模拟提交后丢失响应，HTTP 返回 503，再从测试接缝查原回执，未重发保存。其他端正常接收。旧窗口保存过期版本无写入。B 端、390 手机确认接受，C 端、360 手机填写原因并明确拒绝。每个库均只有 2 个版本、1 个决定。没有调用整项处置。

| 窗口 | 旧版 | 新版 |
|---|---|---|
| b-1440 | [旧版](b-1440-before.png) | [新增后](b-1440-after.png) |
| c-1280 | [旧版](c-1280-before.png) | [新增后](c-1280-after.png) |
| mobile-390 | [旧版](mobile-390-before.png) | [新增后](mobile-390-after.png) |
| small-360 | [旧版](small-360-before.png) | [新增后](small-360-after.png) |

历史读取保留原版本，撤权后查无目标。另跑原控制协议自托管拒绝分支及 Work 候选权限回归。网页隔离挂载使用真实候选仓储，身份、附加领域校验和失联查询传输均为测试接缝。生产挂载与 Figma 原稿对照另验。未使用真实票据。

## TC-08 · 行编辑

Chrome 注入 200 行合成明细。仅编辑第 101 行，观察到 DOM 变化的明细行只有该行。从输入到两个动画帧的毫秒数，前三次 7.5、9.1、8.3，预热 8.4，随后 8.3、8.3、9.9、10.1、9.2、8.3、8.3、8.4、8.3、8.3、8.4、8.3、8.4、8.2、8.3、8.5、8.2、8.5、8.2、8.4。热样本 p95 为 9.9。四种宽度无横向溢出。

## 复验

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-edit-owner.integration.test.ts ./tests/finance/review-decisions.integration.test.ts ./tests/core/application/cloud-desktop-review.integration.test.ts ./tests/desktop/invoice-form.unit.test.ts ./tests/desktop/invoice-form-bridge.unit.test.ts ./tests/core/application/personal-admission.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/personal-agent-commands.unit.test.ts
bun --no-env-file run typecheck
bun --no-env-file run build:desktop
node node_modules/@playwright/test/cli.js test tests/desktop/invoice-form.e2e.test.ts --grep 'manual-review|accept-export|reject-reselect|unknown-accept|unknown-reject|unknown-fill-input|unknown-ui-save-close|save-refresh-failure' --workers=1 --reporter=line --output=test-results/fm016-form
```

Windows 六文件 104 项通过、719 条断言，另有 6 个 Linux Socket 用例跳过。协议专项另有 10 项通过。类型和构建通过。临时进程、测试脚本与数据根已清理。未执行远程 CI。
