# FM-108 · U02 · FM-108-TC-01

设置 `FM_TEST_PA_DOCKER=1` 后串行执行 `node node_modules/@playwright/test/cli.js test tests/journeys/agent-recovery.e2e.test.ts --workers=1 --reporter=list`。在 D:\docker\flowmate-pa 下生成专属临时目录。挂载只读合成工作区，使用本版构建的 locked-control 和本地 core 2.2.8 镜像，禁用外部网络。首次启动和强制结束后重启均返回 execution_locked。错误工作区返回 workspace_mismatch。

另在 127.0.0.1:54321 的隔离库运行 `node node_modules/@playwright/test/cli.js test tests/journeys/windows-pa-recovery.e2e.test.ts --workers=1 --reporter=list`。本轮 Playwright 工作进程 169872。桌面恢复先 [OFF](normal-off.png)，单独开启仍不派发，[选择 W41](normal-selected.png) 后正常组只投递一次。检查点仍为尝试 3、阶段 17、提交 81、任务 126。临时监听使用系统分配的端口，测试没有输出端口号。
