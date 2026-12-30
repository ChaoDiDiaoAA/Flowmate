# FM-113 · 四端视觉基准复验

**VG0 未通过，保持研发暂停。**  2026-12-28 · Flowmate v2.2.8 · W12-V0 · 分支 codex/fm-094-desktop-invoice-trace · b5eedaa。仅更新验收资料。

本轮按修订后的四份 Figma 设计和线上静态站复验。53 个主入口的 106 组双主题画面对照已完成。5 个可复现的问题阻止签收。其余页面保留逐页观察结果，不作整体通过推断。

[逐页差异](pages.csv) · [视觉数据](visual-metrics.csv) · [网页操作](web-playback.csv) · [静态分支](static-controls.csv) · [待核控件](controls-to-check.csv) · [上轮原始记录](initial/results.md)

> [本机 HTML 全量对照](file:///C:/Users/yyc/.codex/visualizations/2026/12/22/01a29d8e-4209-73b1-a799-96bc684b48ae/FM-113/FM-113.html) 包含静态页面、Figma 截图和分区原图，仅限本机。截图不上传远程仓库。

## 一、复验结果

| 终端 | 入口 | 双主题主画框 | 全部画框 | 正式浮层 | 动作 | 待核操作图层 |
|---|---:|---:|---:|---:|---:|---:|
| 桌面端 | 14 | 28 | 382 | 258 | 4001 | 210 |
| B 端 | 14 | 28 | 350 | 228 | 3831 | 214 |
| C 端 | 10 | 20 | 281 | 172 | 3009 | 126 |
| 移动端 | 15 | 30 | 329 | 184 | 2623 | 80 |
| 合计 | 53 | 106 | 1,342 | 842 | 13,464 | 630 |

22 个原型起点可达 1,342 张画框。去除 244 张演示参考后，1,098 张正式画框仍可从正式起点到达。未发现普通入口可进入独立管理员分区。366 条跨文件动作均有目标。80 个内部滚动目标均在所属画框内。正式主画框包含 9,626 个可见文字图层，未发现整页图像填充。

## 二、阻断签收的问题

| 页面 | 可复现现象 | 复验通过条件 |
|---|---|---|
| [DT-02 Personal Agent 深色可读性](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-69) | 静态站仍有灰白卡片，但 Figma 额外出现从近黑到白的强渐变，运行信息和“待办事项”标题难辨。中栏显著色差像素 85.16%。 | 统一深色容器与渐变，用同一视口复拍模式栏、统计区、任务标题和筛选区。 |
| [DT-09 模型配置不能展开](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-255) | 静态页可见模型标识、服务地址和协议。原型在浅色、深色下点击“展开”均无反应。连接检测另有成功弹窗。 | 给配置区绑定展开与收起。分别验证显示、编辑、取消和返回。 |
| [B-12 已停用筛选不生效](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-270) | 静态从 17 项缩至 10 项，原型仍高亮全部且首项为启用中的发票初审。 | 联动选中项和列表内容，检查清空筛选后能恢复全部。 |
| [C-06 切换归档无反馈](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-156) | 静态从 11 条切换为 0 条。网页原型仍选中进行中且显示原有会话。 | 补齐归档空态和非空态，验证返回进行中以及筛选范围。 |
| [M-05 原单查回后列表回退](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-76) | FM-232 v1 查回 DT-832，金额 ¥384，弹窗明确显示审批中。返回 24:64 列表，同一申请仍是结果未知。 | 更新对应行并保留原申请，返回后再打开，核对平台状态、原实例和发送次数。 |

桌面、企业、个人三端的 FM-232 查回成功弹层也只有关闭动作，需一并复验。仅移动端本轮实测了返回列表后的旧状态。M-05 的两条下方记录在浅色下滚动后均可点击。深色仍需单独点验。

## 三、存在目标但操作语义需要纠正的分支

| 页面 | 控件 | 原型落点 | 判定依据 |
|---|---|---|---|
| DT-06 | 操作流水 | 价税合计不一致 | 静态站打开 A-001 的操作流水。 |
| DT-11、B-11 | 指令版本 | 版本冲突 | 静态站先展示正常版本，冲突应单列。 |
| DT-13、B-13 | 扩展命令 | 释放此会话实例？ | 静态站展示命令清单。进入命令页不应直接跳到释放确认。 |
| B-04 | 恢复中心、助手配置、运行环境 | 原设备授权 | 三个入口共用同一授权目标，检查授权后的业务落点。 |
| DT-07、B-06、C-07、M-09 | 待规划、已中断、已完成的研究 | 确认研究计划 | 按研究标识和状态分别检查详情、恢复、报告。 |
| DT-08、B-07、C-06、M-08 | 月末复核、差旅报销目录 | 原始回答与来源 | 空目录不应打开另一目录的历史回答。 |

## 四、逐页双主题对照

百分比为内容区显著色差定位值，见第七节。点击数值可打开对应 Figma 画框。所有行均已核对截图和图层。未实际点击的目标按连线记录。

### 桌面端

| 页面 | 浅色 | 深色 | 视觉观察 | 交互与待验证项 |
|---|---:|---:|---|---|
| DT-01 新建对话 | [7.46%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45) | [12.30%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-46) | 财务任务卡与票据入口恢复。电子发票的蓝色勾选标记在原型中被简化，右侧消息换行不同。 | 检查创建会话能否带入所选 A-001 或 B-002，不要只核对弹窗尺寸。 |
| DT-02 Personal Agent | [6.67%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-68) | [51.59%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-69) | 深色中栏的模式选择、统计区和待办列表出现灰白块。“待办事项”标题与深色背景接近，运行摘要缺少静态弧线。 | 本地、自托管均指向执行位置弹窗。要对照切换后选中项、实例内容和返回状态。 |
| DT-03 OA 审批 | [5.85%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109) | [12.12%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-110) | 财务页移除了演示代批，摘要与记录结构变化有权限依据。查回完成后的状态保持仍需复核。 | 原单已找到仅关闭浮层，注意 FM-232 列表回显。 |
| DT-04 发票 | [4.38%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-164) | [8.67%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-165) | 金额卡与票据主表对应。统计卡边缘、顶部渐变和右栏表头底色有差异。 | 待补材料筛选打开 A-001 详情，未显示原位筛选。 |
| DT-05 原件工作台 | [3.64%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-199) | [7.85%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-200) | 原件选择卡保留双票与金额。页面标题区颜色和右栏证据底色不同。 | B-002 落到独立打印耗材原件，继续复核候选与原件切换。 |
| DT-06 处理历史 | [3.37%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-202) | [7.43%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-203) | 历史页保留两条记录。结果版本与流水使用相同目标。 | 操作流水错误进入价税合计不一致，静态页打开流水详情。 |
| DT-07 深度研究 | [4.72%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-205) | [8.97%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-206) | 研究清单下方多出折叠内容，状态筛选的箭头与参考页不同。 | 不同研究状态都落到确认计划，未区分待规划、已中断和已完成。 |
| DT-08 工作区 | [5.40%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-218) | [9.68%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-219) | 目录、记忆条和会话列表对应。正式稿移除身份切换有依据，筛选控件的外观与静态页不同。 | 已归档没有动作，空目录和有记录目录指向同一原始回答。 |
| DT-09 模型 | [3.44%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-255) | [7.62%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-256) | 模型卡片层级保留。配置区有展开提示但无法进入。 | 网页实测浅深色点击展开均不变，静态页展示模型标识、地址和协议设置。 |
| DT-10 评测 | [4.30%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-266) | [8.76%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-267) | 指标卡、九项评分列表保留。指标块的区隔和右侧表格底色不同。 | 结果概览指向评测运行中，核对已完成报告与运行态分支。 |
| DT-11 提示词 | [3.28%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-283) | [7.52%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-284) | 指令列表保留，编辑与对照按钮间距需复核。 | 指令版本直接进入版本冲突，缺普通版本列表入口。 |
| DT-12 技能 | [5.15%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-294) | [9.29%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-295) | 技能状态徽标和列表可辨认。状态筛选与具体技能行需分别验收。 | 已停用无动作，管理技能直接进入单项试用。 |
| DT-13 扩展 | [3.37%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-303) | [7.61%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-304) | 扩展卡和命令入口可见，工具栏下面的卡片底色与阴影不同。 | 扩展命令直接跳到释放实例确认，存在操作语义错误。 |
| DT-14 长期记忆 | [4.20%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-318) | [8.59%](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-319) | 记忆绑定和检索区保留。服务名称旁下拉标志弱化。 | 资源工作台指向召回已暂停，缺独立资源入口。 |

### B 端

| 页面 | 浅色 | 深色 | 视觉观察 | 交互与待验证项 |
|---|---:|---:|---|---|
| B-01 工作台 | [7.73%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45) | [6.97%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-46) | 环图比例与 ¥339 票面总额一致，统计卡的蓝色渐变弱化。复核前可交付 ¥0，复核后详情 ¥113 分属两个状态。 | 复核队列筛选打开票面而非过滤队列。复查复核后详情的返回路径。 |
| B-02 资料库 | [3.83%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-64) | [8.60%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-65) | 资料区缺少静态文件行下方的重命名与删除。需明确是否为正式权限裁剪。 | 资料处理、绑定资料无绑定，缺少有权限和无权限下的分支区别。 |
| B-03 发票台账 | [4.56%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-69) | [8.86%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-70) | 三项金额统计与列表对应。表头色阶、图标和渐变不同。 | 待补材料与待复核都打开票面，不能据此通过列表筛选。 |
| B-04 批量事项 | [6.86%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-94) | [5.13%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-95) | 运行概览装饰弧线与摘要底色缺失，运行模式操作区图标有差异。 | 运行环境、恢复中心与助手配置都指向原设备授权。 |
| B-05 OA 审批 | [5.79%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127) | [13.40%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-128) | 正式页保留核验原单，隐藏代批符合财务角色。摘要数量和平台操作条变化需与样例对齐。 | 原单已找到后只有关闭动作。复验财务核验回列表后的状态。 |
| B-06 深度研究 | [4.55%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-182) | [9.00%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-183) | 研究清单末尾出现额外说明，默认折叠状态与静态页不同。 | 已中断与已完成的研究也进入计划确认。 |
| B-07 工作区 | [5.10%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-195) | [9.44%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-196) | 目录切换收起，个人作用域与演示切人分开。搜索和来源筛选缺少相同控件反馈。 | 两个目录指向同一原始回答，已归档无对应动作。 |
| B-08 运行透视 | [3.54%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-226) | [7.84%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-227) | 时间线、工具耗时和底部详情区保留。右栏证据表的底色不同。 | 运行控制、分工与预算、请求追踪落到同一运行弹层，操作流水落到票据凭证。 |
| B-09 模型 | [3.44%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-231) | [7.58%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-232) | 企业模型分组与连接卡可见，配置面板仍为收起态。 | 展开无绑定，评测执行模型和评分模型直达已保存。 |
| B-10 评测 | [4.36%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-242) | [8.77%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-243) | 主统计卡数量一致，右侧表格层次有差异。 | 概览指向评测运行中，样本维护与用例复盘共用审核页。 |
| B-11 提示词 | [3.12%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-259) | [7.48%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-260) | 指令和版本按钮保留，层次与间距需细调。 | 指令版本直接跳转版本冲突，缺正常选择版本的分支。 |
| B-12 技能 | [5.02%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-270) | [9.34%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-271) | 技能卡数量及分类可见，筛选点击未按预期生效。 | 网页实测点击已停用仍选中全部，静态站由 17 项缩至 10 项。 |
| B-13 扩展 | [3.12%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-279) | [7.42%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-280) | 扩展与权限区域可见，命令入口的实际动作错误。 | 静态页有执行检查命令和清除选择，正式原型直接打开释放此会话实例。 |
| B-14 长期记忆 | [4.20%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-294) | [8.57%](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-295) | 记忆绑定、检索和同步区域可见。服务下拉指示与静态站不同。 | 服务与同步进入已授权的偏好，资源工作台进入召回已暂停。 |

### C 端

| 页面 | 浅色 | 深色 | 视觉观察 | 交互与待验证项 |
|---|---:|---:|---|---|
| C-01 我的待办 | [7.66%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37) | [6.62%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-38) | 补料主卡缺少右上角装饰弧线，步骤节点样式和进度线有偏差。 | A-001 进入专属说明，待补材料筛选同样打开说明。区分筛选与办理。 |
| C-02 我的事项 | [6.60%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-56) | [4.92%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-57) | 持续事项卡缺少静态渐变与背景弧线，摘要和工具栏有细微变化。 | 会话样例、刷新回执及事项筛选需按实际路径区分。 |
| C-03 OA 审批 | [5.67%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59) | [13.27%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-60) | 个人申请已移除代批，状态计数和行布局变化需依角色核对。 | 本人新申请到选择票据，原单已找到仅关闭浮层。需保留查回状态。 |
| C-04 票据复核 | [3.52%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-124) | [6.85%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-125) | 待核对票项与原件选择区域保留，上传卡和原件区的视觉分隔减弱。 | A-001 与 B-002 已分开。复核与导出直接到报告，需覆盖未通过时禁用。 |
| C-05 补充材料 | [3.03%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-147) | [7.17%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-148) | 补料说明、预览入口保留。右侧表头及分区底色有差异。 | A-001 填写、预览、查回分开。输入校验和撤权需另验。 |
| C-06 工作区 | [5.16%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-156) | [9.56%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-157) | 个人目录不提供演示身份切换。来源下拉标志及会话筛选反馈缺失。 | 网页实测已归档仍停在进行中，静态站从 11 条切换至 0 条。 |
| C-07 深度研究 | [4.43%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-187) | [8.86%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-188) | 列表末尾出现额外说明，折叠默认态不同。 | 研究卡三个不同状态都落到确认研究计划。 |
| C-08 运行记录 | [3.34%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-200) | [7.55%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-201) | 业务时间线与原件步骤对应，助手表格底色不同。 | 运行控制、分工与预算、请求追踪均指向活动记录。 |
| C-09 处理结果 | [3.12%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-205) | [7.24%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-206) | 单据与结果入口保留，已交付与待办需要不同状态示例。 | 结果评分无直接动作，结果与回执和复核导出共用报告。 |
| C-10 长期记忆 | [4.08%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-208) | [8.39%](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-209) | 目录及授权区域保留。服务下拉和检索提示有差异。 | 选择服务与同步都指向已授权的偏好。 |

### 移动端

| 页面 | 浅色 | 深色 | 视觉观察 | 交互与待验证项 |
|---|---:|---:|---|---|
| M-01 待办 | [11.52%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48) | [11.55%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-49) | 蓝色待办票卡缺两侧票孔和背景圆弧，三项快捷入口缺浅色底块。 | 现在补料进入 A-001。列表筛选应与原票办理分开。 |
| M-02 发票台账 | [5.17%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-53) | [5.42%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-54) | 上传、金额和票据卡保留，搜索与筛选入口的形态不同。 | 待复核打开 B-002 原件，未复现本页选中与列表过滤。 |
| M-03 资料库 | [5.42%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-56) | [7.74%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-57) | 文件行重命名、删除在正式稿不可见。需要与个人资料权限对应。 | 资料处理与绑定资料未接，避免将缺失解释为只读通过。 |
| M-04 我的事项 | [9.30%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-61) | [5.97%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-62) | 事项卡的渐变、细线纹理弱化，操作图标深浅不一。 | 快速办理到 A-001，筛选事项和按进度筛选缺少动作。 |
| M-05 OA 审批 | [5.57%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64) | [17.30%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-65) | OA 列表按本人角色移除代批。滚动后可打开底部两条记录。 | 网页实测 FM-232 查回审批中，回列表仍是结果未知，必须同步原单状态。 |
| M-06 处理 | [3.25%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-129) | [3.40%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-130) | 两张票据卡保持顺序。选择提示、正文及底栏基本一致。 | A-001 和 B-002 进入各自原件。需区分办理与仅查看原件。 |
| M-07 原件 | [3.18%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-160) | [3.32%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-161) | 原件选择卡与票面金额可见，留白接近。 | 原件与处理共用票面目标。核实原件分页、定位及返回。 |
| M-08 工作区 | [6.79%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-163) | [6.98%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-164) | 用户选择改为只读。来源下拉、软键盘所需空间及会话滚动尚需验证。 | 已归档和来源筛选无对应动作；目录点选进入原始回答。 |
| M-09 深度研究 | [6.10%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-194) | [6.57%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-195) | 研究条目下方的重命名与删除在深色下对比度不足，列表展开有差异。 | 各条研究共用确认计划，未区分续跑和查看报告。 |
| M-10 运行透视 | [4.45%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-207) | [4.68%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-208) | 步骤、耗时及票据标签保留，深色卡片分隔有差异。 | 运行控制、分工与预算及请求追踪共用活动记录。 |
| M-11 结果 | [3.47%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-212) | [3.82%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-213) | 结果卡与补件入口保留，报告和结果回执的视觉层级接近。 | 结果评分缺少动作。复核导出和结果回执进入同一报告。 |
| M-12 长期记忆 | [5.80%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-215) | [6.12%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-216) | 记忆绑定区和检索区保留，服务右侧下拉标识弱化。 | 选择服务与同步进入同一偏好窗口。 |
| M-13 技能 | [5.44%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-230) | [6.17%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-231) | 技能卡和分类区域保留，筛选标签及状态高亮仍需复验。 | 已停用未绑定，管理技能直达单项试用。 |
| M-14 助手 | [5.45%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239) | [6.33%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-240) | 助手输入区和原件依据可见。气泡宽度、问题换行及答复表头不同。 | 示例输入有变量动作。需确认关闭助手后返回原始来源及草稿。 |
| M-15 我的 | [2.53%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242) | [2.64%](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-243) | 批量事项改为我的事项，功能架构改为访问范围，符合个人入口与演示分离方向。 | 偏好、授权和我的事项有独立落点，权限应按个人账户验证。 |

## 五、弹窗、权限与异常

正式浮层均存在关闭、返回、导航或通过替换浮层离开的路径。桌面新建对话静态 DOM 取整 680 × 530，原型画框 680 × 530.4。手机菜单静态 DOM 取整 367 × 535，原型画框 366.6 × 535.1。PNG 向上取整会产生 1 像素差，不能直接视为布局偏移。

按标题和分区定位 86 张权限相关画框，并按异常词筛出 140 张候选。集合可能相交，不能作为异常总数。本次网页点验覆盖权限变化、断网、偏好存储受限、结果未知、回执查回和已撤回。

| 页面 | 网页端操作 | 结果 | 结论 |
|---|---|---|---|
| [DT-02 深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-69) | 打开 Personal Agent | 模式栏和任务列表呈灰白块，标题接近底色。不同于静态站原色阶。 | 不通过 |
| [DT-09 深色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-256) | 配置连接与思考强度 → 展开 | 原型仍为收起态。插件未查到动作。 | 不通过 |
| [DT-09 浅色](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-255) | 切换浅色 → 展开 → 连接检测 → 取消 | 浅色展开同样无反馈。连接检测可打开成功弹窗并取消。 | 部分通过 |
| [B-12 浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-270) | 技能 → 已停用 | 仍选中全部。静态筛选由 17 条变为 10 条。 | 不通过 |
| [B-12 浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-53) | 访问范围 → 权限变化 | 显示财务复核、设备已绑定和月末复核，随后清空受限工作区内容。 | 符合 |
| [B-01 浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-459) | 受限工作区 → 网络诊断 → 取消 | 显示离线和保留原操作，取消后回到受限工作区。 | 符合 |
| [B-01 浅色](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-59) | 受限工作区 → 访问详情 | 显示当前权限已失效、旧内容已隐藏。未验证真实撤权。 | 符合 |
| [C-06 浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-156) | 会话 → 已归档 | 仍选中进行中，静态页归档后记录从 11 变 0。 | 不通过 |
| [C-06 浅色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-39) | 个人偏好 → 存储受限 → 返回 → 关闭 | 显示仅本次有效，返回偏好后关闭回工作区。 | 符合 |
| [C-06 深色](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-157) | 浅色切到深色 | 保留工作区页面与当前目录。 | 符合 |
| [M-05 浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64) | 滚动审批列表，查看下半部分 | FM-232 与 FM-241 都能滚动到并点击。排除浅色裁切误报。 | 符合 |
| [M-05 浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-72) | 办公耗材采购 → 核对原操作 | 显示结果未知、¥384 和 FM-232 v1。 | 符合 |
| [M-05 浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-74) | 原操作暂未查到 → 重新查询 | 显示发送次数 1、操作仅查询。 | 符合 |
| [M-05 浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-76) | 查回成功 → 返回列表 | 弹层显示 DT-832、审批中、¥384，关闭后同一行仍是结果未知。 | 不通过 |
| [M-05 浅色](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-96) | 打开采购组样品快递费 | 显示 FM-241、DT-841、¥68 和已撤回，没有串到 FM-232。 | 符合 |

## 六、验收证据

[全量画框](states.csv) · [全部动作](interactions.csv) · [浮层](overlays.csv) · [权限和异常候选](roles-and-errors.csv) · [结构检查](links-checked.json) · [资源一致性](responses.json) · [静态回放](replay.log) · [隔离检查](structure-replay.log)

首次产品走查、42 条 Web 路由和当时的设计计数见 [首次验收](initial/results.md)。本轮未重新启动正式产品。原型与产品验收各自保留结论。静态源码与产品的差距见 [历史逐页映射](initial/pages.csv)。

## 七、方法、限制与停止条件

静态站为 https://flowmate.yycai.top/ 。以 v2.2.8 四端导航顺序采集。电脑端 1440 × 930、手机 390 × 844，Chrome DPR 1，浅色与深色各一轮。50 个线上响应与本地文件逐字节一致。每个入口、每个主题均在只读网络隔离的同版静态包回放一项代表操作。只操作合成数据。

官方插件重新读取四份设计文件和原型动作，导出 106 张主画框与 63 个正式分区。网页端用已有权限的会话点验高风险路径。权限、状态和异常词用于定位复查范围。没有将自动匹配、图层可达、节点导出、已配按钮或历史点验当作本轮网页全通过。

视觉对照保留原始截图，不缩放对齐、不改文案、不屏蔽业务区域。另列剔除顶部参考工具栏后的内容差异，电脑端剔除 48 行、移动端 41 行。逐像素取 RGB 三通道绝对差的最大值。达到 24 的像素比例仅用于定位明显变化，不能据此判定通过。角色裁剪、合成数据、字体抗锯齿和阴影都会影响比例。

106 组内容区复拍中，105 组无变化，B-03 浅色有 0.0093% 像素发生微小变化。全部复拍均无通道差达到 24 的像素。静态站与原型内容区的显著色差比例中位数 6.11%，范围 2.53% 至 51.59%。没有采用未校准的 0.5% 或 1 CSS px 作门禁。

控制流按文件键和节点号联合定位。检查普通起点与管理员起点、同主题目标、覆盖层替换及关闭路径、跨文件目标、内部滚动锚点。正式分区的 549 对浅深画框均有对应节点，按操作名称、动作类型及目标标题配对未发现单边缺项。相同的错误也可能同时存在于两个主题。

排除 53 张设计依据说明卡。842 张浮层按正式非全屏画框统计。检查可见文字框是否超出画框超过 1 px，以及两段文字边界同时相交超过 3 × 4 px 且超过较小文字框面积的 14%。没有命中该筛查规则。此检查不覆盖全部字形、浮层堆叠、键盘焦点及真机软键盘。

共 630 个可见且名称以“操作”开头的主画框图层没有直接绑定动作，父层和子层也未找到动作。涉及 49 个入口，含双主题、当前选项、文本输入容器及重复操作。此数是待核实图层数，不等于缺陷数。四端正式界面的所有已配置触发器均为点击，悬停、键盘、长按、拖动及真实输入未获完整证明。

原有 10 项静态回放和 8 项原型结构与隔离测试通过。其中原型结构测试读取 FM-079 历史样本，本次最新节点另做全量图检查。未操作真实企业、未送审、未付款、未执行远程 CI。正式客户端实现、真实身份及实体手机不属于本轮设计基准签收。

本轮未逐条手动执行全部 13,464 个动作。正式交付前应修正已确认问题，复验风险分支和未绑定控件，按相同视口重新取证。VG0 未通过，不启动 FM-114，不恢复 #236。

历史兼容文件 routes.csv、static-classes.json 和 structure.log 保留首次验收内容。本轮测试日志以 structure-replay.log 与 replay.log 为准。
