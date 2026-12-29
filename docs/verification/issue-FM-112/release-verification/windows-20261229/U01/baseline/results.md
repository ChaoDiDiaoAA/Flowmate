# FM-112 · U01 · baseline

基线 6819a87。Windows 10.0.26300，Bun 1.4.5。原有 6 个场景包括历史任务、无效回执和 4 端演示。先运行 `node node_modules/@playwright/test/cli.js test tests/journeys/release-coverage.e2e.test.ts --workers=1 --reporter=list --repeat-each=3`，输出根单独分配。18 项通过，耗时约 2.2 分钟。原入口仅核对 76 项，无法证明新增 36 项的规划、正式路由和角色回执。
