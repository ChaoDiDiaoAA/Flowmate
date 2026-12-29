# FM-110 · U01 · FM-110-TC-01

运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/surface-performance.integration.test.ts ./tests/finance/ledger-amounts.integration.test.ts`。5 项通过，2290 个断言。覆盖整组金额、授权失效、旧页迟到和原版本。列表实验同时核对空末页、重复编号、漏行和版本变化。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts` 验证隔离，6 项通过。使用测试作用域 FM_PERF_SAMPLES=20，依次执行以下命令，每次设置独立输出目录。

- `node node_modules/@playwright/test/cli.js test tests/visual/performance-scenarios/desktop-performance.e2e.test.ts --workers=1 --reporter=list --output=<桌面目录>`
- `node node_modules/@playwright/test/cli.js test tests/visual/performance-scenarios/list-performance.e2e.test.ts --workers=1 --reporter=list --output=<浏览器目录>`
- `node node_modules/@playwright/test/cli.js test tests/visual/performance-scenarios/strategy-comparison.e2e.test.ts --workers=1 --reporter=list --output=<原型目录>`

正式页面加载业务组件。台账使用正式处理器和合成授权行。本人记录、交付、批量事项及审批列表使用隔离只读响应。移动端只用 Chrome 设备模拟。
