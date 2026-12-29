# FM-103 · U02 · TC-04

执行 bun --no-env-file test --isolate --timeout 90000 ./tests/web/mobile-approval.integration.test.ts ./tests/oa/applicant-view.integration.test.ts ./tests/web/personal-claims.integration.test.ts，3 项通过，157 个断言。bun --no-env-file run typecheck 和 bun --no-env-file run --cwd apps/web build 通过。正式构建在临时本地服务另跑四组交互，1 项通过，20 个断言。Chrome、服务已关闭。OCR 核对移动样式与组件、共享申请编辑器及个人申请入口，另核对测试和 #246 交接处。修正断线时仍显示草稿的问题，保留原操作号重查。未执行远程 CI。
