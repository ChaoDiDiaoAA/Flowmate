# TC-04 · 验证和清理

以下检查串行执行。类型、构建、doctor 成功。端口 50701 自检后清理。集成 3 项通过、185 次断言。历史、上下文、整理和活动共 28 项通过。焦点调整后复测 15 项，14 项通过，深色窄屏截图超时，原例单独复跑成功。所有隔离窗口已关闭，早期失败留下的两个临时根已按明确路径清理。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-sessions.integration.test.ts ./tests/workspace/session-navigation.integration.test.ts
node node_modules/@playwright/test/cli.js test tests/desktop/history.e2e.test.ts tests/desktop/context.e2e.test.ts tests/desktop/compaction.e2e.test.ts tests/desktop/desktop.e2e.test.ts --grep 'history.e2e|context.e2e|compaction.e2e|P6 Activity' --workers=1 --reporter=line --output=test-results/fm092-verified
node node_modules/@playwright/test/cli.js test tests/desktop/history.e2e.test.ts tests/desktop/context.e2e.test.ts:245 tests/desktop/ui-workbench.e2e.test.ts:24 tests/desktop/ui-workbench.e2e.test.ts:197 --workers=1 --reporter=line --output=test-results/fm092-focus
node node_modules/@playwright/test/cli.js test tests/desktop/ui-workbench.e2e.test.ts:197 --workers=1 --reporter=line --output=test-results/fm092-narrow
```

OCR delegate 共 85 项，排除 81 项，产品文件 4/4 已审。另查新增集成测试。确认前等待原消息、关闭已完成确认和滚动定位已增量复审。
