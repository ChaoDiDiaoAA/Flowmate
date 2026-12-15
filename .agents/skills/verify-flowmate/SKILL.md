---
name: verify-flowmate
description: "在 Windows 上复用 Flowmate 现有 Electron 测试，验证桌面用户路径、保存结果及清理，并保留证据。适用于开发验收；不用于真实模型质量评测或正式用户数据。"
---

# 验证 Flowmate

从仓库根目录运行 PowerShell 命令。读取 [功能地图](features/README.md)，按本次行为选择路径。操作、断言和清理由项目已有测试负责，不增加第二套产品运行器。

## 状态与环境

2026-12-15：Node.js 24.23.0、Bun 1.4.4 下，聊天、研究和发票三条地图配方均实际通过。最终类型检查与桌面构建通过。完整工程入口首轮失败，修复后采用相关文件定向复验；尚无修复后一次性全绿结果和远端 CI。分阶段记录见 [DEVELOP.md](../../../DEVELOP.md) 第二节。

需要 Windows x64、Node.js 24、Bun 1.4.4、已按锁文件安装的依赖和 Electron。本轮通过命令进程的 PATH 使用独立 Bun 1.4.4，没有替换系统 Bun 1.4.5。复验前确认所用版本。缺失依赖时按 [开发指南](../../../docs/public/development.zh-CN.md)处理，不自动切换包管理器或升级依赖。

## Launch

```powershell
bun --no-env-file run build:desktop
if ($LASTEXITCODE -ne 0) { throw '桌面构建失败，停止验证。' }
```

下方测试自己创建临时 userData、SQLite 和回环 Provider，并启动真实 Electron。不要提前运行使用正式数据的 `bun run dev` 来替代隔离实例。测试通过 `firstWindow`、真实界面选择器和状态断言判断应用是否可用。

## Doctor

核对根目录和工具，确认构建产物存在：

```powershell
git status --short --branch
node --version
bun --version
Test-Path out/main/index.js
Test-Path node_modules/electron/dist/electron.exe
Test-Path node_modules/@playwright/test/cli.js
```

任意必要路径不存在时，先解决环境问题。路径存在本身不证明应用已就绪，运行时就绪由测试实际检查。遇到异常时读取测试错误和产物，不通过重试掩盖持续失败。

## Drive

聊天与历史配方：

```powershell
$proofDir = Join-Path 'test-results' ('verify-flowmate-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
node node_modules/@playwright/test/cli.js test tests/desktop/desktop.e2e.test.ts --grep 'desktop sends directly, keeps drafts editable and restores native history after restart' --workers=1 --reporter=line --output=$proofDir
if ($LASTEXITCODE -ne 0) { throw '桌面验收失败，保留输出并检查错误。' }
```

确认实际执行 1 项测试并通过。`--list`、跳过或没有匹配测试不构成验收。过滤器不加首尾锚点，因为 Playwright 匹配的完整名称包含文件等信息。

其他路径使用对应功能地图中的文件与过滤器。测试使用受控模型响应；真实窗口、业务接线和本地存储是真实执行，但结果不证明外部模型质量。

需要全量工程基线时使用 `bun --no-env-file run test`。该入口运行类型、单元、集成、构建及全部 E2E。上述单条路径不能替代全量结果。

## Evidence

保存实际命令、退出码、测试结果和产物位置。聊天配方会在本次输出目录保留 `main-conversation-history.png`，并在测试中检查原生历史和重启行为。研究配方保留截图和 PDF；Markdown 导出随临时数据清理。发票配方目前只保留运行日志与断言结果，没有持久截图或导出附件。

```powershell
Get-ChildItem -LiteralPath $proofDir -Recurse -File
```

读取实际截图和失败诊断。本轮已检查的聊天截图、研究截图与 PDF 位于 `test-results/wave0-9f1ob84s/proof/`。`test-results/` 由 Git 忽略，不会自动进入 PR。需要共享时只选择经过检查、不含凭据或正式材料的证据。

## Cleanup

测试通过 `closeDesktopFixture` 及 `cleanupResources` 关闭自有 Electron、Provider 和临时数据。测试进程退出后确认产物仍在；清理失败须报告，不能视为完整通过。

不要结束其他 Flowmate 实例，不按进程名批量杀进程。异常中断时仅处理已确认属于本次测试的资源，证据目录继续保留。

## Helpers

本技能没有新增执行脚本。复用 `scripts/test.ts`、`tests/desktop/` 和 `tests/support/resources.ts`。改变这些消费者或配方后，重新实跑受影响的路径。
