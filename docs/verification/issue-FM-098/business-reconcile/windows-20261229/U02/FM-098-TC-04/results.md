# FM-098 · 回归和清理

运行 tests/web/business-reconcile.integration.test.ts 与 tests/oa/finance-view.integration.test.ts，独立导出的候选版本 4 项通过、63 个断言。另运行 identity、reconcile 和 projection 的隔离数据库测试，复验成员范围、模板、状态序号、原事项与会话投影。数据库仅替换临时端口。已关闭本次创建的浏览器、服务和测试容器。
