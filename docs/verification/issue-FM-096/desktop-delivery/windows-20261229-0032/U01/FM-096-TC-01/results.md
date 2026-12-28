# 配置和版本

执行 `bun --no-env-file run typecheck` 和 `bun --no-env-file run build:desktop`。定向运行 desktop-delivery、evaluation-large-records，7 项通过，684 个断言。

真实 Electron 的模型页分普通模型、评测执行模型和评分模型。切换用途后草稿未丢失，凭据按用途保存。业务指令可本地对比并取消，未发模型请求。技能再次启用后通过已登记版本调用。扩展按会话显示依赖与命令，未授权和占用状态保持限制。真实窗口用例见 tests/desktop 下 evaluation、resources、extensions 与 ui-workbench。

第一轮资源回归 22 项通过，1 项失败。测试曾假设两份评测表单同时显示，已按用途切换，另验失联时隐藏并禁用表单。
