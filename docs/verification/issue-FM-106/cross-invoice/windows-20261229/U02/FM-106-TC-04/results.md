# FM-106 · U02 · FM-106-TC-04

运行 bun --no-env-file test --isolate --timeout 30000 ./tests/finance/supplement-receipts.integration.test.ts，2 项、32 个断言通过。执行 node node_modules/@playwright/test/cli.js test tests/journeys/batch-handoff.e2e.test.ts --workers=1 --reporter=list 及 node node_modules/@playwright/test/cli.js test tests/journeys/invoice-handoff.e2e.test.ts --workers=1 --reporter=list，每次带独立 --output。每个场景使用不同临时测试库，计时各三轮。调整启动异常清理后两场景各自复测通过，类型检查通过。OCR 检查客户端夹具，另对默认路径过滤的四份测试取规则并逐项核对。每轮已关闭进程并确认本轮数据库和三个临时角色全部清理。
