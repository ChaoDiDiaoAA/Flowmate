# Web、桌面与组织权限

## W12 双角色审批

- [申请人](../../../../tests/oa/applicant-view.integration.test.ts)从手机补件，在电脑核对同一修订。预览自然到期时弹窗显示零次发送。服务返回 412 时清除旧确认并提示重新预览。回包丢失后按原键查回，禁止再次送审。
- [财务](../../../../tests/oa/finance-view.integration.test.ts)打开台账，返回后焦点回到原行。两种角色各检查九态。忽略迟到通知，缺序时暂停操作。缺少实例或核验时间不得显示通过。非财务角色不可见审批意见。撤权后原单消失。
- [四端回执](../../../../tests/oa/fault-matrix.integration.test.ts)使用独立 PostgreSQL 测试库和受控平台。仅在测试库与受限角色就绪时设置 `FM_OA_RECEIPT_UI=1`。逐端核对申请号、原会话与平台实例，撤权后复查，再清理测试库和角色。未启用时单列未验。

## Sub-features

W1 覆盖共享布局、登录会话、对象授权、操作回执、Electron 连接切换、原件与旧库验证。四端演示见[静态回放](showcase.md)。正式身份源、Docker 许可和企业审批需单独验收。

## How to get to it (user POV)

- 财务人员在两个标签打开团队管理。由隔离宿主将会话轮换至只有经办权限的组织。两个页面都应拒绝原地址。由宿主撤销会话，后退不显示旧页面。页面和无障碍树都不应提供登录、退出或切换组织控件。手机从「我的」切换主题，重载后仍生效，不同主体不继承。
- 桌面用 Ctrl+K 打开快捷指令。切换工作台与运行设置，断开原服务并重连。验证原票不受旧回包影响，未出现第二个本地写入者。自托管的只读夹具不能代替真实许可。
- 按组织、主体和请求号查原操作。重复请求返回原结果，改变金额产生冲突。撤销指派后，下载、事件、搜索和后台写入均不得泄露原材料。禁止以账号角色推断审批权。

## Driving it with Playwright

从根目录先按[主技能](../SKILL.md)构建并检查隔离环境。使用独立临时目录。Windows 实验需要本机 Chrome、系统 OCR、Python 和 PyMuPDF。按行为选择下面的组，涉及同一浏览器和桌面运行资源的命令串行执行。

```powershell
bun --no-env-file run --cwd apps/web build
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/shared-layout.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/desktop/desktop-navigation.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/experiments/web-authority.integration.test.ts ./tests/contracts/authenticated-membership.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/command-receipts.integration.test.ts ./tests/contracts/object-permissions.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/experiments/material-intake.integration.test.ts ./tests/contracts/historical-ownership.integration.test.ts
node node_modules/@playwright/test/cli.js test tests/desktop/service-mode.e2e.test.ts tests/desktop/service-activation.e2e.test.ts tests/desktop/panel-layout.e2e.test.ts --workers=1 --reporter=line --output=test-results/verify-host
```

每条命令检查退出码、测试数量、失败和跳过原因。对照[开发总控](../../../../docs/architecture/DEVELOP.md)中每项证据。检查临时浏览器配置、桌面进程、数据库和监听是否释放。

## W11 四端启动与原键查回

先执行[主技能的产品启动检查](../SKILL.md#四端产品启动与撤权)。B 端进入 /b/oa，C 端进入 /c/todos，手机进入 /mobile/workspace。核对每端的业务响应。撤销会话并通知页面，旧内容消失且权限受限。再用 HTML 替代身份响应，页面应提示连接失败。关闭 API 后静态回放仍可访问。

Electron 通过快捷指令打开审批台账。受控财务夹具有记录时，按[桌面桥记录](../../../../docs/verification/issue-FM-084/desktop-bridge/windows-20261228/results.md)核对原票。取消核验不写入，确认一次只排队一次。撤权后刷新会关闭台账，旧作用域不能再读。断开后重开快捷指令，审批禁用，诊断仍可用。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/same-origin-api.integration.test.ts ./tests/contracts/authenticated-membership.integration.test.ts ./tests/contracts/receipt-recovery.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/desktop/desktop-navigation.integration.test.ts
if ($LASTEXITCODE) { throw '同源、身份、回执或快捷指令验证失败' }
```

核对会话轮换、跨标签通知、授权请求迟到和[三类原键恢复](../../../../docs/verification/issue-FM-083/receipt-recovery/windows-20261228/results.md)。流中断后以已确认快照的序号恢复订阅。迟到的旧快照不得覆盖新版。请求层通过后仍需逐页验证业务接线。

## W10 逐入口复验

运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/web/route-coverage.integration.test.ts ./tests/desktop/entry-coverage.integration.test.ts`。按[逐路由记录](../../../../docs/verification/issue-FM-078/entry-coverage/windows-20261228/results.md)检查挂载、请求与重载。占位数仅用于历史比较。授权失效后，带财务参数的深链不应发起团队读取。断连时重开桌面快捷指令，原单不再可见，审批入口禁用。组件夹具与真实 Electron 分开举证。

## W6 迁移和回切预检

仅使用合成旧服务 SQLite 副本与一次性 PG。按[隔离实测](../../../../docs/verification/issue-FM-059/contracts/windows-20261227/results.md)运行 [pa-cutover](../../../../tests/journeys/pa-cutover.integration.test.ts)。先核对实例、写者、卷和原投递，再修改目标原件版本，确认拒绝切换。还原后录入补充进度，确认拒绝回切。该脚本只做预检，禁止据此报告生产迁移完成。

## W7 授权与撤权

使用隔离会话读取同组织报告，撤权后刷新，确认页面不再显示执行明细。导出按原目标和操作号读取。按[连接证据](../../../../docs/verification/issue-FM-064/oa/windows-20261227/results.md)准备两个组织，使用相同成员号和不同平台绑定，修改部门及模板版本，旧确认必须冻结。检查发件箱与原生实例计数不变。组件和路由的隔离验证不能代替正式宿主注册。

## W8 企业审批

1. 配置隔离服务的受信身份和审批工作区。宽屏 Web 打开「快捷指令」，窄屏与移动端打开「全部功能」，再选「OA 审批」。桌面在已授权服务的 Electron 会话中用 Ctrl+K 进入。主进程读取 FLOWMATE_OA_ORIGIN，生产仅接受 HTTPS 服务根地址。未配置或缺财务身份时，快捷指令中的审批入口禁用。桌面侧栏的“OA 审批”在连接后可点击，点击后重新核对权限。失效时检查受限原因和旧申请清除情况。
2. 财务按平台打开原申请，核对来源、实例和上次核验。经办人从本人列表打开同一会话。手机补件、电脑回看旧版本。丢响应后按原键查询，不能再次发送。撤权后刷新，正文应消失。
3. 使用空白隔离 PG 逐个运行 tests/oa/ 下的测试文件。每次使用独立测试库和普通应用角色，禁止连接正式库。FM_OA_RECEIPT_UI=1 额外在 Chrome 挂载四端组件。缺 FM_TEST_DB 时跳过的数据库用例须单独运行。
4. 参照[停写恢复](../../../../docs/operations/oa-recovery.md)中断隔离数据库，重新挂载原测试卷。FM_TEST_OA_PROVIDER 分别指定 feishu、dingtalk。用 FM_REOPEN_TEST=1 比较在途状态和原回执。没有原测试库时不得使用此参数。

[故障矩阵](../../../../docs/verification/issue-FM-074/oa/windows-20261227/results.md)与[试点授权](../../../../docs/operations/oa-pilot.md)分别核对。真实外发和原生办理缺少独立授权，不能由受控适配器代替。

## Gotchas

身份测试使用受控授权。跨组织授权不能替代研究资料、私有历史及每个业务写入点的独立核验。原件与解析不能靠同名配对。旧库归属只在专属副本中试迁移，不对当前产品库运行。正式部署未配置企业身份源时，不能把页面拒绝状态记成真实登录通过。

## W3 固定票组、指派与补件回执

在 44cdecf 上完成 G4。先检查隔离用户和组织，再打开电脑和手机的本人待办。将甲的待办 71 转给乙，刷新列表，核对甲无法再读取票号或写入。让乙在手机上提交说明和原件引用。提交后丢弃响应，电脑只查询原号。核对 PG 只有一份输入，未新增尝试。切换到其他身份和撤权后的原手机，均应拒绝查询。

- [固定票组](../../../../docs/verification/issue-FM-019/contracts/windows-20261226/results.md)和[逐票进度](../../../../docs/verification/issue-FM-020/contracts/windows-20261226/results.md)。核对相同请求不扩大票组，旧尝试不替换新状态。对照原生候选和待办，不能只读界面标签。
- [终端指派](../../../../docs/verification/issue-FM-021/contracts/windows-20261226/results.md)及[原号查询](../../../../docs/verification/issue-FM-022/contracts/windows-20261226/results.md)。团队登记、指派、查证使用受控身份和独立 PG 测试库。无专用库时依赖它的用例会跳过。
- 隔离服务通过 createWebApi 识别会话。createWorkHandoff 提供按受信终端绑定操作的入口，尚未在产品宿主中核实调用。测试使用合成账号和仅限回环的身份源。入口、身份过滤和防伪校验见 tests/web/work-handoff.integration.test.ts。

## W4 许可、补投和来源核定

- [恢复中心](../../../../docs/verification/issue-FM-056/contracts/windows-20261227/results.md)只读打开并刷新。开启后选择 W41 和 W43，确认只有 W41 获准。停止回包丢失后查原请求。切换位置后同号事项不继承选择。
- [队列](../../../../docs/verification/issue-FM-057/contracts/windows-20261227/results.md)满 100 条再试一次，原生提交数不变。重排后丢弃回复并重开 SQLite，按原控制号核对 PG 凭证。
- [补投](../../../../docs/verification/issue-FM-024/contracts/windows-20261227/results.md)核对原工作区、阶段和提交。第八次失败后仅补投原结果。PG 已收而未确认时查原凭证，模型请求增量为零。
- [费用来源](../../../../docs/verification/issue-FM-062/oa/windows-20261227/results.md)以临时 PG 和受控登记服务验证。撤权后查不到原交接。只接受候选没有处置凭证时拒绝申请。禁止触发企业审批。
- 这些用例的 PG 分支需要隔离测试库和分权角色。核对实际运行数，跳过不计通过。常驻宿主、Figma 节点及真实移动设备继续单列。

## W5 私有目录与记忆

- 用两个隔离客户端查看同一目录。确认删除后，另一端重读应无原 ID。按操作号查清理状态，关闭弹窗后轮询停止。重建同名目录，旧事件不得出现在新会话。待原业务引用解除后只重试未完成的清理。见[目录删除](../../../../tests/workspace/folder-removal.integration.test.ts)。
- 在[文件夹偏好](../../../../tests/workspace/folder-preferences.integration.test.ts)中核对未确认、暂停、来源修订变化和遗忘。切换[默认记忆引擎](../../../../tests/workspace/memory-provider-scope.integration.test.ts)后检查旧会话保持原绑定。检索后撤权，正文读取与模型注入均应停止。
- [事项记忆](../../../../tests/core/application/pa-work-memory.integration.test.ts)需要独立 PG 测试库与受控服务。按原卷和阶段检查位置，禁止复用生产库。上述 Web 配方均使用隔离装配，常驻宿主和实体手机另验。

## W2 与 W3 补充验证

- [私有目录](../../../../docs/verification/issue-FM-028/contracts/windows-20261226/results.md)。在已接入本人目录处理器的隔离 Web 站点进入工作区。两个组织使用相同目录名，刷新确认各自 ID 和计数。切换前输入未保存名称，返回原目录核对草稿已清除。撤权后不保留目录卡片。
- [本地宿主](../../../../docs/verification/issue-FM-050/contracts/windows-20261226/results.md)。使用原安装副本，无 Docker 时恢复原库。关闭后的请求不能进入原生层。
- [本机部署](../../../../docs/verification/issue-FM-051/contracts/windows-20261226/results.md)。仅在已登记的本机项目核对 SSH、网络和卷。共享 PG 不随项目停止。
- [业务事务](../../../../docs/verification/issue-FM-052/contracts/windows-20261226/results.md)。只在新建的隔离库执行。丢失提交回包时重查原凭证，回滚和跨工作区读取不泄露业务数据。
- [原生卷](../../../../docs/verification/issue-FM-053/contracts/windows-20261226/results.md)。只读核验不唤醒任务。只对测试进程执行中断，五次无进展后核对停驻和中止标记。
- [执行许可](../../../../docs/verification/issue-FM-054/contracts/windows-20261226/results.md)。#89 已通过 [PR #140](https://github.com/ChaoDiDiaoAA/Flowmate/pull/140) 合并。仅启用时确认写者为零，选择 W41 后核对单写，停用后按原号查回执。拒绝旧代次和未选 W45。用户认可隔离实测与模拟，TC-10、11、12 的 Windows 实机验收待补测，不阻塞。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/private-folders.integration.test.ts ./tests/desktop/cloud-ssh-launch.integration.test.ts ./tests/runtime-durable/storage.integration.test.ts ./tests/runtime-durable/pa-restart.integration.test.ts
```

## 四端正式入口与回执（W14）

- B 端从 `/b/home` 的队列打开票项，再核对版本和可交付金额。创建事项时先返回修改，确认前写入应为零。确认后只登记一次。进入 `/b/team`，按事项编号选择开放待办，转派后丢弃第一份回执。查询原操作，核对请求号和新版本。[批次与转派测试](../../../../tests/web/business-ledger.integration.test.ts)使用受控服务。
- C 端和移动端从本人待办点击“看原件”。关闭原件后检查列表位置与焦点。检查补件历史和撤权清屏。手机在会话选择器内打开指定会话，关闭助手再返回，确认没有发送草稿。
- 使用同时具备申请和财务角色的合成主体。个人视图的审批、资料和研究读取仅使用申请人权限。切到 B 端后仍须由服务端确认财务角色。通过[路由测试](../../../../tests/web/route-coverage.integration.test.ts)检查 42 个入口的控件和横向溢出，再用[四端授权启动](../../../../tests/journeys/authorized-startup.e2e.test.ts)核对正式服务与撤权。
- 对照[双角色投影](../../../../tests/web/workspace-views.integration.test.ts)，本人范围不能出现团队单 S10235。仅有申请权限时，显式请求财务视图须被拒绝。撤权后使用浏览器返回，原有内容不可见。
- 从手机审批打开 FM-240，修订并本人确认。模拟断网，重连后按原请求查询 FS-840-v2，确认发送一次。核对 S102 的申请 FM-240，另用下方四端测试验证与 S98 的隔离。见[弱网恢复测试](../../../../tests/web/mobile-approval.integration.test.ts)。仅使用隔离服务。
- 在工作区撤销删除，核对写入为零。切换目录，原目录偏好不可见。只在隔离测试数据上确认删除并查清理进度。见[入口与偏好测试](../../../../tests/web/web-navigation.integration.test.ts)。

## W15 同额审批与恢复

- [四端审批](../../../../tests/journeys/approval-continuity.e2e.test.ts)读取隔离 PostgreSQL 投影。两笔都是 1,286 元。按申请号分别核对 FS-831 第 1 版、FS-840-v2 第 2 版，回到原会话。Electron 和 Chrome 三端的业务写请求均为零。
- [原尝试恢复](../../../../tests/finance/attempt-recovery.integration.test.ts)在同一事项预留 6 次模型请求后重开数据库。停止未确认时拒绝继续，查回确认后显式继续。重复请求只产生一个后继，剩余额度仍为 10 次。另用[原投递回查](../../../../tests/finance/result-redelivery.integration.test.ts)核对丢回执后只保留一条操作记录。
- 在 Windows 本机 Docker 测试进程设置 `FM_TEST_PA_DOCKER=1`，串行运行[隔离控制器](../../../../tests/journeys/agent-recovery.e2e.test.ts)。缺少工作区存储时拒绝启动。使用原测试挂载重启，执行仍被禁止，其他工作区不可访问。检查专属临时目录和容器均已清理。另用独立 PostgreSQL 库执行[百票检查点](../../../../tests/journeys/windows-pa-recovery.e2e.test.ts)。重启先 OFF，确认开启后只选 W41。正常投递一次，结果未知时零次。上述进程中断不覆盖主机断电。

## W16 键盘、触控和原键查回

- 运行[键盘验收](../../../../tests/visual/interaction-compatibility.e2e.test.ts)。桌面从侧栏进入中栏审批，B 端进入团队审批。打开 FM-240 再按 Enter 核验。Tab 后焦点留在对话框内。取消、Esc 返回原按钮，滚动位置保持不变。B 端另验遮罩与撤权。C 端输入空格时不能保存补件，长文案跨断点保留。
- 运行[Chrome 设备模拟](../../../../tests/journeys/device-continuity.e2e.test.ts)。在 390、360 两种宽度下，先验证缩放，再将输入视口缩到 460 px 高。确认送审前保持压缩高度，先查按钮完整可见，再触控。使用隔离响应模拟断网，核对原操作号、一次确认、两次原键查询。恢复后回到 FM-240 v2，FM-231 仍为 v1。保留录屏帧和测量文件。实体手机另验。

## W17 正式页面

[四端对照](../../../../tests/visual/surface-parity.e2e.test.ts)检查 53 个主入口和全部 42 条 Web 路由。[正式产品回归](../../../../tests/journeys/release-coverage.e2e.test.ts)另查 26 条原占位入口。其中企业端含团队管理。逐项验证标题、可用业务控件和占位提示消失。B 端使用包含财务、配置、评测和研究的合成角色，审批按财务视图核对。C 端与移动端使用本人视图。核对三张审批状态截图和 surface-checks.json，每端九态齐全且业务写入为零。替换图片、版本不符、主体错误、执行数为零或未清理时均须拒绝。审批使用隔离响应，不证明平台已办理。
