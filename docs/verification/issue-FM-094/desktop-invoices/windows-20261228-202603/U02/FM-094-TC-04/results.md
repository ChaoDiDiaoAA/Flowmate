# U02 · FM-094-TC-04 · 真实窗口与回归

- `bun --no-env-file run build:desktop` 与 `bun --no-env-file run typecheck` 通过。独立用户目录，未载入正式票据或审批凭据。
- `node --import tsx scripts/verification/doctor.ts desktop` 检查运行 flowmate-verify-uYivMy。桌面进程 115872 就绪，回放端口 60490，清理状态 clean。静态站不提供正式服务。
- `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-invoices.integration.test.ts ./tests/oa/finance-view.integration.test.ts ./tests/desktop/entry-coverage.integration.test.ts` 通过 5 项、59 条断言。覆盖取消、重复确认、断连、原对象校验及权限过期。
- `node node_modules/@playwright/test/cli.js test tests/journeys/authorized-startup.e2e.test.ts --workers=1` 通过。运行 flowmate-verify-cRpawI，正式服务端口 58211，参照站端口 58212，桌面进程 133224。打开已获授权的财务台账，平台筛选横排。撤权后入口受限，旧范围返回 403。隔离服务、窗口和临时目录随用例清理。
- 本地另留存 `test-results/goal-ui/desktop-final/` 中的导入、原件和历史截图，以及 `test-results/goal-ui/formal-start/` 中的授权与撤权截图。截图包含相邻任务的候选外壳。桌面全链路集成交 FM-096 核对。

实机恢复验证使用原窗口、受控服务和隔离的审批桥。未调用真实审批人，未执行远程 CI。
