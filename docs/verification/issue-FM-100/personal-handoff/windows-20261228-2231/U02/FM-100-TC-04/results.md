# 回归

执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/web/personal-handoff.integration.test.ts ./tests/web/work-handoff.integration.test.ts`，2 项通过、75 个断言，退出码 0。真实 React 组件由 Bun 打包，Chrome 从独立回环端口加载，使用隔离身份和合成请求。窗口和监听在 finally 中关闭。

联合页面接线由 #246 复验。路由测试整组曾触及 30 秒限时，已拆分为每端独立用例，保留原超时与路由总数。手机助手创建与草稿恢复在共享路由检查中复验。实体设备和弱网留在对应门禁。
