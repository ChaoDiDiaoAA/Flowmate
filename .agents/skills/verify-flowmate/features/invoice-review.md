# 发票复核

## Sub-features

已有解析资料上的候选生成、表单填入、人工接受和导出。

## How to get to it (user POV)

在隔离实例打开测试发票。测试通过公开 API 准备候选，再通过界面执行 Fill、人工编辑、保存和接受。接受后展开“更多”，在“导出格式”中分别选择 JSON、CSV 和 Markdown。使用测试已有的合成材料，不读取正式票据。

## Driving it with Playwright

先按 [verify-flowmate](../SKILL.md) 完成构建和环境检查，再运行：

```powershell
$proofDir = Join-Path 'test-results' ('verify-invoice-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
node node_modules/@playwright/test/cli.js test tests/desktop/invoice-form.e2e.test.ts --grep 'real Fill and manual form public chain: accept-export' --workers=1 --reporter=line --output=$proofDir
if ($LASTEXITCODE -ne 0) { throw '发票验收失败，保留诊断。' }
```

## 可选工具与发票技能

在隔离桌面打开技能页，查找发票技能，核对工具说明与启用状态。切换版本后查回原会话，确认没有重复执行。工具注册与请求回执另用合成表格验证。

```powershell
bun --no-env-file test --isolate --timeout 30000 -t optional-invoice- ./tests/core/resources/resources.integration.test.ts
if ($LASTEXITCODE) { throw '检查工具声明和回执' }
node node_modules/@playwright/test/cli.js test tests/desktop/resources.e2e.test.ts --workers=1 --reporter=line --output=test-results/w0-resources
```

核对[四个分支](../../../../docs/verification/issue-FM-003/baseline/windows-20261226/results.md)。未授权时基础技能可发现，表格工具声明和回执均为零。正常页、空页和无效页各有一次声明和一次回执，分别返回表格、空数组和明确错误。两组测试各 4 项，界面截图不能证明模型收到哪些工具。

## Gotchas

2026-12-15 在 Node.js 24.23.0、Bun 1.4.4 下实际通过。本轮完整发票测试文件也已通过；以后单独运行 accept-export 时，不能据此认证其他失败路径。

候选准备没有点击“处理发票”按钮。保存与打开文件的原生对话框使用替身，因此不证明操作系统对话框的手工交互。导出字节、接受回执与重启结果由测试核对；导出文件和数据库随临时 userData 清理。该配方没有持久截图或导出附件，应保留完整运行日志。

合成材料和受控模型不证明真实发票识别质量，也不验证 Host 内的 OCR 能力。Fill 使用已保存的模型选择，普通助手的会话模型偏好保持独立。结果待确认时必须先查询原回执。
