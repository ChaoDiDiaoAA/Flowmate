# TC-04 · 回归

类型检查、桌面构建通过。bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-shell.integration.test.ts ./tests/desktop/desktop-navigation.integration.test.ts 通过 5 项、58 次断言。doctor desktop 使用 56613 端口，自检后清理。Playwright 11 项通过，覆盖服务、工作台、拖动、窄屏、主题、恢复和聊天重启。命令如下。

```powershell
node --import tsx scripts/verification/doctor.ts desktop;if($LASTEXITCODE){exit 1};node node_modules/@playwright/test/cli.js test tests/desktop/service-mode.e2e.test.ts:270 tests/desktop/service-mode.e2e.test.ts:97 tests/desktop/ui-workbench.e2e.test.ts tests/desktop/panel-layout.e2e.test.ts tests/desktop/desktop.e2e.test.ts:1518 --workers=1 --reporter=line --output=test-results/fm091-recheck
```

OCR delegate 工作区 84 项，排除 81 项，3/3 产品文件已审。另核对测试。拆开服务查询和切换后已增量复审。未修改后台、Preload 和业务数据根。
