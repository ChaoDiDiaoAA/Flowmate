# 聊天与历史

## Sub-features

创建聊天、发送与连续对话、运行期间编辑草稿、停止、重启后恢复历史。

## How to get to it (user POV)

在隔离桌面的发票页打开“普通对话”，配置测试模型。通过消息输入框和发送按钮创建对话，再从会话入口重开历史。配方还会进入普通聊天工作台。操作与断言以现有测试为准。

## Driving it with Playwright

运行 [verify-flowmate](../SKILL.md) 的聊天配方。测试名为 `desktop sends directly, keeps drafts editable and restores native history after restart`。

配方通过真实界面发送消息，检查受控 Provider 收到历史，核对保存的原生历史，并重启 Electron。错误与竞态分支在现有边界使用受控响应，不把这些分支称为真实厂商测试。

## Gotchas

2026-12-15 在 Node.js 24.23.0、Bun 1.4.4 下通过。截图保留于本次输出目录及 `test-results/wave0-9f1ob84s/proof/chat-history.png`。截图展示路径中的一个状态，停止与重启保证由完整测试断言证明。测试不读取正式用户数据库。
