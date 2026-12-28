# TC-04 · 本机工程检查

类型、构建、doctor desktop 通过，端口 51972 已清理。定向 5 项 71 次断言。首次桌面回归旧错误提示断言失败，保留原提示并补充恢复说明后 20 项通过。四项依赖真实 WebBridge 或 KimiCU 的测试跳过。另测恢复两项通过。PostgreSQL 独立库分别执行资源传输 2 项、原结果投递 2 项和派发 1 项，通过后测试库及角色余量为零。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-agent.integration.test.ts ./tests/finance/attempt-recovery.integration.test.ts
node node_modules/@playwright/test/cli.js test tests/desktop/personal-agent.e2e.test.ts tests/desktop/cloud-desktop.e2e.test.ts tests/desktop/workspace.e2e.test.ts --workers=1 --reporter=line --output=test-results/fm093-final
node node_modules/@playwright/test/cli.js test tests/desktop/pa-recovery.e2e.test.ts tests/journeys/windows-pa-recovery.e2e.test.ts --workers=1 --reporter=line --output=test-results/fm093-windows
```

OCR delegate 89 项中排除 81 项，审查 8/8 项产品文件，另查测试、主进程分块边界及重试契约。无新增依赖。
