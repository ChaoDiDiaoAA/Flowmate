# 恢复和回归

Windows 本机执行 `bun --no-env-file run build:desktop`，再用 Playwright 单工作进程驱动真实 Electron，使用合成资料和受控模型。以下各组退出码均为 0。

| 复验入口 | 实际结果 |
|---|---|
| `tests/desktop/research.e2e.test.ts` | 5 项通过，包括第二版计划停在两份来源、继续第三份、重启后不自行采集、报告引文与导出。 |
| `tests/desktop/openviking-setup.e2e.test.ts`、`openviking-workbench.e2e.test.ts` 及工作台设置、路由 | 7 项通过。独立复跑授权偏好，核对关闭、恢复、暂停和回读。 |
| `tests/desktop/ui-workbench.e2e.test.ts` | 发现助手仍显示“正在等待确认”。按运行编号忽略迟到的停止回复。重跑三份来源场景及两项工作台回归，确认停止反馈清除，切换页面和重开后没有丢失草稿。 |
| `tests/desktop/research-host.integration.test.ts` 及研究恢复、偏好、模型输入 | 6 份测试 19 项通过，226 个断言。数据库专用项另验。 |
| `tests/core/application/pa-work-memory.integration.test.ts` | 本机 54321 有既有实例。测试副本仅替换数据库端口，隔离 PostgreSQL 17 复验丢失回执，1 项通过，60 个断言，容器已移除。 |

窗口由用例关闭，临时用户目录由夹具回收。开发机保留忽略目录下的测试日志、构建副本及合成场景截图。未发起外部业务操作。
