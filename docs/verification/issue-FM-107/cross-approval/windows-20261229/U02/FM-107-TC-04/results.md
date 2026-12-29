# FM-107 · U02 · FM-107-TC-04

运行 bun --no-env-file test --isolate --timeout 30000 ./tests/oa/projection.integration.test.ts ./tests/oa/applicant-view.integration.test.ts，2 项通过，171 个断言。node node_modules/@playwright/test/cli.js test tests/journeys/approval-continuity.e2e.test.ts --workers=1 --reporter=list 加独立输出目录，四端验证通过，子进程 114 个断言。类型检查通过。OCR 默认过滤两份测试，另取对应规则核对会话与错误分支，并完成增量复核。回环服务、浏览器与 Electron 已关闭。每次创建独立数据库和三个临时角色，退出逐项核对已移除。
