# 研究流程

## Sub-features

创建研究、生成与确认计划、读取本地证据、保存并导出报告、重开后不自动重放。

## How to get to it (user POV)

桌面进入“深度研究”，选择“新建研究”，填写问题并选择测试资料。点击“创建研究”，确认计划，再检查报告和导出结果。遵循测试已有的用户操作，不绕过确认步骤。

W14 联调时，B 端进入 `/b/research`。具备 `researcher` 权限时检查授权材料、计划确认和报告审核。C 端和手机分别进入 `/c/research`、`/mobile/research`，用研究编号查询本人获准的计划和报告。个人端不显示审核或全文下载操作。C 端从列表查询研究 7，打开报告 R9，核对引文 3 及其原件。撤销引用权限后再次核对，旧正文消失且不再读取原件。手机只核对实际开放的摘要和报告入口。见[研究列表与引文测试](../../../../tests/web/research-desk.integration.test.ts)。

## Driving it with Playwright

先按 [verify-flowmate](../SKILL.md) 完成构建和环境检查，再运行：

```powershell
$proofDir = Join-Path 'test-results' ('verify-research-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
node node_modules/@playwright/test/cli.js test tests/desktop/research.e2e.test.ts --grep 'research desktop creates and confirms a plan, reads local evidence, exports and reopens without replay' --workers=1 --reporter=line --output=$proofDir
if ($LASTEXITCODE -ne 0) { throw '研究验收失败，保留诊断。' }
```

核对导出冲突时原文件内容不变，报告仍可读。随后取消导出，状态显示「已取消导出」，上一条错误提示消失。

## 补充路径

在侧栏点击“新建对话”，再点“创建并打开”。写入普通草稿后切换两项研究。通过“原件工作台”核对普通草稿，再从“工作区”进入原会话。分别核对三份草稿。

在 44cdecf 上复测研究用例。修改计划后再确认，核对报告中的引用按钮能定位原文，导出的 Markdown 保留原句与引用末尾。重启后核对没有重复请求。

2026-12-26 在 27257aa 上执行 `tests/desktop/research.e2e.test.ts` 的全部四条路径。除上述报告测试外，核对两份研究草稿与普通聊天互不覆盖、网页搜索默认关闭且移除配置后仍能停用、重启后仅在点击继续时采集未完成步骤。使用受控凭据与本地响应。

## 中断恢复和引用权限

第二步采集时停止，确认已保存的首份快照可查。刷新 `SourceProgress` 隔离组件后核对原快照。正式 Web 页面的恢复需另走研究入口验证。只有确认停止且仍有预算和来源权限时才继续。桌面进程重启由 [Electron 用例](../../../../tests/desktop/research.e2e.test.ts) 单独验证。运行 [采集恢复](../../../../tests/research/research-recovery.integration.test.ts) 和 [报告授权](../../../../tests/research/research-reports.integration.test.ts)。核对 339 元与税额 39 元的原件版本。撤下第二份证据，个人页保留第一条，显示部分结果。摘录身份不能下载全文。

## Gotchas

2026-12-15 在 Node.js 24.23.0、Bun 1.4.4 下实际通过。已检查研究截图及 PDF，副本在 `test-results/wave0-9f1ob84s/proof/`。Markdown 导出由测试检查后随临时 userData 清理；PDF 与截图保留在输出目录。

配方使用受控 Provider 和合成资料，不证明模型研究质量或 Tavily 服务可用。重开不重放、原文绑定及导出结果以测试的实际断言为依据。

## 桌面研究恢复与记忆

- [第二版计划停止后继续](../../../../tests/desktop/research.e2e.test.ts)使用三个本地资料。第二份来源保存后停止。确认待停止提示已消失，再继续第三份。核对原有两个来源编号和总数。另跑同文件的重启用例，未点击继续时模型请求数不增加。引文撤权使用 [Web 报告测试](../../../../tests/web/research-desk.integration.test.ts)。撤权后重新打开引文，不显示旧正文。
- 从长期记忆打开已授权的偏好，核对原消息和范围，先取消，再恢复和暂停召回。回读设置，检查正文清除。管理员运维另从“打开资源工作台”进入。连接恢复时只查原操作。见[真实窗口](../../../../tests/desktop/openviking-setup.e2e.test.ts)。
- 用[目录隔离测试](../../../../tests/workspace/memory-provider-scope.integration.test.ts)比较两个同名目录的模型输入。暂停召回和离线后都要重新提问，核对旧偏好没有进入请求。另用[遗忘与重复请求测试](../../../../tests/workspace/folder-preferences.integration.test.ts)核对原会话和偏好状态。再用[桌面目录测试](../../../../tests/desktop/resources.e2e.test.ts)打开同名目录 11 和 12。本人明确同意后在 11 保存一条偏好并暂停召回，12 不得显示这条偏好。切换成员后拒绝旧范围的恢复请求，清除可见正文。若未接入获准的工作区，记录不可用状态。

## W16 研究入口

在[四端主题与断点测试](../../../../tests/visual/surface-parity.e2e.test.ts)核对 DT-07、B-06、C-07、M-09。企业研究员查看获准的研究标题。个人端仅显示获准编号和版本，不能代替研究员确认计划或审核。正式研究服务、引文授权及重启按上方独立配方复验。
