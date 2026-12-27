# FM-078 · 四端入口实测

[关联 #220](https://github.com/ChaoDiDiaoAA/Flowmate/issues/220) · 2026-12-28 · W10-B · main 基线 8b79cda · Windows · Bun 1.4.5。

## U01 · Web 路由

AC-01 / TC-01、03。Chrome 访问同一 Vite 正式构建的深链。B 为 finance，C 和手机为 applicant。桌面浏览器 1440×930，手机视口 390×844。服务为受控回环 HTTP 夹具，先读 GET /api/v1/me 一次，返回有效主体、测试工作区与 CSRF 头。下表排除身份请求。每个列出的接口访问一次。首个业务请求取浏览器 Resource Timing 完成记录的首条，单位毫秒，三次原值后列中位数和最大值。四舍五入到整数，0 表示不足 0.5 ms。无请求的页面不填耗时。

| 路径 | 主标题 | 内容入口 | GET 路径 | main | 候选 |
|---|---|---|---|---|---|
| /b/home | 工作台 | 占位 | 无 | — | — |
| /b/library | 资料库 | 占位 | 无 | — | — |
| /b/invoices | 发票台账 | 占位 | 无 | — | — |
| /b/work | 批量事项 | 占位 | 无 | — | — |
| /b/oa | OA 审批 | ApprovalWorkspace | /api/v2/workspaces/demo/oa/claims | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /b/research | 深度研究 | 占位 | 无 | — | — |
| /b/workspace | 工作区 | FolderPanel | /api/v1/me/folders | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /b/runs | 运行透视 | 占位 | 无 | — | — |
| /b/models | 模型 | 占位 | 无 | — | — |
| /b/evaluation | 评测 | 占位 | 无 | — | — |
| /b/prompts | 提示词 | 占位 | 无 | — | — |
| /b/skills | 技能 | 占位 | 无 | — | — |
| /b/extensions | 扩展 | 占位 | 无 | — | — |
| /b/memory | 长期记忆 | 占位 | 无 | — | — |
| /b/team | 团队管理 | 占位 | 无 | — | — |
| /b/account | 我的 | Preferences | 无 | — | — |
| /c/todos | 我的待办 | WorkHandoff | /api/v1/me/todos、/api/v1/me/works | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /c/matters | 我的事项 | WorkHandoff | /api/v1/me/todos、/api/v1/me/works | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /c/oa | OA 审批 | ApprovalWorkspace | /api/v2/workspaces/demo/oa/claims | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /c/review | 票据复核 | 占位 | 无 | — | — |
| /c/supplement | 补充材料 | WorkHandoff | /api/v1/me/todos、/api/v1/me/works | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /c/workspace | 工作区 | FolderPanel | /api/v1/me/folders | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /c/research | 深度研究 | 占位 | 无 | — | — |
| /c/history | 运行记录 | 占位 | 无 | — | — |
| /c/result | 处理结果 | 占位 | 无 | — | — |
| /c/memory | 长期记忆 | 占位 | 无 | — | — |
| /c/account | 我的 | Preferences | 无 | — | — |
| /mobile/todos | 我的待办 | WorkHandoff | /api/v1/me/todos、/api/v1/me/works | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /mobile/invoices | 发票台账 | 占位 | 无 | — | — |
| /mobile/library | 资料库 | 占位 | 无 | — | — |
| /mobile/matters | 我的事项 | WorkHandoff | /api/v1/me/todos、/api/v1/me/works | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /mobile/oa | OA 审批 | ApprovalWorkspace | /api/v2/workspaces/demo/oa/claims | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /mobile/process | 处理 | WorkHandoff | /api/v1/me/todos、/api/v1/me/works | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /mobile/original | 原件 | 占位 | 无 | — | — |
| /mobile/workspace | 工作区 | FolderPanel | /api/v1/me/folders | 1/1/1 (1/1) | 1/1/1 (1/1) |
| /mobile/research | 深度研究 | 占位 | 无 | — | — |
| /mobile/runs | 运行透视 | 占位 | 无 | — | — |
| /mobile/result | 处理结果 | 占位 | 无 | — | — |
| /mobile/memory | 长期记忆 | 占位 | 无 | — | — |
| /mobile/skills | 技能 | 占位 | 无 | — | — |
| /mobile/assistant | 助手 | SessionAssistant | 无 | — | — |
| /mobile/account | 我的 | Preferences | 无 | — | — |

- 注册 16/11/15，挂载 3/6/7，占位 13/5/8。按路径保留 W10 快照。后续接线应报告新内容，不能将占位数固化为目标。resolveEntry → Workspace 决定主内容。WorkHandoff 查两组个人资源，ApprovalWorkspace 按端分派审批视图，FolderPanel 读当前主体目录。
- Preferences 实际切换精简回答并重新加载，三端均能从浏览器读回。手机 SessionAssistant 未绑定会话时只提示先选择会话。其余读操作只证明浏览器请求和夹具响应，不证明持久写入或正式后端已经装配。
- AC-02 / TC-02、04。先展示团队合成申请，再清空角色访问 /b/team?role=finance。拒绝页无团队单、导航或业务请求。恢复 applicant 后重开 /c/todos 显示空待办。候选三次无泄露。

## U02 · 桌面窗口和断连

- Electron 使用隔离 userData，核对 getState 就绪及目录归属。逐一点击工作栏 Personal Agent、发票、工作区、处理历史、会话、深度研究、活动记录，配置栏模型、评测、提示词、技能、扩展、OpenViking。逐项检查 aria-current 与主区内容。扩展显示加载态，未据此认定加载完成。Personal Agent 和工作区存在旧“云端工作区”文案，交由桌面专项按已确认双模式复核。
- Ctrl+K 打开快捷指令。无组织身份时 OA 审批禁用，按 Esc 关闭。未执行企业操作。另用真实 ApprovalEntry 与受控 approvalQuery 在 Chrome 载入合成团队申请，断连后旧回执移除，重开快捷指令不可用，桥调用数不增加。openDesktop 拒绝已断开的目标。该反例属于组件测试，未冒充真实企业连接。
- 关闭自有窗口与监听，回收临时数据根。截图与运行日志在本机 `%TEMP%/flowmate-fm078/`。

## 验证与交接

- 基线执行 `bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts ./tests/desktop/desktop-navigation.integration.test.ts`，6 项通过。
- `bun --no-env-file run typecheck`、`bun --no-env-file run build:desktop`、`bun --no-env-file run --cwd apps/web build` 通过。Vite 有大于 500 kB 的块提示，性能留给 W16 实测。
- `node --import tsx scripts/verification/doctor.ts desktop` 及 static 均 clean。
- 基线命令追加两份新增测试和 `./tests/verification/isolation-doctor.integration.test.ts`，13 项通过。两份新测试再独立复跑两轮，各 2 项通过。脚本在临时目录构建，结果写入 candidate1～3.log。
- OCR 默认过滤两份测试文件，已逐份检查测试边界。未执行远程 CI。交给 #222 核对 G17，不代表四端正式交付。
