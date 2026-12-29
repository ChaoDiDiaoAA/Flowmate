# FM-109 · U01 · FM-109-TC-01

运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/visual-parity.integration.test.ts ./tests/web/web-navigation.integration.test.ts`，4 项、56 个断言通过。另跑 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts`，6 项、34 个断言通过。隔离的身份和随机端口按端串行切换。桌面使用临时数据根，OA 使用只读测试服务。移动端开启触控与设备模拟。所有业务写请求均应为零。
