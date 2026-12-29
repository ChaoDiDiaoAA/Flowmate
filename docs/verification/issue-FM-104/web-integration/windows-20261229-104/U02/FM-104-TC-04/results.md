# U02 · 回归与清理

协调员串行驱动正式 Web 以及桌面验证。Windows、Node.js 24.23.0、Bun 1.4.5，本地隔离服务和 Chrome 设备模拟。静态服务隔离检查报告 ready、clean。Figma 插件记录与正式应用实测分列，实体手机生产上线前补测。未执行远程 CI。

| 阶段 | 命令或实际对象 | 结果 |
|---|---|---|
| 首轮 | bun --no-env-file run test | 1,704 项单元通过。集成 3,257 项通过，84 项跳过，身份隔离用例因同名标题失败，未继续 E2E。 |
| 修复 | tests/contracts/authenticated-membership.integration.test.ts 及目录、权限、路由 | 保留导航一级标题，正文重复标题不在无障碍树中重复宣读。8 份文件 23 项、550 个断言通过。 |
| 独立 E2E | bun --no-env-file run scripts/test.ts e2e | 185 项通过，7 项跳过。 |
| 加载调整 | bun --no-env-file test --isolate --timeout 120000 ./tests/web/route-coverage.integration.test.ts ./tests/web/workspace-views.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/web/business-resources.integration.test.ts ./tests/web/research-desk.integration.test.ts ./tests/web/mobile-intake.integration.test.ts ./tests/web/mobile-approval.integration.test.ts ./tests/web/business-ledger.integration.test.ts | 10 项通过，385 个断言。 |
| 全套复跑 | bun --no-env-file run test | 退出码 0。单元 1,704 通过、3 跳过。集成 3,258 通过、84 跳过。E2E 185 通过、7 跳过。总计 5,147 通过、94 跳过、0 失败。 |
| OCR 后增量检查 | 类型检查、Web 构建及路由、授权、Chrome 弹窗 | 导航标签和审批条件整理后，补齐 Surface 类型导入，类型检查与构建通过。4 个文件 9 项、286 个断言通过。原件关联和弱网回执复测分别通过 6、20 个断言。 |

E2E 跳过的七项为两项本机桥或安装连接、两项 Windows Personal Agent 操作、隔离数据库批次交接、Windows 恢复和已安装程序。W15 的数据库专项需单独具备条件并执行。跳过未折算通过。Chrome、临时回环服务和本轮启动的 Electron 已退出，保留去敏测试证据。未使用生产业务数据。
