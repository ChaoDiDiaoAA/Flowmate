# FM-034 删除私人目录后按原操作核对清理进度

[#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69) · [计划](../../../../plans/v2.2/FM-034-PLAN.md) · fae2bc5 上的候选 · Windows · Bun 1.4.5

## U01 · 目录失效

Windows 恢复试验副本。本项基线 50 项、320 个断言通过。用户 one/a 与 two/b 有同名目录。删除前检查本人、明确确认、原操作键和目录版本。事务内将原目录置为不可见，撤下引用，隐藏关联会话，递增版本，登记清理并在提交后通知原会话。删除最后目录会产生新的空目录。新目录使用独立 ID。通过协调入口将 /api/v1/me/cleanup 路由到已认证业务分发，保留会话和 CSRF 校验。

## U02 · 外部结果与本地清理

第一次清理被原业务操作 pending-71 的引用阻止。修复后先保存外部清理回执，再逐会话使用嵌套事务。模拟外部失败，目录仍不可见。下一次确认外部完成，本地仍待 1 项。业务解除引用后继续，未再次请求外部清理，最终剩余 0 项。业务记录 71、同名新目录与另一用户的会话均保留。冻结原会话事件，删除后再建同名目录并放行，订阅读到结束且没有旧正文。#67 的 Native 遗忘操作号可回查。

## U03 · 实机

- 执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/folder-removal.integration.test.ts ./tests/workspace/private-folders.integration.test.ts ./tests/workspace/bound-assistant.integration.test.ts ./tests/workspace/folder-preferences.integration.test.ts ./tests/core/application/openviking-agentsession.integration.test.ts ./tests/core/storage/maintenance.integration.test.ts ./tests/contracts/object-permissions.integration.test.ts ./tests/desktop/openviking-host.integration.test.ts`。首轮 84 项、676 个断言通过。补充迟到事件测试后，专项 3 项、34 个断言通过。类型检查通过。
- 三个独立 Chrome 上下文分别为 1440、1024 和 390 像素。键盘或触控操作，关闭后焦点返回。主窗口提交后另一端不再列出原 ID，一次实测 17 毫秒。关闭进度框后等待 1150 毫秒，轮询数未增加。旧手机页面的删除请求没有影响同名新目录。无可比旧版时不判定性能改善。
- 构建桌面并运行本地 test-results/fm034/cleanup.e2e.test.ts。真实 Electron 通过 Preload 查询 forget、sync、remember 三类操作。合法查询均为空，伪造 ownerId 被拒绝，随后再查仍为空。1 项通过。关闭所有本轮测试实例。
- 只验证了隔离挂载、真实 SQLite 清理与受控外部回执。生产部署须绑定原操作的取消、外部核对及唤醒接口。未删除生产材料，未验证外部物理擦除时限、实体手机和 Figma。回退时禁止恢复已失效目录的可见性。保留未决操作与原业务记录。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。

## 追加回归 · 非完整输入批次

#96 相邻回归发现，101 条输入的批次因部分正文当前不可解析而被误拦。入队时改为直接核验会话仍可见，保留原输入 ID。发送端仍须解析完整批次并重新检查敏感信息及会话可见性。执行 openviking-repository、openviking-agentsession 与 folder-removal 三个集成文件，53 项通过，262 个断言。未连接生产服务。
