# FM-042 收窄子助手的只读范围并显示停止与接收凭据

[#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) · [计划](../../../../plans/v2.2/FM-042-PLAN.md) · 2942dd8 上的候选 · Windows · Bun 1.4.5

## U01 父子权限

2942dd8 上的 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/parallel-subagents.integration.test.ts` 3 项、26 断言通过。新增用例先因缺少受限查询入口失败。Durable 从原请求和当前授权取工具、文件、票据及资源路径交集。子执行共享父预算时额外拒绝 Agent 和本地写工具。范围样例仅保留获准的第 2 张票，候选保存、命令和嵌套委派均不可用。没有更改父任务的工具清单。

## U02 停止与收尾

- `bun --no-env-file test --isolate --timeout 30000 ./tests/resources/delegation-budget.integration.test.ts ./tests/core/application/parallel-subagents.integration.test.ts ./tests/core/tools/durable-subagents.integration.test.ts ./tests/core/application/personal-subagents.integration.test.ts ./tests/core/application/subagents.integration.test.ts` 首轮 59 项、636 断言通过，后增浏览器专项另列。既有 SDK、Durable 和 SQLite 场景核对四个未决子执行仍占四个名额、子工具未响应停止、终态失败、重启和父回包。父取消本身不能证明子任务已停止。
- Windows 运行 `bun --no-env-file run typecheck` 和桌面构建。subagents.e2e.test.ts 四项通过，含取消、中断、子任务终态、父结果与冷启动不重放。报告生成和父请求已观察独立展示。

## U03 执行树

- 协调员按 FM-042.01、02 接入专用 HTTP 适配。父运行授权和取消由宿主端口提供。受控 Chrome 连接 SQLite 停止回执服务，模拟四个子执行。一个未停止时占位 1，重复停止只调用一次。只在已保存停止时间及清理成功时解除。撤权刷新后不再显示旧行。初次浏览器试验缺少样式输出，补齐组件样式后独立执行三轮，每轮 3 项、22 断言通过。
- 每轮首个样本预热，之后共 60 次切换四张报告卡片。点击至下一帧中位 4.2 ms，p95 29.7 ms，最大 178.7 ms。未删异常值，缺等价主线界面，不作性能提升结论。下列为微秒样本。

- 第 1 组 `[24100,4800,4200,4200,6800,166200,26600,800,3800,4000,4100,4100,4100,4200,4300,4100,4200,4100,4200,4100,4100]`
- 第 2 组 `[23800,4400,1600,4300,10100,178700,29700,2600,4100,4000,4200,4200,4200,4100,4100,4200,4200,4100,4100,4200,4200]`
- 第 3 组 `[5000,3100,121100,3800,25000,4100,4200,4000,4300,4100,4100,4200,4200,4100,4200,4200,4200,4100,4200,4200,4100]`

B 端组件使用合成执行快照，与真实 SDK 和桌面回归分列。未执行生产操作或 Figma 动态核验。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
