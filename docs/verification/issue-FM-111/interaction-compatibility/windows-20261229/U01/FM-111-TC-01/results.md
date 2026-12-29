# FM-111 · U01 · FM-111-TC-01

执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/interaction-compatibility.integration.test.ts ./tests/web/work-handoff.integration.test.ts`。2 项、142 个断言通过。三端 Web 共 42 条路由，逐项检查目标角色、错误角色和无角色。另跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts`，6 项、34 个断言通过。

首轮 `node node_modules/@playwright/test/cli.js test tests/visual/interaction-compatibility.e2e.test.ts tests/journeys/device-continuity.e2e.test.ts --workers=1 --reporter=list --output=<独立目录>` 实际通过 3 项。Electron 与 B 端先把焦点设到核验原单，按 Enter，Tab 后焦点仍在对话框内。分别使用 Esc、取消、Esc 返回，焦点回原按钮，滚动位置和业务写入计数不变。回列表检查 FM-240 选中。
