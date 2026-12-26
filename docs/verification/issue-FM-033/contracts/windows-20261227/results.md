# FM-033 按目录绑定记忆引擎并在读取正文前复验授权

[#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) · [计划](../../../../plans/v2.2/FM-033-PLAN.md) · 6adf95a 上的候选 · Windows · Bun 1.4.5

## U01 · 模型边界

原服务基线 10 项、26 个断言通过。两份独立 SQLite 测试库、不同回环端口和不同合成内容。沿用真实 Pi、Host 应用、原模型请求与本地受控 OpenViking 协议服务。复用隔离迁移副本的表定义。首轮遇到 SQLite 排他访问。关闭应用后设置测试目录归属并重开，保留原数据库所有权规则。

- 两个实例都先用 OpenViking 绑定目标会话，再换 Native 默认并创建新会话。新会话命中本目录的 Native 偏好，旧会话只检索原实例授权的目标 URI。同名异主没有远程搜索，两个模型请求都没有异主内容。
- 仅在返回结果时复核的初版，检索后撤权仍发生一次正文读取，计数从 2 增到 3。改为请求前过滤来源，正文读取前再查身份范围、授权和修订，提交模型前沿用结果复核。两个实例在检索后暂停均没有新增正文读取，实际模型输入中的已撤权内容为零。模拟外部端口关闭，未切换到 Native。每个实例仅显式保存一次。
- 整次提问墙钟样本，毫秒。Native total ms north 91，Original remote total ms north 101，Native total ms south 88，Original remote total ms south 110。这些是受控环境的单次端到端样本。选择前置过滤和复查的依据是错误读取次数，未估算召回 p95 或正式服务延迟。

## U02 · 策略接口

GET 和 PATCH 仅返回目录策略。检查本人目录、操作键、强 ETag、空变更和旧版本。私有策略表仅显式安装。无目录表的既有工作区保留原行为。无法证明目录归属时不允许跨目录召回。未修改共享迁移和产品数据。保留原管理身份校验及凭据处理。

## U03 · 实机与清理

- 类型检查通过。Windows 执行 `bun --no-env-file test --isolate --timeout 60000 ./tests/workspace/memory-provider-scope.integration.test.ts ./tests/workspace/folder-preferences.integration.test.ts ./tests/core/application/openviking-agentsession.integration.test.ts ./tests/core/memory/openviking-repository.integration.test.ts ./tests/core/memory/openviking-service.integration.test.ts ./tests/core/application/cloud-openviking-authority.integration.test.ts ./tests/desktop/openviking-host.integration.test.ts ./tests/desktop/openviking-workbench.unit.test.ts`，84 项通过，446 个断言，2 项 Linux 专属跳过。首次测试的重新读取选择器同时匹配提示和按钮，改为按钮角色。修复试验表定义查询的类型参数。
- 断网 Linux Bun 1.4.5 容器重跑 cloud-openviking-authority。首次内联桥入口使进程退出 2。将桥单独构建并保留导入边界，9 项、53 个断言通过，退出 0，包括真实 Unix 套接字和固定角色校验。
- Electron 构建后运行 openviking-setup 与 openviking-workbench，5 项通过，覆盖角色连接、断线重启、本机和服务端配置回执、原输入授权查询和键盘焦点。Chrome 1440×900 与 1280×800 更改新会话默认值，原会话仍显示 Native。并发修订后强制重新读取。通过 FLOWMATE_POLICY_PROOF=1 生成本地 test-results/fm033-policy 下的 before、after 截图。未做 Figma 动态联调。
- 关闭测试服务器、浏览器、Electron 与测试副本，临时容器退出。回退时撤下目录适配与策略页面，保留旧绑定。未连接正式 OpenViking、迁移真实历史或部署生产服务。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
