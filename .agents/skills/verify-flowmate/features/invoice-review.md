# 发票复核

## Sub-features

已有解析资料上的候选生成、表单填入、人工接受和导出。

## How to get to it (user POV)

在隔离桌面选择“发票”，打开“我的发票”。按票号或销售方检索，切换复核筛选。按页和币种核对票面、税额和已接受金额。检查可交付金额时另核对领取权限。在“原件工作台”切换原件，在“处理历史”核对同一版本。测试通过公开 API 准备候选，再通过界面执行 Fill、人工编辑、保存和接受。接受后展开“更多”，在“导出格式”中分别选择 JSON、CSV 和 Markdown。使用测试已有的合成材料，不读取正式票据。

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

## W6 百票冷启动

按[运行条件](../../../../docs/verification/issue-FM-060/live/windows-20261227/results.md)准备隔离库后串行运行 [Windows 恢复用例](../../../../tests/journeys/windows-pa-recovery.e2e.test.ts)。未提供测试库时记为跳过。终止测试控制进程后复用原库，确认 OFF，断开再连接，启用但未选择时零派发。只选 W41，正常组 FP-071 一次，未决组零次。核对离屏截图、派发关联和剩余 77 秒。进程重启不能证明整机断电恢复。#95 TC-11 至 TC-13 待专机补测。

## Gotchas

2026-12-15 在 Node.js 24.23.0、Bun 1.4.4 下实际通过。本轮完整发票测试文件也已通过；以后单独运行 accept-export 时，不能据此认证其他失败路径。

候选准备没有点击“处理发票”按钮。保存与打开文件的原生对话框使用替身，因此不证明操作系统对话框的手工交互。导出字节、接受回执与重启结果由测试核对；导出文件和数据库随临时 userData 清理。该配方没有持久截图或导出附件，应保留完整运行日志。

合成材料和受控模型不证明真实发票识别质量，也不验证 Host 内的 OCR 能力。Fill 使用已保存的模型选择，普通助手的会话模型偏好保持独立。结果待确认时必须先查询原回执。

## W3 单票复验

在 Windows 上执行以下命令。Electron 使用受控模型和合成原件。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/data/documents.integration.test.ts ./tests/core/application/cloud-material-upload.integration.test.ts ./tests/data/documents-owner.integration.test.ts ./tests/data/prepare-invoice-input.integration.test.ts ./tests/experiments/material-intake.integration.test.ts ./tests/finance/invoice-registration.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/document-owner.integration.test.ts ./tests/core/application/personal-admission.integration.test.ts ./tests/finance/evidence-locator.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/employee-invoice/owner.integration.test.ts ./tests/finance/invoice-candidates.integration.test.ts ./tests/employee-invoice/validation.unit.test.ts ./tests/core/storage/tool-calls.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-edit-owner.integration.test.ts ./tests/finance/review-decisions.integration.test.ts ./tests/core/application/cloud-desktop-review.integration.test.ts ./tests/desktop/invoice-form.unit.test.ts ./tests/desktop/invoice-form-bridge.unit.test.ts ./tests/core/application/personal-admission.integration.test.ts
```

1. [登记](../../../../docs/verification/issue-FM-013/contracts/windows-20261226/results.md)。同名两版分别查回。取消拍照没有上传，解析失败只重试原件，移出台账后原字节仍在。
2. [原页](../../../../docs/verification/issue-FM-014/contracts/windows-20261226/results.md)。先打开 A，再切换 B 并重开 A。撤权后原件和引文均不可读，单独获准的历史可查。退出后预览 URL 归零。
3. [核查](../../../../docs/verification/issue-FM-015/contracts/windows-20261226/results.md)。缺少销售方税号时桌面显示“原件未载明”。确认只提问不增候选，保存需原工具回执。
4. [复核](../../../../docs/verification/issue-FM-016/contracts/windows-20261226/results.md)。两个窗口复核同一版。旧窗口保留草稿且不产生决定。保存后待复核，接受或拒绝不能替代事项处置。

B 端在 `/b/library` 选择已解析原件，在 `/b/invoices` 选择任务查看版本。C 端通过 `/c/review` 打开本人原件，通过 `/c/supplement` 补件。手机通过 `/mobile/original` 打开原件，通过 `/mobile/library` 选择开放待办后上传材料。回到当前待办检查材料版本，其他待办的附件不得混入。已关闭的待办只读。原件阅读、提交补件和作出人工复核决定分别验收。

## W4 两票交接

W4 的直接 API 查回与 W11 的浏览器请求层分别验收。按[原键查回配方](web-and-access.md#w11-四端启动与原键查回)模拟补件已保存但首响应丢失。刷新后只查原事项的 operations/{requestId}?operation=supplement。核对事项、票项、待办与请求号。结果未知时保留原键，不另发一笔。受控浏览器用例不代替下面的数据库与跨端交接。

在新建的隔离 PG 与临时 SQLite 中运行 [batch-handoff.e2e.test.ts](../../../../tests/journeys/batch-handoff.e2e.test.ts)。按 [实测记录](../../../../docs/verification/issue-FM-027/contracts/windows-20261227/results.md) 核实测试库及角色。财务注册两票，触控端提交待办 71 并在落库后断网，电脑和 Electron 按原请求号查回。重复提交后只有一条补料。票面合计 339 元、税 39 元，处置 B 前可交付 0 元，处置后为 226 元。领取文件必须与接受版本一致。另测撤权后原链接不可读。

三轮独立数据库和主线复验均通过。Chrome 触控视口和 Electron 隔离窗口使用合成身份。两票处置完成但仍有执行在途时不结项。保留原生停止、拒绝重放和实体手机验收要求。

## W12 复核与补件

运行[共享复核组件](../../../../tests/contracts/invoice-review.integration.test.ts)。将合计从 113 元改为 200 元，核对差额 87 元且无法接受。恢复金额后重新确认。版本冲突时重读，退回丢回执后使用原键重试。撤权后释放原件，旧材料版本不能补交。桌面接受与导出仍需单独执行。

## W14 手机原件与登记

用 Chrome 390×844、360×800 触控模拟打开资料库。选择待办 71，取消选文件，核对没有上传。再用合成 PDF 查验 113 元。登记发票后丢弃首份回执，刷新，重开同版原件，选择“核对原登记请求”。核对请求键相同、发票 10、第 2 版、尚未送审。见[手机资料测试](../../../../tests/web/mobile-intake.integration.test.ts)。另从资料库选择绑定资料，新建对话后再关联另一份原件。核对目录、会话和版本，不能用来源编号替代原件编号。

## W15 单票可交付与补料回执

按[两票交接测试](../../../../tests/journeys/invoice-handoff.e2e.test.ts)准备独立 PostgreSQL 库和分权身份。A-001 已接受，B-002 待补。手机补料一次后，四端按原键查回同一份第 5 版回执。核对 A-001 与原尝试未变化，交付金额仍为 113 元。C 端下载 JSON，撤权后原链接返回 404。历史两票均可交付的 226 元样本单独运行。

## W16 发票分页

用[桌面性能测试](../../../../tests/visual/performance-scenarios/desktop-performance.e2e.test.ts)在两个空白数据根分别登记 100、1000 张合成发票。首屏 20 行，翻页后切换到首项原件 v1，返回后仍定位该票。测量轮次和统计方法见[实测记录](../../../../docs/verification/issue-FM-110/surface-performance/windows-20261229/results.md)。审批补件另按移动审批测试核对。

## W17 交接复验

用[单票交接](../../../../tests/journeys/invoice-handoff.e2e.test.ts)核对 A-001 只接受一次，B-002 只补料一次。另用[历史批次](../../../../tests/journeys/batch-handoff.e2e.test.ts)回归原金额。每次在独立 PostgreSQL 测试库运行，复查授权、金额和清理。移动审批的补件确认与发票原件复核分别记录。
