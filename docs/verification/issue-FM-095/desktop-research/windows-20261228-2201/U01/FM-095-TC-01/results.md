# 计划版本与研究列表

Windows 本机，Bun 1.4.5。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-research.integration.test.ts ./tests/research/research-reports.integration.test.ts`，退出 0，7 项通过，50 个断言。研究 #52 的第二版计划有两份来源已完成。编号检索不会选中标题含 #52 的另一个研究。不同会话、不同运行和计划修订不符均不能继续。

桌面入口对应 [DT-07](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-205)。按静态页面复用标题、筛选、编号和进度的顺序。空数据不预置演示任务。
