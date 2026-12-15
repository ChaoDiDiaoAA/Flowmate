# Flowmate 功能验证地图

| 功能 | 入口 | 本轮状态 |
|---|---|---|
| [聊天与历史](chat-history.md) | `tests/desktop/desktop.e2e.test.ts` 的指定聊天配方 | 2026-12-15 本机通过；受控模型，保留截图 |
| [研究](research.md) | `tests/desktop/research.e2e.test.ts` 的完整研究配方 | 2026-12-15 本机通过；保留截图和 PDF |
| [发票复核](invoice-review.md) | `tests/desktop/invoice-form.e2e.test.ts` 的 accept-export 配方 | 2026-12-15 修复旧 UI 配方后通过；日志和断言保留，原生文件对话框使用替身 |

每次验证依据实际执行更新状态。这里只覆盖首批路径，不宣称覆盖 Personal Agent、云端、长期记忆、所有 UI/UX 或发行恢复。
