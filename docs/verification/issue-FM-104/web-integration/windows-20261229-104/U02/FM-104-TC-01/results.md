# U02 · 三个区域单构建验收

tests/web/route-coverage.integration.test.ts 在一次测试中只构建一次。三端隔离身份，逐条直达、刷新、检查主标题和业务控件。B 端 16 条、C 端 11 条、移动端 15 条。账户偏好和团队管理通过正式入口进入。角色受限入口先核对拒绝状态，再使用获授权身份读取配置、评测、扩展和指令。Chrome 移动设备模式用于触控验证。无登录或账号切换入口。

| 路径 | 页面 | 首次断言的控件或组件 |
|---|---|---|
| `/b/home` | 工作台 | `.business199 .qbill` |
| `/b/library` | 资料库 | `input[aria-label="搜索资料"]` |
| `/b/invoices` | 发票台账 | `input[aria-label="事项编号"]` |
| `/b/work` | 批量事项 | `input[aria-label="搜索事项号"]` |
| `/b/oa` | OA 审批 | `ApprovalWorkspace` |
| `/b/research` | 深度研究 | `input[aria-label="研究编号"]` |
| `/b/workspace` | 工作区 | `FolderPanel` |
| `/b/runs` | 运行透视 | `input[aria-label="筛选记录"]` |
| `/b/models` | 模型 | `.resources [role="alert"]` |
| `/b/evaluation` | 评测 | `.resources [role="alert"]` |
| `/b/prompts` | 提示词 | `.resources [role="alert"]` |
| `/b/skills` | 技能 | `[aria-label="搜索技能"]` |
| `/b/extensions` | 扩展 | `.resources [role="alert"]` |
| `/b/memory` | 长期记忆 | `.task-actions button` |
| `/b/team` | 团队管理 | `.task-summary button` |
| `/b/account` | 我的 | `Preferences` |
| `/c/todos` | 我的待办 | `WorkHandoff` |
| `/c/matters` | 我的事项 | `WorkHandoff` |
| `/c/oa` | OA 审批 | `ApprovalWorkspace` |
| `/c/review` | 票据复核 | `[aria-label="本人办理范围"]` |
| `/c/supplement` | 补充材料 | `WorkHandoff` |
| `/c/workspace` | 工作区 | `FolderPanel` |
| `/c/research` | 深度研究 | `input[aria-label="研究编号"]` |
| `/c/history` | 运行记录 | `input[aria-label="筛选记录"]` |
| `/c/result` | 处理结果 | `.task-actions button` |
| `/c/memory` | 长期记忆 | `.task-actions button` |
| `/c/account` | 我的 | `Preferences` |
| `/mobile/todos` | 我的待办 | `WorkHandoff` |
| `/mobile/invoices` | 发票台账 | `[aria-label="本人办理范围"]` |
| `/mobile/library` | 资料库 | `[aria-label="本人办理范围"]` |
| `/mobile/matters` | 我的事项 | `WorkHandoff` |
| `/mobile/oa` | OA 审批 | `ApprovalWorkspace` |
| `/mobile/process` | 处理 | `WorkHandoff` |
| `/mobile/original` | 原件 | `[aria-label="本人办理范围"]` |
| `/mobile/workspace` | 工作区 | `FolderPanel` |
| `/mobile/research` | 深度研究 | `input[aria-label="研究编号"]` |
| `/mobile/runs` | 运行透视 | `input[aria-label="筛选记录"]` |
| `/mobile/result` | 处理结果 | `.task-actions button` |
| `/mobile/memory` | 长期记忆 | `.task-actions button` |
| `/mobile/skills` | 技能 | `[aria-label="搜索技能"]` |
| `/mobile/assistant` | 助手 | `SessionAssistant` |
| `/mobile/account` | 我的 | `Preferences` |

手机从工作区进入助手再回原会话。C 端窄屏不生成无效的助手深链。参考站的演示写入与正式授权分别处理。
