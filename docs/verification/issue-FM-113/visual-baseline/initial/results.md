# FM-113 四端视觉基准验收

2026-12-28 · Flowmate v2.2.8 · W12-V0 · VG0 未通过 · 不解锁编码。

本地分支 codex/fm-094-desktop-invoice-trace。基线 b5eedaa，包含已有 #236 未提交的界面修改。

## 证据范围

Chrome 实际打开线上四端 53 个入口及双主题。抽取 50 个实际响应与本地文件直接比较，内容一致。静态包在隔离域复测 626 组按钮与展开项，其中 576 组可见正文发生变化，50 组文字不变。文字比较不能证明业务成功。

Figma 通过已有权限的内置浏览器核对 53 个浅色主入口，深色实测 DT-01、B-14、C-01、M-15。正式画框和静态参考分别为 950 和 244 张。官方插件核对 22 个起点、9,996 条点击动作及结构可达性，未发现悬空目标。结构检查未覆盖全部网页播放行为。

当前 Electron 窗口使用隔离数据根，内容区域 1440 × 930 CSS px，DPR 1.5。Web 由本地源码独立构建，B/C 1440 × 930、手机 390 × 844，DPR 1。正式前端以隔离数据检查，并使用项目 Bun 服务和合成身份复查 42 条深链。25 个 Web 主入口和额外的 /b/team 显示占位。

## 逐页结果

| 页面 | 正式入口 | 观察与补验 | 复用候选 | 设计依据 |
|---|---|---|---|---|
| DT-01 新建对话 | Electron · 新建对话 | 布局有差异。静态侧栏“新建对话”打开含文件夹、名称和关联原件的浮层。Electron 侧栏点击后直接增加会话，工作台中央另有命名入口。首页缺复核晨报和证据卡，右栏仍写 Agent Copilot。 两个弹窗分别为 680 × 530 和 432 × 223 CSS px。工作台设置进入整页，未保留原型浮层。 | Welcome-BKT3PTGP.js、.welcome、.navitem | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-46) |
| DT-02 Personal Agent | Electron · Personal Agent | 布局有差异。静态页有本地模式、自托管模式、运行环境和恢复中心。正式应用此次打开后为云端工作区与 SSH 连接表单，主标题与 Docker 自托管说明冲突。已连接实例下的执行树、恢复和续传待验。 | View-JX2VB3GG.js、.pa-switch、.pa-box | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-68) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-69) |
| DT-03 OA 审批 | Electron · 快捷指令 → OA 审批（禁用） | 入口受限。静态页有审批统计和记录区，正式稿把财务核验与管理员分开。Electron 常驻菜单没有 OA，在快捷指令中可见但禁用。未获得组织会话，无法验证财务主视图及核验弹层。 | oa/style.css、oa/ui.js、.oa-row | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-110) |
| DT-04 发票 | Electron · 发票 | 布局有差异。正式页有导入、处理状态筛选和空表。未呈现静态批次金额、候选版本和复核导出区域。需要同批票据复验，不能把零数据判为后端缺失。 | invoice/widgets.js、.iv-launch | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-164) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-165) |
| DT-05 原件工作台 | Electron · 工作区 | 布局有差异。“原件工作台”在正式侧栏叫“工作区”。打开后先选发票和事项，当前为空。原件分页、关键字段定位和原票对照仍须用有票工作区验证。 | invoice/desk.js、.iv-paper、.iv-form | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-199) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-200) |
| DT-06 处理历史 | Electron · 处理历史 | 布局有差异。正式页提供发票选择、刷新和记录空态。静态页的结果版本与操作流水双入口在空态未见，历史版本回看、只读限制待验。 | View-3GGVM7DJ.js、.detail-scope | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-202) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-203) |
| DT-07 深度研究 | Electron · 深度研究 | 布局有差异。正式页显示新建研究及状态筛选。缺少同一已运行任务的来源、引文定位与中断恢复对照，无法验证报告布局。 | View-JT3E4UX3.js、.rs-quote、.rs-link | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-205) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-206) |
| DT-08 工作区 | Electron · 会话 | 布局有差异。正式导航“会话”承接目录与历史，“工作区”转向原件。当前为会话清单加详情，未在同一入口呈现参考稿的目录、当前会话、依据和记忆上下文。 | View-UHHLIXQR.js、.cabinet、.cabrow | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-218) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-219) |
| DT-09 模型 | Electron · 模型 | 布局有差异。正式页按普通模型和评测模型分组，首屏为添加、筛选和使用状态。参考稿的执行模型、评分模型和连接检测需要按用途对照，未发起真实供应商连接。 | View-5VGXEI2R.js、.provider-box | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-255) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-256) |
| DT-10 评测 | Electron · 评测 | 布局有差异。正式页从快速检查、新建评测和空评测集开始。静态报告概览、用例复盘、评分明细及回归门禁需在同一评测集下补验。 | View-B4BBAMLS.js、.score-caption | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-266) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-267) |
| DT-11 提示词 | Electron · 提示词 | 布局有差异。正式首屏进入提示词优化器，显示原提示词、优化结果与模型配置。参考页优先显示业务指令、版本选择和差异。已有业务指令入口需保留。 | View-YVJI2HNN.js、.feature-field | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-283) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-284) |
| DT-12 技能 | Electron · 技能 | 布局有差异。正式首屏显示技能状态、搜索和启停筛选。参考的技能契约、示例、试用与作用域应在对应详情中核查，不应将静态技能数量当作真实数据。 “更多”实际展开“恢复资源设置”。 | .feature-row、.feature-field、View-D2GTKYEY.js | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-294) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-295) |
| DT-13 扩展 | Electron · 扩展 | 布局有差异。正式首屏为扩展清单和会话扩展状态。参考稿的依赖缺失、运行中实例和释放确认尚无同状态证据。 “更多”实际展开“清除扩展选择”。 | View-NKVSDEEH.js、.feature-link | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-303) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-304) |
| DT-14 长期记忆 | Electron · OpenViking | 布局有差异。静态与 Figma 主入口为长期记忆。正式侧栏为 OpenViking，首屏要求管理身份文件。普通用户偏好、召回暂停、来源和遗忘的主路径没有在此出现。 另从设置 → 长期记忆实际打开了连接与策略、记忆库和待确认操作，仍见“已连接的云端工作区”。 | View-OF6ADPCW.js、.act-line | [浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-318) · [深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-319) |
| B-01 工作台 | /b/home | 占位页。缺少团队复核概览、批次金额、待补件和候选交付入口。静态总额与可交付金额分栏，不能合并。 | View-BP3CVT3U.js、.business199 | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-46) |
| B-02 资料库 | /b/library | 占位页。缺少资料登记、文件列表、原件与解析版本预览，以及从材料返回原事项的入口。 | View-VUHTRYGT.js、.feature-field | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-64) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-65) |
| B-03 发票台账 | /b/invoices | 占位页。缺少批次金额、状态筛选、检索、逐票表格和候选复核。 | invoice/widgets.js、invoice/desk.js | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-69) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-70) |
| B-04 批量事项 | /b/work | 占位页。缺少批次进度、逐票处置、指派与撤权入口。保留已批准的事项指派范围。 | View-JX2VB3GG.js、.pa-box | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-94) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-95) |
| B-05 OA 审批 | /b/oa | 部分界面可见。正式团队审批有刷新、平台筛选、异常队列和空态。静态的状态计数、记录卡和核验入口未在空数据下对齐。真实财务权限和回执另验。 | oa/style.css、.oa-content、.oa-row | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-128) |
| B-06 深度研究 | /b/research | 占位页。缺少研究计划、进度、报告、来源摘录和撤权反馈。 | View-JT3E4UX3.js、.rs-line | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-182) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-183) |
| B-07 工作区 | /b/workspace | 部分界面可见。正式页可见我的文件夹及新建操作，未选会话。静态有目录计数、消息与证据联动。需用授权会话补验历史和返回位置。 | View-UHHLIXQR.js、.cabinet、.record-name | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-195) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-196) |
| B-08 运行透视 | /b/runs | 占位页。缺少运行时间线、工具步骤、原会话及结果追踪入口。 | View-34LJBJ3J.js、Controls-AQKLSPEH.js | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-226) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-227) |
| B-09 模型 | /b/models | 占位页。缺少模型目录、用途分组、连接检测及失败保留原配置反馈。 | View-5VGXEI2R.js、.provider-box | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-231) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-232) |
| B-10 评测 | /b/evaluation | 占位页。缺少评测结果、用例复盘、证据评分和审核导出入口。 | View-B4BBAMLS.js、.score-caption | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-242) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-243) |
| B-11 提示词 | /b/prompts | 占位页。缺少业务指令、版本对比、预览和保存状态。 | View-YVJI2HNN.js、.feature-field | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-259) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-260) |
| B-12 技能 | /b/skills | 占位页。缺少技能列表、契约、状态筛选和试用入口。 | .feature-row、View-D2GTKYEY.js | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-270) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-271) |
| B-13 扩展 | /b/extensions | 占位页。缺少扩展信息、启用状态、实例和依赖提示。 | View-NKVSDEEH.js、.feature-link | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-279) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-280) |
| B-14 长期记忆 | /b/memory | 占位页。缺少记忆来源、检索、暂停及遗忘入口。 | View-OF6ADPCW.js、.act-line | [浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-294) · [深色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-295) |
| C-01 我的待办 | /c/todos | 部分界面可见。正式页复用待办清单，显示 0 条和重新加载。静态首项直达补件与原票，正式稿还有待补料、待核对、待修订三个计数。 | Start-OKMRJWUD.js、.focus199 | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-38) |
| C-02 我的事项 | /c/matters | 部分界面可见。与待办页共用空列表。参考页有事项状态筛选、持续进度和回执入口，未在同一事项下验证。 | oa/style.css、.oa-row、.oa-box | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-56) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-57) |
| C-03 OA 审批 | /c/oa | 部分界面可见。正式页只见本人申请空态。目标需有本人申请列表、修订及查回路径，不能照搬演示代批按钮。 | oa/style.css、.oa-rows、.oa-box | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-60) |
| C-04 票据复核 | /c/review | 占位页。缺少票据选择、原票、字段校验、候选差异与确认入口。 | invoice/desk.js、Review-O5SB4XCW.js | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-124) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-125) |
| C-05 补充材料 | /c/supplement | 部分界面可见。无待办时只见通用清单，未直达 A-001 补充说明和提交预览。需从有指派的票项验证补料、取消和回查。 | View-BAL7TDX7.js、.feature-field | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-147) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-148) |
| C-06 工作区 | /c/workspace | 部分界面可见。存在目录空态和新建文件夹。静态有个人目录及历史会话，需补验选中、重命名和原会话返回。 | View-UHHLIXQR.js、.cabrow | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-156) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-157) |
| C-07 深度研究 | /c/research | 占位页。缺少个人研究列表、计划、来源和报告复核。 | View-JT3E4UX3.js、.rs-quote | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-187) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-188) |
| C-08 运行记录 | /c/history | 占位页。缺少本人处理进度、工具步骤、失败原因与只读回看。 | View-34LJBJ3J.js、Controls-AQKLSPEH.js | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-200) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-201) |
| C-09 处理结果 | /c/result | 占位页。缺少结果列表、交付版本、补料回执和授权下载。 | View-CODCLCVR.js、Review-O5SB4XCW.js | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-205) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-206) |
| C-10 长期记忆 | /c/memory | 占位页。缺少个人记忆、文件夹作用域、暂停及遗忘交互。 | View-OF6ADPCW.js、.act-line | [浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-208) · [深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-209) |
| M-01 待办 | /mobile/todos | 部分界面可见。仅展示“我的待办”清单和重新加载。参考有待办重点卡、补件与原件快捷操作。底栏用长标签，顶部全部功能移到右边。 | Start-5RMTBKX5.js、.phone199、.pa-entry | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-49) |
| M-02 发票台账 | /mobile/invoices | 占位页。缺少移动票据统计、状态筛选和单票卡片。 | invoice/widgets.js、.iv-launch | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-53) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-54) |
| M-03 资料库 | /mobile/library | 占位页。缺少文件列表、资料处理状态、触控预览和返回。 | View-VUHTRYGT.js、.feature-field | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-56) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-57) |
| M-04 我的事项 | /mobile/matters | 部分界面可见。与待办共用空列表。参考的票组、当前进度、补件状态及回执待用有数据的事项复验。 | .pa-entry、.pa-box | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-61) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-62) |
| M-05 OA 审批 | /mobile/oa | 部分界面可见。仅见申请空态。原型有本人修订、预览及状态查回，未验证有单情况下的键盘遮挡、返回和重复提交。 | oa/style.css、.oa-row、.oar-modal | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-65) |
| M-06 处理 | /mobile/process | 部分界面可见。正式页进入通用待办清单。参考从票据选择进入单页办理，未见三项金额、核对和预览的首屏结构。 | invoice/desk.js、.iv-form | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-129) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-130) |
| M-07 原件 | /mobile/original | 占位页。缺少票据选择、单页原件、定位与回到办理页的入口。 | invoice/desk.js、.iv-paper | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-160) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-161) |
| M-08 工作区 | /mobile/workspace | 部分界面可见。存在文件夹空态。需验证有目录时点选会话进入助手、关闭后恢复选择及滚动位置。 | View-UHHLIXQR.js、.cabrow | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-163) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-164) |
| M-09 深度研究 | /mobile/research | 占位页。缺少随身研究进度、计划确认、报告和来源卡。 | View-JT3E4UX3.js、.rs-link | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-194) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-195) |
| M-10 运行透视 | /mobile/runs | 占位页。缺少触控时间线、步骤明细、工具和回执来源。 | View-34LJBJ3J.js、Controls-AQKLSPEH.js | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-207) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-208) |
| M-11 结果 | /mobile/result | 占位页。缺少领取结果、交付状态、补件记录和结果详情。底栏显示“处理结果”。 | View-CODCLCVR.js、.mobilemain | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-212) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-213) |
| M-12 长期记忆 | /mobile/memory | 占位页。缺少个人记忆与绑定目录、召回状态和授权操作。 | View-OF6ADPCW.js、.act-line | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-215) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-216) |
| M-13 技能 | /mobile/skills | 占位页。缺少技能目录、示例、契约详情和试用状态。 | View-D2GTKYEY.js、.contract | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-230) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-231) |
| M-14 助手 | /mobile/assistant | 部分界面可见。正式入口提示先从工作区打开会话。参考可见消息、原件依据和输入区。未选会话时需要保留权限约束，再验有会话路径。 | .assistant-pane、.memorychat、.msg | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-240) |
| M-15 我的 | /mobile/account | 部分界面可见。正式页有跟随系统、浅深模式和精简回答。静态为个人功能集合，Figma 还包含记忆授权、访问范围和临时偏好反馈。 | .mobilemain、.commands、底部导航 | [浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242) · [深色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-243) |

## 静态资源与源码归属

优先提取 assets/site.css 内 .desktop、.web、.dark 的变量与 .shell、.left、.right、.navitem、.commands、.mobilemain。保留 723/724 与 1199/1200 断点、减弱动效和高对比度规则。将样式限定在终端内，避免全局重置互相污染。

审批复用 assets/oa/style.css 内 .oa、.oa-content、.oa-hero、.oa-row 和容器查询。invoice/widgets.js 与 invoice/desk.js 提供上传区、原件、金额和字段版式。oa/ui.js 只提取展示结构和图标，保留正式申请人与财务的权限差异。

四端入口的 HTML 都加载 site.css、oa/style.css 和 main.js。Welcome、Start、View 等 JavaScript 是已构建资源，按页面追溯布局和交互。不要将整包、演示用户、模拟平台、回放数据、浏览器存储及审批结果直接引入产品。

B、C 与移动共用正式 Web 工程。现有 apps/web/src/layout/workspace.tsx 第 65、87、90 行分别控制通用待办、审批与未接入页。存在路由和标题不能证明已经挂载业务页。/b/account 和 /c/account 为偏好，/b/team 仍为占位，独立于 53 个主入口。

## 限制与停止条件

静态整页布局与业务画框的结构差异涉及全部 53 页。建议按静态站还原各页布局，在同一布局中承载 Figma 规定的业务状态、角色和返回路径。剔除演示工具栏，保留获准的正式偏好和现有功能。不能用统一卡片模板替换台账、编辑器或原件视图。

本次覆盖 53 个主入口和两套主题的产品或受限状态。桌面 OA 仅见禁用入口，不能判定授权后的页面。现有产品没有同一套 414 条静态样例，未做业务数据不一致情况下的像素判定。

全量画框和点击目标完成结构核验。未逐项播放所有分支。原型中的 9,996 条动作全部采用点击触发。悬停、键盘、焦点、拖动、滚动回位、离线重试和软键盘不能仅凭连线验收。移动端使用 Chrome 视口，未验实体设备。未进行真实企业写入、付款或远程 CI。

静态包 626 项子操作在隔离浏览器进行，按可见控件和同类状态归组。576 项正文发生变化，50 项文字未变。文字不变可能涉及焦点、样式、输入值等，不能推断失效。原有静态回放 10 项通过，原型结构与隔离检查 8 项通过。

全部 42 条正式 Web 路由验证直接加载、快捷指令或全部功能、Esc 关闭与焦点返回。空清单、身份拒绝、暂时离线使用隔离响应，项目 Bun 服务另以受控适配器复查 42 条路由。尚未核对真实企业数据、真实模型、全部子弹窗及每个断点。VG0 保持未通过，FM-114 与 #236 不自动启动。

## 核验文件

[页面明细](pages.csv) · [原型状态](states.csv) · [动作目标](interactions.csv) · [静态操作](static-controls.csv) · [真实 Web 路由](routes.csv) · [资源对应](responses.json)

[样式类清单](static-classes.json) · [连线核对](links-checked.json) · [静态回放](replay.log) · [结构验证](structure.log)

## 可复查的重点差异

| 比较项 | 原始依据 | 产品实测 |
|---|---|---|
| DT-01 侧栏 | 静态 x=12、宽 228、圆角 26 | x=0、宽 240、圆角 0 |
| DT-01 对话区 | 静态中栏宽 820 | 新建会话后的中栏宽 760，右栏宽 440 |
| DT-01 命名弹窗 | 静态 680 × 530，圆角 26 | 中央操作打开 432 × 223，圆角 16，侧栏直接新增会话 |
| B-01 业务区 | 静态显示团队复核概览、票面总额与可交付金额 | 标题、占位文字、个人设置。左栏和右栏已保留 228、368 的宽度 |
| C-05 补料 | 静态 A-001 可进入填写、预览和核对原件 | 未指派状态与我的待办共用清单，待有权限票项复验 |
| M-01 底栏 | Figma 左右各 10、宽 370、高 66、距底 10 | 宽 390、高 68、贴底，使用长标签 |

尺寸单位为 CSS px。静态站演示顶栏与 Figma 原型导航均不作为产品功能。38 个电脑端正式主画框共用宽 776 的概览、记录和工具区。15 个手机主画框共用宽 366 的三段布局。静态页存在多种业务布局，需保留逐页结构，不能直接套用同一模板。B-01 静态与正式画框分别展示 ¥0 与 ¥113 的可交付金额，必须统一样例状态后再做金额断言。

独立浏览器对 14 个业务起点显示访问受限，随后使用有权限的内置浏览器完成四份文件逐页导航。网页实测范围见状态表。其余节点仅结构核对。报告和截图交由用户本机查看，未上传私有设计图。
