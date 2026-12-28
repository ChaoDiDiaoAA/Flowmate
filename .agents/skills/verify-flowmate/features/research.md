# 研究流程

## Sub-features

创建研究、生成与确认计划、读取本地证据、保存并导出报告、重开后不自动重放。

## How to get to it (user POV)

在隔离实例的研究入口创建任务，选择测试资料，确认计划，检查报告和导出结果。遵循测试已有的用户操作，不绕过确认步骤。

## Driving it with Playwright

先按 [verify-flowmate](../SKILL.md) 完成构建和环境检查，再运行：

```powershell
$proofDir = Join-Path 'test-results' ('verify-research-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
node node_modules/@playwright/test/cli.js test tests/desktop/research.e2e.test.ts --grep 'research desktop creates and confirms a plan, reads local evidence, exports and reopens without replay' --workers=1 --reporter=line --output=$proofDir
if ($LASTEXITCODE -ne 0) { throw '研究验收失败，保留诊断。' }
```

核对导出冲突时原文件内容不变，报告仍可读。随后取消导出，状态显示「已取消导出」，上一条错误提示消失。

## 补充路径

在 44cdecf 上复测研究用例。修改计划后再确认，核对报告中的引用按钮能定位原文，导出的 Markdown 保留原句与引用末尾。重启后核对没有重复请求。

2026-12-26 在 27257aa 上执行 `tests/desktop/research.e2e.test.ts` 的全部四条路径。除上述报告测试外，核对两份研究草稿与普通聊天互不覆盖、网页搜索默认关闭且移除配置后仍能停用、重启后仅在点击继续时采集未完成步骤。使用受控凭据与本地响应。

## 中断恢复和引用权限

第二步采集时停止，确认已保存的首份快照可查。刷新 Web 页面后核对原快照。只有确认停止且仍有预算和来源权限时才继续。桌面进程重启由 [Electron 用例](../../../../tests/desktop/research.e2e.test.ts) 单独验证。运行 [采集恢复](../../../../tests/research/research-recovery.integration.test.ts) 和 [报告授权](../../../../tests/research/research-reports.integration.test.ts)。核对 339 元与税额 39 元的原件版本。撤下第二份证据，个人页保留第一条，显示部分结果。摘录身份不能下载全文。

## Gotchas

2026-12-15 在 Node.js 24.23.0、Bun 1.4.4 下实际通过。已检查研究截图及 PDF，副本在 `test-results/wave0-9f1ob84s/proof/`。Markdown 导出由测试检查后随临时 userData 清理；PDF 与截图保留在输出目录。

配方使用受控 Provider 和合成资料，不证明模型研究质量或 Tavily 服务可用。重开不重放、原文绑定及导出结果以测试的实际断言为依据。
