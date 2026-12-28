# FM-102 · 回归和清理

运行 bun --no-env-file run typecheck 及 bun --no-env-file run --cwd apps/web build。隔离副本只导入本项源码和测试，mobile-intake、work-handoff 共 3 项、62 个断言通过。另用临时 PostgreSQL 17 执行 source 集成，3 项、63 个断言通过。浏览器、回环服务和临时容器已关闭。首次夹具未使用单栏布局，另遇关闭预览后未卸载、重复标题及首页参数遗漏。修复后重跑，双主题共 60 组未见横向溢出、占位页或脚本错误。
