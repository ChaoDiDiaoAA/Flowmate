# DEVELOP.md — Flowmate 开发总控与演进历程

> **开发范式**：Issue-Driven（任务图驱动） + Contract-First（契约优先） + pstack 双循环验证（Inner Loop 实机举证 + Outer Loop 验证地图演化）  
> **协同仓库**：[ChaoDiDiaoAA/Flowmate](https://github.com/ChaoDiDiaoAA/Flowmate) · v2.1.0  
> **架构总纲**：[ARCHITECTURE_AND_PLAN.md](ARCHITECTURE_AND_PLAN.md) ｜ **Goal 提示词**：未生成 ｜ **交互式 DAG**：[issue-dag.html](issue-dag.html)  
> **任务规格模板**：[Issue](C:/Users/yyc/.codex/instructions/github-issue-template.md) · [本地唯一规格](../issue/) ｜ **实施计划模板**：[PLAN.md](C:/Users/yyc/.codex/instructions/PLAN.md)。实施与测试合并在 [61 份独立计划](../plans/v2.1.0/) 中。不另建同任务 SPEC。  
> **技能库**：`C:/Users/yyc/.codex/plugins/cache/cursor-plugins/pstack/0.15.51/skills/` ｜ **项目验证 Skill**：`.agents/skills/verify-flowmate/SKILL.md` 待 01 建立 ｜ **证据目录**：`docs/verification/`，以下均为拟存位置  
> **交付门禁**：待合并提交的适用 CI 和人工审核均通过且单独授权后才可合入 main。  
> **当前状态**：v2.1.0 架构、61 份 Issue、总控与原任务图已经用户确认。本轮独立计划均为 Draft，未批准。当前可实施任务数为 0。

**从哪里读起。** 先看第五章的授权、依赖与证据，再从第二章进入规格。无任务前置的是 01 和 03。01 建立验证入口，03 独立复现老故障。当前只评审文档，不启动 W0。

## 一、并行 / 串行依赖编排图（DAG）

- **Serial-Gate** 控制共享契约、存储、业务决定、部署和集成。只阻断依赖其结果的任务和要求该结果的里程碑。
- **Parallel** 允许独立调查和隔离验证。代码默认串行写入，禁止额外 Worktree。一个目录不允许多名责任人抢改。
- **pstack Gate** 检查基线、失败反例、实机副作用和清理。缺证不得宣称通过。

**读图。** 01 即 FM-001。括号给出每项全部直接前置，实线只画相邻验证轮的真实依赖或里程碑汇合，虚线仅示意排位。跨轮依赖按节点括号和第二章核对，HTML 展示全部 118 条直接边。M 门禁覆盖该里程碑全部必要证据。W0–W8 是研发波次，W01–W12 是验收编号，W41 是样例事项。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  subgraph W0["W0 · 验证基线"]
    I1["01 隔离入口 验〔起〕"]:::verify
    I3["03 技能回归 验〔起〕"]:::verify
    I2["02 四端基线 验〔01〕"]:::verify
  end
  subgraph W1["W1 · 端与契约"]
    I4["04 Web选型 验〔01〕"]:::verify
    I12["12 材料实验 验〔01〕"]:::verify
    I5["05 共享界面 U〔02〕"]:::laneU
    I6["06 Web导航 U〔05〕"]:::laneU
    I7["07 桌面导航 D〔05〕"]:::laneD
    I8["08 登录成员 门〔04·06〕"]:::serial
    I9["09 统一受理 门〔08·07〕"]:::serial
    I10["10 对象授权 A〔09〕"]:::laneA
    I11["11 归属迁移 门〔09〕"]:::serial
  end
  subgraph W2["W2 · 双模式与存储"]
    I50["50 本地启动 验〔01〕"]:::verify
    I51["51 容器接线 门〔01〕"]:::serial
    I52["52 业务专库 门〔11·51〕"]:::serial
    I53["53 原生卷 验〔50·51〕"]:::verify
    I54["54 执行许可 门〔09·52·53〕"]:::serial
  end
  subgraph W3["W3 · 单票与待办"]
    I13["13 原件绑定 I〔10·11·12·52〕"]:::laneI
    I28["28 私有目录 S〔10·11〕"]:::laneS
    I14["14 证据定位 I〔13〕"]:::laneI
    I19["19 固定票组 B〔13·54〕"]:::laneB
    I15["15 单票候选 I〔14·03〕"]:::laneI
    I16["16 人工复核 门〔15〕"]:::serial
    I20["20 逐票调度 B〔19·15〕"]:::laneB
    I21["21 指派待办 B〔20〕"]:::laneB
    I22["22 补料回执 门〔21〕"]:::serial
  end
  subgraph W4["W4 · 批次与资源"]
    I18["18 台账汇总 F〔16〕"]:::laneF
    I26["26 逐票处置 门〔16·20〕"]:::serial
    I23["23 停止续跑 门〔22·54〕"]:::serial
    I25["25 设备审批 D〔19〕"]:::laneD
    I39["39 提示版本 P〔10〕"]:::laneP
    I40["40 技能试用 K〔03·10〕"]:::laneK
    I38["38 模型配置 C〔10〕"]:::laneC
    I41["41 扩展实例 门〔40〕"]:::serial
    I55["55 派发对账 门〔19·20·54〕"]:::serial
    I58["58 资源交接 P〔13·52〕"]:::laneP
    I17["17 结果领取 I〔16〕"]:::laneI
    I56["56 恢复中心 D〔07·23·54·55〕"]:::laneD
    I57["57 输入队列 Q〔55〕"]:::laneQ
    I24["24 原结果补投 C〔19·55·57〕"]:::laneC
    I27["27 批次联验 验〔17·18·23·24·25·26·56·58〕"]:::verify
  end
  subgraph W5["W5 · 会话与研究"]
    I29["29 会话目录 W〔28·13〕"]:::laneW
    I35["35 研究计划 R〔14〕"]:::laneR
    I30["30 跨页保持 W〔29〕"]:::laneW
    I42["42 子助手 K〔19·41〕"]:::laneK
    I43["43 运行时间线 E〔19·30〕"]:::laneE
    I31["31 历史回放 H〔30·14〕"]:::laneH
    I32["32 偏好确认 W〔30〕"]:::laneW
    I33["33 引擎隔离 W〔32〕"]:::laneW
    I36["36 采集恢复 R〔35〕"]:::laneR
    I34["34 删除清理 门〔33〕"]:::serial
    I37["37 报告引文 R〔36·31〕"]:::laneR
    I61["61 事项记忆 H〔19·33·52〕"]:::laneH
  end
  subgraph W6["W6 · 迁移与百票联验"]
    I59["59 存量迁移 验〔24·52·53·54〕"]:::verify
    I60["60 百票冷启动 验〔27·42·43·56·57·58·59·61〕"]:::verify
  end
  subgraph W7["W7 · 评测回归"]
    I44["44 评测委托 验〔10〕"]:::verify
    I48["48 工程检查 验〔06·07〕"]:::verify
    I45["45 评分分母 E〔38·44〕"]:::laneE
    I46["46 回归发布 门〔43·45〕"]:::serial
    I47["47 证据导出 X〔45〕"]:::laneX
  end
  subgraph W8["W8 · 全量收口"]
    I49["49 全量验收 验〔27·34·37·39·42·46·47·48·60〕"]:::verify
  end
  I1 --> I2
  I3 -.-> I2
  I2 --> M0["G0 · M0 基线"]:::verify
  M0 --> I4
  M0 --> I12
  I4 -.-> I5
  I12 -.-> I5
  I5 --> I6
  I5 --> I7
  I6 --> I8
  I7 -.-> I8
  I8 --> I9
  I9 --> I10
  I9 --> I11
  I10 -.-> I50
  I11 -.-> I51
  I50 -.-> I52
  I51 --> I53
  I52 --> I54
  I53 --> I54
  I54 -.-> I13
  I54 -.-> I28
  I13 --> I14
  I28 -.-> I19
  I14 --> I15
  I19 -.-> I15
  I15 --> I16
  I15 --> I20
  I16 -.-> I21
  I20 --> I21
  I21 --> I22
  I22 --> M1["G4 / G9 / G10 · M1 双模式"]:::verify
  M1 --> I18
  M1 --> I26
  I18 -.-> I23
  I26 -.-> I25
  I23 -.-> I39
  I25 -.-> I40
  I39 -.-> I38
  I40 --> I41
  I38 -.-> I55
  I41 -.-> I58
  I55 -.-> I17
  I58 -.-> I56
  I17 -.-> I57
  I56 -.-> I57
  I57 --> I24
  I24 --> I27
  I27 -.-> I29
  I27 -.-> I35
  I29 --> I30
  I35 -.-> I30
  I30 -.-> I42
  I30 --> I43
  I42 -.-> I31
  I43 -.-> I32
  I31 -.-> I33
  I32 -.-> I36
  I33 --> I34
  I36 --> I37
  I34 -.-> I61
  I37 -.-> I61
  I61 -.-> I59
  I59 --> I60
  I60 --> M2["G6 / G11 · M2 业务与冷启动"]:::verify
  M2 --> I44
  M2 --> I48
  I44 --> I45
  I48 -.-> I45
  I45 --> I46
  I45 --> I47
  I46 --> I49
  I47 --> I49
  I49 -.-> N["下一步 · 待确认"]:::next
  classDef serial fill:#fee2e2,stroke:#b91c1c,color:#172033,stroke-width:1.5px;
  classDef verify fill:#ede9fe,stroke:#7c3aed,color:#172033,stroke-width:1.5px;
  classDef laneA fill:#dbeafe,stroke:#2563eb,color:#172033,stroke-width:1.5px;
  classDef laneU fill:#cffafe,stroke:#0891b2,color:#172033,stroke-width:1.5px;
  classDef laneD fill:#dcfce7,stroke:#15803d,color:#172033,stroke-width:1.5px;
  classDef laneS fill:#c7d2fe,stroke:#4f46e5,color:#172033,stroke-width:1.5px;
  classDef laneI fill:#ccfbf1,stroke:#0f766e,color:#172033,stroke-width:1.5px;
  classDef laneB fill:#d1fae5,stroke:#047857,color:#172033,stroke-width:1.5px;
  classDef laneC fill:#e0f2fe,stroke:#0369a1,color:#172033,stroke-width:1.5px;
  classDef laneF fill:#ecfccb,stroke:#4d7c0f,color:#172033,stroke-width:1.5px;
  classDef laneW fill:#e0e7ff,stroke:#4338ca,color:#172033,stroke-width:1.5px;
  classDef laneH fill:#fae8ff,stroke:#a21caf,color:#172033,stroke-width:1.5px;
  classDef laneR fill:#fae8d4,stroke:#c2410c,color:#172033,stroke-width:1.5px;
  classDef laneP fill:#fce7f3,stroke:#be185d,color:#172033,stroke-width:1.5px;
  classDef laneK fill:#fef9c3,stroke:#a16207,color:#172033,stroke-width:1.5px;
  classDef laneE fill:#cfe8fc,stroke:#1e40af,color:#172033,stroke-width:1.5px;
  classDef laneX fill:#f3e8ff,stroke:#9333ea,color:#172033,stroke-width:1.5px;
  classDef laneQ fill:#cffafe,stroke:#0e7490,color:#172033,stroke-width:1.5px;
  classDef next fill:#fef3c7,stroke:#b45309,color:#172033,stroke-width:1.5px;
  style W0 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W1 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W2 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W3 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W4 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W5 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W6 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W7 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W8 fill:#ffffff,stroke:#94a3b8,color:#172033
```

**配色图例**：红色“门”为串行决定，紫色“验”为验证门禁，蓝色与绿色等模块色按泳道字母区分，琥珀色为待确认的后续 Wave。颜色只标主要职责。标“门”的节点可以和独立任务并行准备，最终写入及放行必须由指定责任人串行完成。

**分波表。** “＋”表示同轮隔离验证，“→”表示建议的资源使用顺序。每波按各自最后一个必要结果收口。数字上限以两个独立执行环境、两名独立负责角色和已批准的输入为条件。未落实隔离时退回单路。没有获批 PLAN 时可实施数为 0。

| Wave | 最大并行度 | 可并行任务 | 串行阻断点 / 解锁条件 |
|---|---:|---|---|
| W0 · M0 验证基线 | 2 | 01＋03 → 02 | 01 交出可清理环境后启动 02。03 的四例须复验，M0 明确已知失败及影响。 |
| W1 · M1 端与契约 | 2 | 04＋12 → 05 → 06＋07 → 08 → 09 → 10＋11 | M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。 |
| W2 · M1 双模式与存储 | 2 | 50＋51 → 52＋53 → 54 | 50 与 51 分离主机资源。52 另需 11，53 需 50、51。54 需两库与 09，查状态不触发执行。 |
| W3 · M1 单票与待办 | 2 | 13＋28 → 14＋19 → 15 → 16＋20 → 21 → 22 | 13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。 |
| W4 · M2 批次与资源 | 2 | 18＋26 → 23＋25 → 39＋40 → 38＋41 → 55＋58 → 17＋56 → 57 → 24 → 27 | M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 |
| W5 · M2 会话与研究 | 2 | 29＋35 → 30 → 42＋43 → 31＋32 → 33＋36 → 34＋37 → 61 | 29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 |
| W6 · M2 迁移与百票联验 | 1 | 59 → 60 | 59 先检查旧环境适用性。60 接受 27、42、43、56–59、61 与原绑定证据后完成 M2。 |
| W7 · M3 评测回归 | 2 | 44＋48 → 45 → 46＋47 | M2 通过。45 同时需要 38、44，46 另等 43。48 的工程检查独立出证。 |
| W8 · M3 全量收口 | 1 | 49 | 核对 27、34、37、39、42、46、47、48、60 的同版证据，缺一不得进入发布判定。 |

**排位依据。** 按已写出的规格逐条建立邻接表，检查 1830 个任务对。353 个独占路径无跨项同名及目录包含关系。现有 38 对候选未出现祖先冲突。串行试排需 61 轮。在每波只选单项或互认双项，以最少轮次再最少就绪等待求解，枚举 4501 个非空剩余任务集合，得到 39 轮、22 个双项轮。两套独立资源是排位假设，实际可用量取决于执行前核验，不代表工期和写入权限。W4、W5 可按真实前置交错，不能因排版强制等待无关任务。

**依赖与瓶颈。** 118 条直接边，918 对含传递关系，30 项有多个前置。最长链含 19 项，`01 → 02 → 05 → 06 → 08 → 09 → 11 → 52 → 13 → 14 → 15 → 20 → 21 → 22 → 23 → 56 → 27 → 60 → 49`。49 反查其余 60 项。以下模拟仅沿直接依赖做传递闭包，实际阶段还要检查门禁。

| 移除放行凭证 | 受影响后继数 | 仍能独立做的核对 |
|---|---:|---|
| FM-003 | 20 | 手动自举 01，保留已知技能失败 |
| FM-051 | 38 | 本地 50 的原库与无 Docker 测试 |
| FM-052 | 36 | 53 的隔离原生卷绑定检查 |
| FM-054 | 19 | 28 的私人目录契约 |
| FM-024 | 4 | 37 的研究报告交付 |
| FM-059 | 2 | 61 的记忆撤权 |
| FM-060 | 1 | 只读复核已有评测样本，不越过 M2 实机门禁 |

**泳道交接。** 每个字母对应一类责任，具体人员待独立计划落实。只有前置、角色、文件、运行实例和测试资源都独立时才配对。

| 泳道与责任角色 | 只读输入 → 独占成果 → 接收方 | 隔离资源与禁写点 |
|---|---|---|
| V 验证协调者 | 现有命令、样例 → 01、02 环境与夹具，27 联验，48 检查，49 总验 → 各波。60 汇合恢复证据。 | 独立进程、证据和测试副本。禁止为过验修改产品。 |
| A 接入与契约协调者 | 04 部署实验 → 08 主体、09 受理与入口、10 权限 → I、S、W | 两组织两客户端。禁止代写迁移。 |
| U 公共界面与 Web 负责人 | 静态站 → 05 组件与导出、06 路由 → D 和各业务视图 | 单独浏览器资料。禁止改桌面主进程。 |
| D 桌面与设备负责人 | 05 视图、19 事项 → 07 导航、25 单次授权 → 09、27。56 负责恢复中心。 | 专用 Electron 与测试窗口。禁止自行扩展 IPC 白名单。 |
| S 存储与目录负责人 | 09 契约、10 授权 → 11 归属迁移、28 私有目录 → 13、29。52 负责 PG 业务迁移序列。 | 每次试迁移复制旧库。目录模块不得另占迁移序号。 |
| I 发票负责人 | 12 接收实验 → 13–17 版本、证据、候选、决定、交付 → F、B | 独立材料根及导出目录。不改事项协调器。 |
| F 台账负责人 | 16 有效决定 → 18 可复算汇总 → 27 | 只读候选与接受记录，禁止回写票面。 |
| B 持续事项负责人 | 13 票据、15 候选、16 决定 → 19–23 调度与待办、26 处置 → 27 | 独立票组、待办和尝试。禁止替代人工接受。 |
| C 自托管结果与模型负责人 | 原生结果与 10 授权 → 24 补投、38 模型 → 27、45 | 独立投递记录和凭据。原运行不能切换新的默认模型。 |
| W 工作区与记忆负责人 | 28 目录 → 29、30 会话、32–34 偏好与清理 → 49 | 双用户、隔离的 Native 库及 OpenViking 空间。不改团队原件。 |
| H 历史与事项记忆负责人 | 14 原件、30 消息 → 31 回放证据 → 37。61 维护 Work 来源和权限。 | 只读历史快照，禁止重跑推理。 |
| R 研究负责人 | 14 证据、31 历史 → 35–37 计划、采集和引文 → 49 | 单独研究快照和搜索预算。不复用个人记忆库。 |
| P 提示词负责人 | 10 权限 → 39 已发布版本 → 49。58 负责版本资源续传。 | 隔离资源目录，不改运行中快照。 |
| K 技能与执行负责人 | 03 可选工具回归、10 权限 → 40–42 技能、扩展与委派 → 49 | 独立工具清单及设备预算，不改公共注册入口。 |
| E 活动与评测负责人 | 43 运行事实、44 隔离实验 → 45 评分、46 回归基准 → 49 | 评测根与生产库分离，不改线上结果。 |
| X 导出负责人 | 45 报告 → 47 脱敏导出与传输回执 → 49 | 专属沙箱和测试授权，禁止改评分与发布版本。 |
| L 本地宿主负责人 | 01 隔离根 → 50 本地启动修正 → 53、60 | 只用本地副本，Host 与 ServiceOwner 互斥。 |
| Z 部署与迁移负责人 | 51 三服务接线 → 52、53。59 旧实例退出 → 60 | 部署根 D:\docker\flowmate-pa，旧实例只能按切换批准转移一次写权。 |
| N 原生运行时负责人 | 50、51 → 53 绑定、原生检查点与写者 → 54、59 | 独占原卷和恢复检查。只读检查不得调用会写入的执行器。 |
| T 许可控制负责人 | 09、52、53 → 54 控制与原许可 → 19、23、55、56、59 | 本机控制器独占许可和 epoch。禁止共享运行中的测试实例。 |
| Q 派发与输入负责人 | 19、20、54 → 55 业务派发 → 57 输入队列 → 24 结果 | 不同原生库及工作区。队列控制不得修改结果投递。 |

**并行前检查。** 先区分只读调查、受控夹具、单写入者接线和实机联调。相同 Compose 项目、回环端口、PG 连接角色、测试工作区、活动卷、模型配额、设备、打包输出或设计节点不能同时变更。50 与 51 不共享根。52 和 53 只可分别用独立存储夹具，55 和 58 需要不同工作区。59 与 60 独占获准测试环境，顺序执行。任一前提缺失时退回单路。部署根固定为 `D:\docker\flowmate-pa`，本期不启用远端。模拟移除 06＋07 的独立构建输出后，两项拆开，复算由 39 轮变为 40 轮。

**共享写入与交接门禁。** G0–G8 保留原责任身份，新增 G9–G11 专门约束本机服务、许可与恢复。共享输入变更只重新核对受影响消费者，保留原始失败记录。

| 门禁与唯一收口人 | 输入、接线与通过证据 | 失败影响、恢复与解锁 |
|---|---|---|
| G0 · V 基线 | 01 自举、02 四端样本、03 四例。检查启动、探测、驱动、清理与失败重放。 | 基线不全不得验收 M0。恢复环境并重放失败样例。03 未修复时 15、40 保持阻塞。 |
| G1 · U 前端 | 05 独占根依赖、共享导出与主题。06 管 Web 注册，07 管桌面导航。实际构建两端并比对焦点、布局与失联状态。 | 不兼容时恢复已验证的组件边界。06、07 各自交接，不允许业务泳道抢改入口。 |
| G2 · A 契约 | 04 和 08 确定可信主体。09 收口 `apps/composition.ts`、`apps/host/dispatch.ts`、IPC、HTTP 与公共导出。双客户端重放只得一份回执。 | 主体或意图不一致先拒绝。复核原操作后解锁 10、11。后续模块只提交获准的领域接口，公共注册仍归 09 的协调者。 |
| G3 · S 存储 | 10 确认主体授权，11 独占本地迁移。13 还要 12、52，28 核对私有目录。 | 错配、丢失原始归属或旧修订写入成功时停止。恢复副本后复测。 |
| G4 · B 交接 | 16 决定、22 补件、28 目录各自出证。双主体双客户端验证无越权、错投和重复写入。 | 与 G9、G10 核对 M1。保存不能绕过执行门禁。停稳后显式继续。 |
| G5 · V 批次 | 23 停止、26 处置、56 恢复与 58 资源一并交付，27 对照 8 个直接前置。 | 处置未完或在途写入未收口时禁止结项。恢复原执行归属后复测。独立研究不必等待 27。 |
| G6 · V 四端 | 27、34、37、39、42、43、61 提交同版证据，另需 G11 冷启联验才可通过 M2。 | M2 所需实机证据不全时，受影响功能补测后再开放 M3。 |
| G7 · E 回归 | 44 隔离后，45 查分母，46 核对同版审核与回归，47 核对外发权限，48 独立核对适用作业。 | 旧样本、传输未知或零作业不得放行 49。按原执行号回查并复跑受影响检查。 |
| G8 · V 总验 | 49 汇合九个直接前置及各 Wave 外环结果。 | 缺证保持 Blocked。即使通过也须单独确认合并、发布和下一阶段授权。 |
| G9 · Z 本地与部署 | 核验 50 无 Docker、51 本机三服务与无公网入口、52 PG 回滚、53 原卷互斥及格式。 | 缺引擎只阻塞对应实机项目，禁用替代空卷。恢复原身份后准许 54。 |
| G10 · T 执行许可 | 54 在 M1 核对 OFF、enable 和选择。M2 再检查 55 的旧租约、57 的控制回查及 24 同结果补投。 | 旧代次、身份错误或未知效果拦截外发。只有第一段通过才放行 19，第二段供 27、60。 |
| G11 · V 切换与恢复 | 59 证明旧写者退出或确认无迁移。60 独占隔离机，核对百票和 40 项专项验收。 | 旧实例不可达时不得当作无数据。未决外发、重复写入或缺卷阻止 M2 通过。 |

## 二、总体任务追踪总表（Issue / SPEC 映射）

表中简称链接到完整规格。第一节限定目标与非目标，第二节给出技术方案，第三节是实机验收契约。写入列显示代表性路径末两段及完整清单大小，独占范围以链接内“独占修改边界”逐项核对。未列入的文件只读，拟新增路径须在对应原型与 PLAN 获批后核实。每行对应一个主 Wave，兄弟列保留全部互认候选，不等于同时启动。

| Wave | 任务 / 规格链接 | 执行属性 | 模块 / 写入范围 | 前置依赖 | 并行兄弟 | 核心验收 | 状态 / PR / 证据 |
|---|---|---|---|---|---|---|---|
| W0 | [FM-001 隔离入口](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) | V · pstack Gate | `verify-flowmate/SKILL.md` 等 6 项 | 无 | 03 | 第二次清理后无遗留进程，已有文件不变。 | 计划待批 / 无 / 待验 |
| W0 | [FM-003 技能回归](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) | K · pstack Gate | `skill-hub/capability-map.ts` 等 6 项 | 无 | 01、02 | available、missing、empty、error 均回归，四者分别查工具授权和真实返回。 | 基线失败 / 无 / 待验 |
| W0 | [FM-002 四端基线](../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) | V · pstack Gate | `support/finance-scenarios.ts` 等 3 项 | 01 | 03 | 49 个入口各有终端标识，97 个样例可独立定位。 | 待前置 / 无 / 待验 |
| W1 | [FM-004 Web选型](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) | A · pstack Gate | `experiments/web-authority.integration.test.ts` 等 2 项 | 01 | 12 | 两组实验都保留原数据与拒绝数，未达标就不推荐。 | 待前置 / 无 / 待验 |
| W1 | [FM-012 材料实验](../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47) | I · pstack Gate | `experiments/material-intake.integration.test.ts` 等 2 项 | 01 | 04、05、08、09 | 两份同名原件可按 ID 追到各自版本，失败材料不进入候选集合。 | 待前置 / 无 / 待验 |
| W1 | [FM-005 共享界面](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) | U · Parallel | `package.json` 等 11 项 | 02 | 12 | 替换业务对象再渲染，旧草稿不串用，外层文档不横滚。 | 待前置 / 无 / 待验 |
| W1 | [FM-006 Web导航](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) | U · Parallel | `web/package.json` 等 8 项 | 05 | 07 | 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。 | 待前置 / 无 / 待验 |
| W1 | [FM-007 桌面导航](../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) | D · Parallel | `src/app.tsx` 等 8 项 | 05 | 06 | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。 | 待前置 / 无 / 待验 |
| W1 | [FM-008 登录成员](../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) | A · Serial-Gate | `src/auth` 等 5 项 | 04、06 | 12 | 伪造身份、过期和跨组织请求无法读取受限资料。 | 待前置 / 无 / 待验 |
| W1 | [FM-009 统一受理](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) | A · Serial-Gate | `apps/composition.ts` 等 15 项 | 08、07 | 12 | 同一意图只有一笔回执，旧连接不触发新提交。 | 待前置 / 无 / 待验 |
| W1 | [FM-010 对象授权](../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) | A · Parallel | `src/access` 等 6 项 | 09 | 11 | 相同票号在不同主体下只返回获准字段。 | 待前置 / 无 / 待验 |
| W1 | [FM-011 归属迁移](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) | S · Serial-Gate | `storage/bootstrap.ts` 等 6 项 | 09 | 10 | 合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。 | 待前置 / 无 / 待验 |
| W2 | [FM-050 本地启动](../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) | L · pstack Gate | `apps/local-durable-runtime.ts` 等 3 项 | 01 | 51 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 | 待前置 / 无 / 待验 |
| W2 | [FM-051 容器接线](../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) | Z · Serial-Gate | `deploy/self-hosted` 等 4 项 | 01 | 50 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 | 待前置 / 无 / 待验 |
| W2 | [FM-052 业务专库](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) | S · Serial-Gate | `storage/self-hosted` 等 3 项 | 11、51 | 53 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 | 待前置 / 无 / 待验 |
| W2 | [FM-053 原生卷](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) | N · pstack Gate | `apps/cloud-runtime-storage.ts` 等 3 项 | 50、51 | 52 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 | 待前置 / 无 / 待验 |
| W2 | [FM-054 执行许可](../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) | T · Serial-Gate | `src/pa-control.ts` 等 4 项 | 09、52、53 | 无 | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。 | 待前置 / 无 / 待验 |
| W3 | [FM-013 原件绑定](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) | I · Parallel | `src/documents.ts` 等 9 项 | 10、11、12、52 | 28 | 同名两版均在，失败项可定位且不会污染可处理集合。 | 待前置 / 无 / 待验 |
| W3 | [FM-028 私有目录](../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) | S · Parallel | `src/workspace.tsx` 等 8 项 | 10、11 | 13、15、21、22 | 改名保持 ID，跨组织无结果，空名或超长输入不写入。 | 待前置 / 无 / 待验 |
| W3 | [FM-014 证据定位](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) | I · Parallel | `src/invoice-evidence.ts` 等 6 项 | 13 | 19 | 同一引用切换页面后位置不变，失权后原文不可见。 | 待前置 / 无 / 待验 |
| W3 | [FM-019 固定票组](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) | B · Parallel | `personal-agent/invoice-work.ts` 等 8 项 | 13、54 | 14 | 重复创建只返回原 Work，历史材料集合不扩大。 | 待前置 / 无 / 待验 |
| W3 | [FM-015 单票候选](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) | I · Parallel | `tools/save_invoice_candidate.ts` 等 6 项 | 14、03 | 28 | 缺税号保持未知，金额能复算，保存成功才出现候选 ID。 | 待前置 / 无 / 待验 |
| W3 | [FM-016 人工复核](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) | I · Serial-Gate | `invoice-edit/service.ts` 等 6 项 | 15 | 20 | 陈旧决定零写入，同一保存请求仅增加一个版本。 | 待前置 / 无 / 待验 |
| W3 | [FM-020 逐票调度](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) | B · Parallel | `apps/personal-agent.ts` 等 7 项 | 19、15 | 16 | 一个待办、一张独立候选，失败条目不阻塞另一票。 | 待前置 / 无 / 待验 |
| W3 | [FM-021 指派待办](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) | B · Parallel | `src/assignments` 等 6 项 | 20 | 28 | 更换办理人后原用户列表、直达与写入均失效。 | 待前置 / 无 / 待验 |
| W3 | [FM-022 补料回执](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) | B · Serial-Gate | `src/supplement` 等 6 项 | 21 | 28 | 模拟丢响应后仍只有一条说明，另一浏览器能查回。 | 待前置 / 无 / 待验 |
| W4 | [FM-018 台账汇总](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) | F · Parallel | `jobs/invoice-ledger.ts` 等 5 项 | 16 | 17、26 | 339 元票面不因接受变化，交付额随有效资格变化。 | 待前置 / 无 / 待验 |
| W4 | [FM-026 逐票处置](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) | B · Serial-Gate | `personal-agent/repository.ts` 等 6 项 | 16、20 | 18 | 错绑无写入，拒绝候选和未收口写入均不能提前结项。 | 待前置 / 无 / 待验 |
| W4 | [FM-023 停止续跑](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) | B · Serial-Gate | `personal-agent/attempts.ts` 等 7 项 | 22、54 | 17、25 | 过期继续失败，取消后旧回执仍可查。 | 待前置 / 无 / 待验 |
| W4 | [FM-025 设备审批](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) | D · Parallel | `personal-agent/approval-wait.ts` 等 7 项 | 19 | 23、24、57 | 旧回执重放、错误设备或无桌面审批均零执行。 | 待前置 / 无 / 待验 |
| W4 | [FM-039 提示版本](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) | P · Parallel | `src/prompt-templates.ts` 等 6 项 | 10 | 38、40 | 并发发布只有匹配修订号的命令有效，旧运行可重放。 | 待前置 / 无 / 待验 |
| W4 | [FM-040 技能试用](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) | K · Parallel | `src/skills.tsx` 等 7 项 | 03、10 | 39 | 17 个 ID 均有真实映射或明确缺口，缺口未解决不得验收。 | 待前置 / 无 / 待验 |
| W4 | [FM-038 模型配置](../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) | C · Parallel | `configuration/service.ts` 等 6 项 | 10 | 30、39、41 | 变更后新请求生效，旧运行与另两种用途不被连带修改。 | 待前置 / 无 / 待验 |
| W4 | [FM-041 扩展实例](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) | K · Serial-Gate | `extensions/service.ts` 等 6 项 | 40 | 38 | 依赖检查可复现，未确认停止的实例不会提前消失。 | 待前置 / 无 / 待验 |
| W4 | [FM-055 派发对账](../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) | Q · Serial-Gate | `self-hosted/dispatch` 等 4 项 | 19、20、54 | 58 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | 待前置 / 无 / 待验 |
| W4 | [FM-058 资源交接](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) | P · Parallel | `apps/cloud-resource-upload.ts` 等 3 项 | 13、52 | 55 | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。 | 待前置 / 无 / 待验 |
| W4 | [FM-017 结果领取](../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52) | I · Parallel | `main/invoice-export.ts` 等 7 项 | 16 | 18、23、56 | 三种格式可读，拒绝未授权旧链接，内容没有其他用户资料。 | 待前置 / 无 / 待验 |
| W4 | [FM-056 恢复中心](../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) | D · Parallel | `src/pa-recovery` 等 2 项 | 07、23、54、55 | 17 | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。 | 待前置 / 无 / 待验 |
| W4 | [FM-057 输入队列](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) | Q · Parallel | `apps/cloud-queue-authority.ts` 等 4 项 | 55 | 25 | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。 | 待前置 / 无 / 待验 |
| W4 | [FM-024 原结果补投](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) | C · Parallel | `apps/cloud-native-result-receiver.ts` 等 4 项 | 19、55、57 | 25 | W47 投递失败后只补原结果，收据唯一。不得重新调用模型。 | 待前置 / 无 / 待验 |
| W4 | [FM-027 批次联验](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) | V · pstack Gate | `journeys/batch-handoff.e2e.test.ts` 等 2 项 | 17、18、23、24、25、26、56、58 | 37 | 三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。 | 待前置 / 无 / 待验 |
| W5 | [FM-029 会话目录](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) | W · Parallel | `sessions/service.ts` 等 8 项 | 28、13 | 35 | 取消不改变选中值，分支不覆盖原会话，归档不接受新输入。 | 待前置 / 无 / 待验 |
| W5 | [FM-035 研究计划](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) | R · Parallel | `research/workflow.ts` 等 6 项 | 14 | 29 | 未确认无外部采集，旧计划不能启动新一次研究。 | 待前置 / 无 / 待验 |
| W5 | [FM-030 跨页保持](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | W · Parallel | `sessions/input-ledger.ts` 等 8 项 | 29 | 38 | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。 | 待前置 / 无 / 待验 |
| W5 | [FM-042 子助手](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) | K · Parallel | `src/subagents.ts` 等 6 项 | 19、41 | 43 | 只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。 | 待前置 / 无 / 待验 |
| W5 | [FM-043 运行时间线](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) | E · Parallel | `personal-agent/timeline.ts` 等 7 项 | 19、30 | 42 | 重复事件不增加步骤，查询不发起执行，耗时可核对。 | 待前置 / 无 / 待验 |
| W5 | [FM-031 历史回放](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | H · Parallel | `memory/history.ts` 等 9 项 | 30、14 | 32 | 旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。 | 待前置 / 无 / 待验 |
| W5 | [FM-032 偏好确认](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) | W · Parallel | `src/memory.tsx` 等 6 项 | 30 | 31 | 同目录新会话只能得到获准偏好，检查点和原文不跨会话。 | 待前置 / 无 / 待验 |
| W5 | [FM-033 引擎隔离](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) | W · Parallel | `openviking/runtime.ts` 等 8 项 | 32 | 36 | 在撤权与断线窗口内无越权注入、无全局回退。 | 待前置 / 无 / 待验 |
| W5 | [FM-036 采集恢复](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) | R · Parallel | `research/read-tools.ts` 等 6 项 | 35 | 33 | 中断恢复无重复副作用，越权与过期调用零新证据。 | 待前置 / 无 / 待验 |
| W5 | [FM-034 删除清理](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69) | W · Serial-Gate | `openviking/sync.ts` 等 6 项 | 33 | 37 | 重复清理和旧事件均不影响同名新目录。 | 待前置 / 无 / 待验 |
| W5 | [FM-037 报告引文](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) | R · Parallel | `research/synthesis-tools.ts` 等 8 项 | 36、31 | 27、34、61 | 部分结论可辨认，失效引文不开放，重复确认不产生第二版。 | 待前置 / 无 / 待验 |
| W5 | [FM-061 事项记忆](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | H · Parallel | `apps/cloud-openviking-transfer.ts` 等 7 项 | 19、33、52 | 37 | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。 | 待前置 / 无 / 待验 |
| W6 | [FM-059 存量迁移](../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) | Z · pstack Gate | `self-hosted/transfer-workspace.ts` 等 2 项 | 24、52、53、54 | 无 | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 | 待前置 / 无 / 待验 |
| W6 | [FM-060 百票冷启动](../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) | V · pstack Gate | `journeys/windows-pa-recovery.e2e.test.ts` 等 2 项 | 27、42、43、56、57、58、59、61 | 无 | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。 | 待前置 / 无 / 待验 |
| W7 | [FM-044 评测委托](../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) | E · pstack Gate | `experiments/evaluation-delegation.integration.test.ts` 等 3 项 | 10 | 48 | 两组织结果互不可见，试验结束无在途写入。 | 待前置 / 无 / 待验 |
| W7 | [FM-048 工程检查](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) | V · pstack Gate | `scripts/test.ts` 等 4 项 | 06、07 | 44、45 | 受控失败能阻断，零作业和缺凭据不显示为通过。 | 待前置 / 无 / 待验 |
| W7 | [FM-045 评分分母](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) | E · Parallel | `desktop/service.ts` 等 8 项 | 38、44 | 48 | 39/40 能查到失败 T29，分母不同的用例不会共用比率。 | 待前置 / 无 / 待验 |
| W7 | [FM-046 回归发布](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | E · Serial-Gate | `curation/feedback.ts` 等 7 项 | 43、45 | 47 | 旧门禁不能发布新版本，原始失败可追溯。 | 待前置 / 无 / 待验 |
| W7 | [FM-047 证据导出](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82) | X · Parallel | `langfuse/export.ts` 等 7 项 | 45 | 46 | 原始秘密标记未出现在传输内容，失败不丢原报告。 | 待前置 / 无 / 待验 |
| W8 | [FM-049 全量验收](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) | V · pstack Gate | `journeys/release-coverage.e2e.test.ts` 等 2 项 | 27、34、37、39、42、46、47、48、60 | 无 | 覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。 | 待前置 / 无 / 待验 |

**接口交接与原任务去向。** 原 01–49 编号保留，24 的旧独立云端部署目标退出。历史 cloud_* 名称只用于兼容。50–61 各自拥有单独的验证失败条件。没有删除旧业务或复用已分配编号。每项的原始范围、非目标、文件、工程命令及当前签名见链接。HTTP 及控制操作均为设计，不是已部署能力。

| 规格 | 调整 | 接口或验证入口 | HTTP / IPC 引用 | 消费前置 | 提供给 |
|---|---|---|---:|---|---|
| [FM-001 隔离入口](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) | 重定验收 | `verifyEnvironment` | 0 / 0 | 无 | 02、04、12、50、51 |
| [FM-003 技能回归](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) | 核对接缝与验证 | `checkOptionalCapabilities` | 0 / 0 | 无 | 15、40 |
| [FM-002 四端基线](../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) | 重定验收 | `captureBaseline` | 0 / 0 | 01 | 05 |
| [FM-004 Web选型](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) | 核对接缝与验证 | `compareIngress` | 0 / 0 | 01 | 08 |
| [FM-012 材料实验](../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47) | 核对接缝与验证 | `probeMaterial` | 0 / 0 | 01 | 13 |
| [FM-005 共享界面](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) | 更新界面与契约 | `renderPanel` | 0 / 0 | 02 | 06、07 |
| [FM-006 Web导航](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) | 更新界面与契约 | `resolveEntry` | 0 / 0 | 05 | 08、48 |
| [FM-007 桌面导航](../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) | 更新界面与契约 | `openDesktop` | 0 / 2 | 05 | 09、48、56 |
| [FM-008 登录成员](../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) | 更新界面与契约 | `resolvePrincipal` | 5 / 0 | 04、06 | 09、10 |
| [FM-009 统一受理](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) | 核对接缝与验证 | `lookupOperation` | 2 / 2 | 07、08 | 10、11、13、16、19、22、24、30、54 |
| [FM-010 对象授权](../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) | 核对接缝与验证 | `authorize` | 0 / 0 | 08、09 | 13、14、17、21、22、28、38、39、40、44 |
| [FM-011 归属迁移](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) | 核对接缝与验证 | `migrateScope` | 0 / 0 | 09 | 13、28、52 |
| [FM-050 本地启动](../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) | 新增 | `openLocal` | 0 / 0 | 01 | 53 |
| [FM-051 容器接线](../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) | 新增 | `inspectEnvironment` | 0 / 0 | 01 | 52、53 |
| [FM-052 业务专库](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) | 新增 | `commitCommand` | 0 / 0 | 11、51 | 13、54、58、59、61 |
| [FM-053 原生卷](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) | 新增 | `inspectNative` | 0 / 0 | 50、51 | 54、59 |
| [FM-054 执行许可](../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) | 新增 | `control` | 0 / 0 | 09、52、53 | 19、23、55、56、59 |
| [FM-013 原件绑定](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) | 更新界面与契约 | `registerDocument` | 5 / 2 | 09、10、11、12、52 | 14、18、19、29、58 |
| [FM-028 私有目录](../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) | 更新界面与契约 | `createFolder` | 3 / 1 | 10、11 | 29、32、34 |
| [FM-014 证据定位](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) | 更新界面与契约 | `readEvidence` | 3 / 2 | 10、13 | 15、31、35 |
| [FM-019 固定票组](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) | 更新界面与契约 | `create` | 4 / 2 | 09、13、54 | 20、23、24、25、27、42、43、55、61 |
| [FM-015 单票候选](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) | 更新界面与契约 | `checkInvoice` | 2 / 2 | 03、14 | 16、20 |
| [FM-016 人工复核](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) | 更新界面与契约 | `decideCandidate` | 4 / 4 | 09、15 | 17、18、26、27 |
| [FM-020 逐票调度](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) | 更新界面与契约 | `readProgress` | 1 / 1 | 15、19 | 21、26、27、55 |
| [FM-021 指派待办](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) | 更新界面与契约 | `assignTodo` | 6 / 1 | 10、20 | 22、27 |
| [FM-022 补料回执](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) | 更新界面与契约 | `supplement` | 2 / 2 | 09、10、21 | 23、27 |
| [FM-018 台账汇总](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) | 更新界面与契约 | `summarize` | 1 / 1 | 13、16 | 27 |
| [FM-026 逐票处置](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) | 更新界面与契约 | `disposeItem` | 2 / 1 | 16、20 | 27 |
| [FM-023 停止续跑](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) | 更新界面与契约 | `continueWork` | 4 / 3 | 19、22、54 | 27、56 |
| [FM-025 设备审批](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) | 更新界面与契约 | `authorizeOnce` | 1 / 2 | 19 | 27 |
| [FM-039 提示版本](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) | 更新界面与契约 | `publishPrompt` | 3 / 2 | 10 | 49 |
| [FM-040 技能试用](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) | 更新界面与契约 | `trial` | 3 / 2 | 03、10 | 41 |
| [FM-038 模型配置](../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) | 更新界面与契约 | `resolveProfile` | 3 / 2 | 10 | 45 |
| [FM-041 扩展实例](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) | 更新界面与契约 | `disposeExtension` | 3 / 3 | 40 | 42 |
| [FM-055 派发对账](../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) | 新增 | `claim` | 0 / 0 | 19、20、54 | 24、56、57 |
| [FM-058 资源交接](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) | 新增 | `transfer` | 0 / 0 | 13、52 | 27、60 |
| [FM-017 结果领取](../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52) | 更新界面与契约 | `deliver` | 3 / 2 | 10、16 | 27 |
| [FM-056 恢复中心](../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) | 新增 | `selectRecovery` | 0 / 0 | 07、23、54、55 | 27、60 |
| [FM-057 输入队列](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) | 新增 | `controlInput` | 0 / 0 | 55 | 24、60 |
| [FM-024 原结果补投](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) | 拆出派发、输入与控制 | `redeliver` | 0 / 1 | 09、19、55、57 | 27、59 |
| [FM-027 批次联验](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) | 重定验收 | `verifyBatch` | 0 / 0 | 16、17、18、19、20、21、22、23、24、25、26、56、58 | 49、60 |
| [FM-029 会话目录](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) | 更新界面与契约 | `openSession` | 6 / 5 | 13、28 | 30 |
| [FM-035 研究计划](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) | 更新界面与契约 | `confirmPlan` | 4 / 2 | 14 | 36 |
| [FM-030 跨页保持](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | 更新界面与契约 | `submitInput` | 3 / 3 | 09、29 | 31、32、43 |
| [FM-042 子助手](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) | 更新界面与契约 | `delegate` | 2 / 2 | 19、41 | 49、60 |
| [FM-043 运行时间线](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) | 更新界面与契约 | `readTimeline` | 2 / 3 | 19、30 | 46、60 |
| [FM-031 历史回放](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | 更新界面与契约 | `readMessages` | 2 / 2 | 14、30 | 37 |
| [FM-032 偏好确认](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) | 更新界面与契约 | `remember` | 4 / 3 | 28、30 | 33 |
| [FM-033 引擎隔离](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) | 更新界面与契约 | `updatePolicy` | 2 / 2 | 32 | 34、61 |
| [FM-036 采集恢复](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) | 更新界面与契约 | `readSource` | 3 / 2 | 35 | 37 |
| [FM-034 删除清理](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69) | 更新界面与契约 | `removeFolder` | 2 / 1 | 28、33 | 49 |
| [FM-037 报告引文](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) | 更新界面与契约 | `reviewReport` | 4 / 2 | 31、36 | 49 |
| [FM-061 事项记忆](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | 新增 | `rememberWork` | 5 / 0 | 19、33、52 | 60 |
| [FM-059 存量迁移](../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) | 新增 | `auditCutover` | 0 / 0 | 24、52、53、54 | 60 |
| [FM-060 百票冷启动](../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) | 新增 | `verifyRecovery` | 0 / 0 | 27、42、43、56、57、58、59、61 | 49 |
| [FM-044 评测委托](../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) | 核对接缝与验证 | `probeWorker` | 0 / 0 | 10 | 45 |
| [FM-048 工程检查](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) | 核对接缝与验证 | `checkLayer` | 0 / 0 | 06、07 | 49 |
| [FM-045 评分分母](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) | 更新界面与契约 | `readResult` | 4 / 3 | 38、44 | 46、47 |
| [FM-046 回归发布](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | 更新界面与契约 | `publishSample` | 5 / 1 | 43、45 | 49 |
| [FM-047 证据导出](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82) | 更新界面与契约 | `exportEvidence` | 2 / 1 | 45 | 49 |
| [FM-049 全量验收](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) | 重定验收 | `verifyRelease` | 0 / 0 | 27、34、37、39、42、46、47、48、60 | 无 |

**契约优先。** 原 101 个 HTTP 目标保留，19 新增改名，21 增加本人列表、授权与逐票查询，61 增加五项 Work 记忆操作，共 110 项。原 72 次 Preload 引用对应 68 个不同通道。新版 C01–C68 是另一份命令清单，不能按序号与通道一一对齐。六个 pa 控制操作只经 54 的本机受信控制器。现有交接 138 对，包含 118 直接依赖和 20 已有传递关系。未批准的新增接线先核边界。共享类型及白名单归 09，05–07 收口主题与入口，11 管本地迁移，52 管 PG，53 管原生绑定。控制类定义归 54，注册由 09 负责人串行接入。

**允许先验的范围。** 已确认接口可以驱动独立 Mock。06 先用角色夹具，08 联真实身份。32 的遗忘由 34 补查清理回执。07 的入口不反向依赖 56 的完整恢复中心。22 在活动阶段仅按原授权边界消费补件，停止或失败后不自动继续。24 仅补投原结果，派发与输入分别由 55、57 核对。共享契约未核准或需越界写入时停止相关实现。

**前端五项质量与覆盖索引。** [新版演示说明](../Flowmate-Cloudflare-Pages-v2.1.0/Flowmate-Personal-Agent-v2.1.0.md#L298)与各项的组件、性能探针、工程归属、接口和最小测试共同构成验收要求。45 项按终端列出可证伪行为。以下数组由唯一规格派生。49 个入口分布为 13、13、9、14。S1–S81 为沿用样例，S82–S97 为新增会话，C01–68、F01–16、W01–12、M01–12、D01–16 在责任 Issue 中逐条标明。业务样例与同号运行标识不可互换。

| Wave 与主责 | 入口 / 拟议视图或验证驱动 | 主验会话 | 命令、故障及专项 | 测量与最小行为断言 |
|---|---|---|---|---|
| W0 · [FM-001 隔离入口](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) | 隔离入口 | — | — | 用选定测试根启动两次，第二次须受阻，清理两次均不能误删外部文件。 |
| W0 · [FM-003 技能回归](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) | 技能回归 | — | — | 移除 list_invoice_tables 的授权，再换成已授权空表。前者不可调用，后者可调用但无数据，基础技能都必须可见。 |
| W0 · [FM-002 四端基线](../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) | 四端导航与回放 · `ShowcaseFixture` | — | M12 | 97 次打开与切页，统计重复挂载和消息增量。固定 S85 切换功能后仅中栏变化，移除 C 端我的事项须报缺口 |
| W1 · [FM-004 Web选型](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) | Web选型 | — | — | 同一测试票由两个组织访问，越权返回、重复写和投递到错误所有者的次数均为零。 |
| W1 · [FM-012 材料实验](../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47) | 材料实验 | — | — | 同名材料串换解析结果应被拒绝。坏文件可单独重试，其他版本不增加。 |
| W1 · [FM-005 共享界面](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) | 主题与三栏面板 · `PanelFrame` | — | — | 拖动 120 帧，测布局次数与正文溢出。跨越 1199/1200 和 723/724 后输入焦点不丢 |
| W1 · [FM-006 Web导航](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) | 手机·我的 · `SurfaceRouter` | S56 | — | 首次启动记录 JS 传输量，切三入口核对按需分块。同一 URL 切换角色后无权页面不可返回，手机我的仍可调主题 |
| W1 · [FM-007 桌面导航](../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) | 桌面模式与导航 · `LocationPicker` | S82 | F16、W02、M04、M11 | 切换两种位置 20 次核对 IPC 订阅及窗口堆内存。远程选项禁用，切回时恢复本地原阶段，不自动 enable |
| W1 · [FM-008 登录成员](../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) | 登录与成员切换 · `MemberSwitcher` | — | — | 快速切换同名账号，记录重复请求与旧缓存命中。移除成员后旧页面不可打开，授权失败清空旧列表 |
| W1 · [FM-009 统一受理](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) | 统一受理 | — | — | 重放原键检查仅一次写入，改输入得冲突。断线重订从最后确认位置查漏，不重发写请求。 |
| W1 · [FM-010 对象授权](../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) | 对象授权 | — | — | 同名跨组织对象和不存在对象的外部响应相同。撤权后重读原文、数量、下载与后台写入均失败。 |
| W1 · [FM-011 归属迁移](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) | 归属迁移 | — | — | 注入三组归属错配及旧 rev，错误行零提交。再次迁移不得增加重复绑定。 |
| W2 · [FM-050 本地启动](../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) | 本地启动 | — | F01、M01、M02、D01、D02、D04 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。 |
| W2 · [FM-051 容器接线](../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) | 容器接线 | — | W06、W11、M03、M09 | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。 |
| W2 · [FM-052 业务专库](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) | 业务专库 | — | F04 | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。 |
| W2 · [FM-053 原生卷](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) | 原生卷 | — | F02、F08、F10、W09、M07、D06、D07、D08、D09、D12 | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。 |
| W2 · [FM-054 执行许可](../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) | 执行许可 | — | W01、W04、W08、pa.describe、pa.status、pa.enable、pa.reconcile、pa.continueSelected、pa.stop | 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。 |
| W3 · [FM-013 原件绑定](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) | 桌面端·发票、B 端·资料库、手机·资料库 · `MaterialQueue` | S6、S20、S45 | C30、C31、C32、C33 | 多文件各自刷新，观察批量导入峰值内存与重传字节。同名两版及一次拍照取消，取消项没有上传回执 |
| W3 · [FM-028 私有目录](../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) | 桌面端·工作区、B 端·工作区、C 端·工作区、手机·工作区 · `FolderSelector` | S3、S18、S33、S42 | — | 切换同名目录 20 次，检查查询次数与残留卡片。新建空白名拒绝，异主同名不串读 |
| W3 · [FM-014 证据定位](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) | 桌面端·原件工作台、桌面端·处理历史、C 端·票据复核、手机·原件 · `EvidenceViewer` | S7、S8、S35、S48 | C45、C46 | 连续放大翻页，记录解码时间与残留对象 URL。A 页迟到不覆盖 B，旧引用撤权后不可见 |
| W3 · [FM-019 固定票组](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) | 桌面端·Personal Agent、B 端·批量事项 · `WorkComposer` | S5、S22、S46、S84 | C01、C02、C03、C04、C05、C06、M05、D03 | 勾选百票，只更新选择与摘要。记录重复创建次数。B 端确认只登记，切模式不迁移，重放键不改变已定票组 |
| W3 · [FM-015 单票候选](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) | 单票问答与候选 · `InvoiceCheck` | S1、S74、S75、S76、S77、S78、S79、S80、S81 | — | 逐步回传 100 个结果块，检查其他票是否重绘。只读问答不生成候选，保存缺回执显示待查 |
| W3 · [FM-016 人工复核](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) | 候选差异与人工决定 · `CandidateDiff` | S67、S68、S69、S71 | C28、C29、C47、C48、C49、C50、C51、C52、C53、C54 | 200 行只改一项，比较输入到绘制与受影响行数。脏表单不得接受，陈旧修订保留输入，接受后未自动处置 |
| W3 · [FM-020 逐票调度](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) | 逐票进度 · `WorkItemPage` | S85 | — | 100 票每页 8 张，采集单票更新重绘数与筛选 p95。A 缺件时 B 独立推进，旧尝试事件不能覆盖 |
| W3 · [FM-021 指派待办](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) | C 端·我的待办、手机·待办、C 端·我的事项、手机·我的事项 · `AssignedWorks` | S34、S43 | — | 授权与撤销交替，比较前台恢复请求数及可见行。新授权事项进入列表，撤权后深链、列表与数量同时消失 |
| W3 · [FM-022 补料回执](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) | C 端·补充材料、手机·处理 · `SupplementEditor` | S36、S47 | F12、C07、C11、M06 | 双击、断线重连，区分提交次数与查询次数。丢响应后另端查到同一 inputId，原件与已停尝试不变 |
| W4 · [FM-018 台账汇总](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) | B 端·工作台、B 端·发票台账、手机·发票台账 · `LedgerSummary` | S19、S21、S44 | — | 百票按页筛选，测请求数和局部行更新。换页合计不漂移，旧版候选不重复计入 |
| W4 · [FM-026 逐票处置](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) | 逐票最终裁决 · `DispositionPanel` | — | C08 | 连续处置两票，观察汇总更新和重复请求。先接受再关联才计入已处置，未决效果仍阻止结项 |
| W4 · [FM-023 停止续跑](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) | 停止、取消与显式继续 · `AttemptActions` | S88 | C09、C10、C24、D11 | W45 重试查询，测停止后轮询是否归零。子任务未退不得继续。停稳后明确授权才出现下一尝试 |
| W4 · [FM-025 设备审批](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) | 网页或桌面审批 · `ActionReview` | — | C12、C13、C14、C15、C16、C17、C18、C19、C20、C21、C55、C56、C57、C58、M08 | 反复重绑窗口，统计监听器与重复领取。手机只显示转交。更换目标后拒绝旧批准 |
| W4 · [FM-039 提示版本](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) | 桌面端·提示词、B 端·提示词 · `PromptVersions` | S14、S29 | — | 比较长文本新旧版本，测预览输入延迟与请求量。并发发布仅一方成功，历史快照稳定 |
| W4 · [FM-040 技能试用](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) | 桌面端·技能、B 端·技能、手机·技能 · `SkillTrial` | S15、S30、S54、S57、S58、S59、S60、S61、S62、S63、S64、S65、S66、S70、S72、S73 | — | 17 组样例切换，统计分块加载与首次展开时间。缺必需依赖时无法试用，S71 不落生产 |
| W4 · [FM-038 模型配置](../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) | 桌面端·模型、B 端·模型 · `ProfileProbe` | S12、S27、S90 | F06、F09 | 多次探测合并相同在途读取，记录过期响应。评分端点失败不改写问答模型，正文不出现凭据 |
| W4 · [FM-041 扩展实例](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) | 桌面端·扩展、B 端·扩展 · `ExtensionStatus` | S16 | — | 启停往返检查实例行和订阅数量。丢失停止回执时不得提前显示已释放 |
| W4 · [FM-055 派发对账](../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) | 派发对账 | — | F05、F13、F15、W07、D05、D13 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 |
| W4 · [FM-058 资源交接](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) | 资源续传 · `ResourceTransfer` | — | C34、C35、C36、C37 | 中断后续传测实际重传字节与峰值内存。从确认偏移继续，改版资源不得覆盖原身份 |
| W4 · [FM-017 结果领取](../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52) | C 端·处理结果、手机·结果 · `DeliveryList` | S40、S52 | — | 连续下载三个格式，检查响应字节和内存回收。切账号后旧领取地址被拒，重查不重新导出 |
| W4 · [FM-056 恢复中心](../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) | 自托管恢复中心 · `RecoverySelector` | S86、S87、S83、S97、S91、S94 | W03、W12、D16 | 100 票冷启动和 W41 局部恢复，测核对时间与首屏可操作时间。只打开页面和刷新均为 OFF，混合选择显示逐项失败，不自动调用 C09 |
| W4 · [FM-057 输入队列](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) | 原生输入队列 · `InputQueue` | — | C38、C39、C40 | 100 条重排后计算受影响行数及传输大小。重复控制号不得二次追加，版本冲突回读原队列 |
| W4 · [FM-024 原结果补投](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) | 自托管投递详情 · `DeliveryReceipt` | S95 | F11、F14、C41、C42、D14 | W47 补投记录网络次数与模型增量，分页只加载当前页。补投同一 deliveryId 后仅有 RC-47 一份回执 |
| W4 · [FM-027 批次联验](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) | 跨端批次交接 · `BatchJourney` | — | — | 测手机写入到 C 端可见耗时与重试写次数。同源演示与两套独立设备分开验，W07 重放只有一条补件 |
| W5 · [FM-029 会话目录](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) | 桌面端·新建对话 · `SessionDirectory` | S4、S9、S23、S37、S49 | — | 97 会话快速改关键词，统计请求数和过期命中。归档解除绑定，取消创建保留原草稿 |
| W5 · [FM-035 研究计划](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) | 研究范围与计划确认 · `ResearchPlan` | — | — | 重排长步骤表，统计不相关来源渲染次数。旧计划无法启动采集，个人端仅看获准内容 |
| W5 · [FM-030 跨页保持](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | 手机·助手 · `BoundComposer` | S2、S55 | — | 流式 100 块期间切三页，测输入延迟及重复订阅。受理后切页不得改投，返回原位置能看到末条工具结果 |
| W5 · [FM-042 子助手](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) | 执行树与子报告 · `ChildRunTree` | S31、S92、S93 | F07、C43、D10 | 反复展开四个子报告，检查树节点重绘与预算占位。生成报告不等于父任务收到，等待停止仍占名额 |
| W5 · [FM-043 运行时间线](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) | B 端·运行透视、C 端·运行记录、手机·运行透视 · `RunTimeline` | S11、S25、S26、S39、S51、S89 | C22、C23、C25、C26、C27、C44、D15 | 重复投递百条事件，测行数与处理耗时。模型、工具和等待时间分别核算，旧事件不重复计时 |
| W5 · [FM-031 历史回放](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) | 历史回答与原始引用 · `MessageBlocks` | — | — | 长回答展开表格与来源，核对新增推理次数为零。模型切换后原答案仍在，失权来源隐藏 |
| W5 · [FM-032 偏好确认](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) | 桌面端·长期记忆、B 端·长期记忆、C 端·长期记忆、手机·长期记忆 · `FolderPreferences` | S17、S32、S41、S53 | — | 输入搜索与暂停召回并发，记录过期查询数。未确认偏好不可跨会话，忘记后搜索返回空 |
| W5 · [FM-033 引擎隔离](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) | 记忆引擎设置 · `MemoryBinding` | — | — | 断网多次切入，核对请求超时与残留重试。更改默认仅作用于新绑定，故障不降级到全局空间 |
| W5 · [FM-036 采集恢复](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) | 研究采集进度 · `SourceProgress` | — | — | 多来源逐步返回时检查重复采集与更新帧。第二来源中断保留第一份快照，旧运行不得写新计划 |
| W5 · [FM-034 删除清理](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69) | 删除与异步清理 · `RemoveFolder` | — | — | 重复打开弹窗并取消，统计剩余轮询与焦点恢复。同名重建后原清理回执不影响新对象 |
| W5 · [FM-037 报告引文](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) | 桌面端·深度研究、B 端·深度研究、C 端·深度研究、手机·深度研究 · `ClaimReader` | S10、S24、S38、S50 | — | 长报告逐项展开引文，手机检查滚动及正文溢出。删除证据后显示部分结果，摘录权限不能导出全文 |
| W5 · [FM-061 事项记忆](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) | Work 授权记忆 · `WorkMemoryConsent` | S96 | C59、C60、C61、C62、C63、C64、C65、C66、C67、C68、M10 | 两位置同词检索，统计未授权命中和实际请求数。未确认不保存，遗忘后旧索引不得再次注入 |
| W6 · [FM-059 存量迁移](../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) | 存量迁移 | — | — | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。 |
| W6 · [FM-060 百票冷启动](../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) | Windows 百票恢复联验 · `ColdStartJourney` | — | F03、W05、W10 | 记录 W41 重启到可查和手动推进耗时，核对模型增量。执行关闭时设备调用为零，未知第 71 张不可重发 |
| W7 · [FM-044 评测委托](../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) | 评测委托 | — | — | 两组织交换请求号查无试验内容。取消未确认不得复用进程，实验后无生产写入。 |
| W7 · [FM-048 工程检查](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) | 工程检查 | — | — | 令断言失败、作业未获批和未发现用例分别发生，三者都不放行。记录实际作业与版本。 |
| W7 · [FM-045 评分分母](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) | 桌面端·评测、B 端·评测 · `EvaluationMetrics` | S13、S28 | — | 展开 E-40 明细，测按需加载与单行更新。超时不算满分，机会分母不等于试验次数 |
| W7 · [FM-046 回归发布](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | 回归样本审核 · `ReplayApproval` | — | — | 多轮重评切换，核对旧版请求与重复发布数。修改条件后原门禁不得发布，保留原失败记录 |
| W7 · [FM-047 证据导出](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82) | 脱敏证据外发 · `ExportReceipt` | — | — | 断网重连读回执，统计重复传输与报告读取。未通过扫描时发送数为零，本地原报告可读 |
| W8 · [FM-049 全量验收](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) | 全量验收 · `ReleaseJourney` | — | — | 六视口复跑变动入口，测导航、首屏、恢复和资源残留。替换一份旧截图或删除清理结果必须定位具体 Issue |

40 另验 S57–S73 全部技能的实际装配与受限试用，16 主验其中 S67、68、69、71 的人工决定。原历史入口保持回放，不重新注册。全部命令通过 [交互图](issue-dag.html)按名称或编号检索。

### 外环发现的独立缺陷 Issue

| Issue | 缺陷与复现证据 | 阻断范围 | 修复 PR / 验证状态 |
|---|---|---|---|
| 暂无新增 | 本版尚未执行外环。已知 [FM-003](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) 属于既有基线 | 03 直接影响 15、40 | 无 PR，四例待修复复验 |

后续缺陷按独立 Issue 记录。FM 编号是稳定的本地标识，带 # 的编号链接到 [GitHub Issues](https://github.com/ChaoDiDiaoAA/Flowmate/issues)。远程状态以 GitHub 为准。待实施、开发中、本地已验收、实机已验收、待审核、已合并、已关闭和 Blocked 分开记载。

## 三、pstack 双环 + 许愿池自主进化工作流

### 1. Inner Loop：单任务交付

1. **领取。** 从第五章选择 Ready 项。先查 Git 分支、用户改动和依赖版本，指定唯一负责人。用 `poteto-mode` 选择流程，复杂接口用 `architect` 核对数据形状、调用方和副作用。每项仍要有独立且已批准的 PLAN，按用户级规则在原工作目录处理任务分支。
2. **基线。** 先运行 Issue 第三节已有测试，记录实际命令、退出码和原行为。缺陷先用 `tdd` 复现失败，修复后复跑同一输入。标明拟新增测试何时才可运行。可测选型先做获准的最小对照原型，固定版本、硬件、负载与样本。越权、错投或重复写入直接淘汰方案。保存时延分布、恢复和资源占用后再推荐。仅把实验无法决定的体验和产品取舍交给用户。
3. **实施与工程检查。** 只写获准路径，公共入口按第一章交接。运行定向用例及适用的 `bun run typecheck`、`bun run test:unit`、`bun run test:integration`、`bun run build:desktop`、`bun run test:e2e`，集成时核对 `bun run test`。Web 构建命令待 06 建立后核实。检查实际发现的用例数，不能以零用例或静态回放代替有效运行。性能按 PLAN 指定同环境基线、探针和失败阈值。
4. **实机举证。** 逐项执行本行链接中第三节的正常操作、反例及副作用断言。所有终端沿同一业务标识核对真实服务记录。按下表完成项目验证，保留失败尝试。
5. **复验与交接。** 找到首个偏差，修复后复跑原失败路径及受影响回归。证据不全则记 Blocked。按用户级规则执行适用的正式代码审查。分别更新本地验收、实机、提交、PR、当前提交 CI、人工审核、合并和关闭记录。未获授权不执行 Git 发布动作。合并后仍须检查集成结果。

| 阶段 | 必须核实的对象 | 可交给下一步的结果 |
|---|---|---|
| launch | 设备、服务地址、身份、测试数据根、分配端口和本轮进程 | 可重现的启动命令与归属清单。禁止退回个人默认库。 |
| doctor | 实际登录、成员权限、依赖、测试模型、外部实例与数据版本 | 可用项与受阻项分列。仅服务存活不能判业务通过。 |
| drive | 同一用户入口执行正常、撤权、断网、重放或冲突场景 | 响应与原始回执、写入次数、内容版本、目标会话或实际动作一致。 |
| evidence | 被测 Git 版本、未提交差异、账号角色、环境、命令、退出码、耗时和未验范围 | 第五章目录下按运行分开保留脱敏截图、日志、原始结果及前后差异。禁止记录凭据与真实财务材料。 |
| cleanup | 只回收本轮创建的进程、临时数据和资源，含失败尝试 | 再查端口与进程，复核外部原有数据未变、证据仍可读。有残留时说明归属与处理条件。 |

**契约测试。** 每个 Issue 按第二章定义与第三章断言做双向测试。提供方核对字段、有效与无效输入、状态码、回执和实际写入次数。消费方回放同一成功与失败样例，确认 IPC 和 HTTP 映射、错误展示与查询恢复。涉及写入时追加重复请求、旧版本、异主、写后断线及并发竞争。保存脱敏请求、响应、提交前后版本和夹具来源。模拟验证与实机证据分开。

**01 自举。** 批准后用 `create-verification-skill` 核实 [开发入口](../../scripts/dev.ts)与[测试发现规则](../../scripts/test.ts)，手动启动隔离 Electron 和原型副本。先证明端口冲突可识别、外部进程不会被清理，再将步骤写入本项目验证 Skill。按其自身说明从头驱动至少一个已登记功能，执行两次清理，检查证据仍可访问。入口建立前，以手动基线和实际回执证明原始行为。03 用独立的定向命令复现，不等待 01。01 就绪后再用它复核完整基线。

**四端联调。** 45 项涉及界面对照，按各自规格限定终端。依据[静态站](https://flowmate.yycai.top/)和[新版静态包](../Flowmate-Cloudflare-Pages-v2.1.0/index.html)复用交互，正式端不得运行时依赖演示站。结合[Figma 原设计](https://www.figma.com/design/3nz1EOmYjqm9JSETF0LSTa)，记录节点、组件变体、数据版本、主题和缩放。S10、S28、S36、S50、S87、S97 对照首屏、展开证据、展开工具、收起返回、跨页保持。用真实服务回执验证加载、空白、失权、冲突、失败、恢复和部分成功。

- Windows Electron 及 B、C 浏览器检查 1440×900、1280×800 和 1199/1200、723/724 断点两侧。复核三栏尺寸、深浅主题、缩放、滚动及键盘焦点。正文不横滚，宽表格可内部滚动。
- 手机浏览器检查 390×844、360×800。实测触控、返回、切后台、软键盘与底栏遮挡。最后一条结果和确认按钮均可达。模拟视口单独标明。
- 缺设计访问时保留节点缺口，继续实机与静态对照。不得用截图相似度替代真实权限、写入次数或人工体验确认。

### 2. Outer Loop：每个 Wave / 大功能后的验证体系演化

由验证协调者按 `maintain-verification-skill` 先定位项目 Skill 及功能地图。01 未建立时记录缺口，不能将初始化前的空地图判为 clean。

1. **Source Wave**。按变化的业务入口并行只读核对源码、功能地图、命令、页面与验证接缝。核对新旧接口签名、字段消费者、事件、错误语义和契约样例。每个功能文件都要有覆盖结论，标出新增、变更、移除、迁移及其影响范围。
2. **Live Pass**。跨端对照服务响应、原始存储结果和页面状态。对每个功能按用户视角实机驱动，保留同一候选版本仍有效的证据。发生版本、权限、样本或环境变化时重测对应路径。不可达时写明尝试入口和缺失条件。修复验证工具后必须重新实际驱动，最后清理。
3. **Triage**。Doc Drift 修正规格描述与功能地图间的偏差，不擅自改动已确认的产品要求。Harness Gap 在获准的验证资产范围内修复并复跑。Product Gap 记录复现输入、失败回执与受阻范围，另立 Bug Issue 返回内环，不在维护过程中改产品或降低断言。

| Wave | 集成驱动与观察结果 | 外环复查与移交 |
|---|---|---|
| W0 | 隔离启动、端口冲突、重复清理，核对 49 入口、97 样例与技能四例。 | 检查功能地图能定位原始操作。缺失能力逐项登记，M0 通过才允许正式接入。 |
| W1 | 相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。 | 检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。 |
| W2 | 无 Docker 验证本地原库。再核实 PG 专库角色、原卷写者、Socket 和执行许可。旧 epoch 不能派发。 | 检查三服务网络与凭据、存储权限、原生格式和未决动作。各凭证独立验证。 |
| W3 | 同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。 | 复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。 |
| W4 | 27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。 | 复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。 |
| W5 | S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。 | 查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。 |
| W6 | 旧根只读对照。W41 正常 60/10/0/30，FP-071 未知时 60/10/1/29。重启 OFF，授权不等于选择。 | 逐项收 W01–12、M01–12、D01–16 和 F01–16 证据。实机未复现的卡片不得记为 clean。 |
| W7 | E-40 核对 39/40、T29 与适用机会分母。编辑样本后拒绝旧回归凭据，导出断线查远端对象。 | 复查匿名化、评分超时、零作业、证据保留和版本一致性，交给 49。 |
| W8 | 核对 49 入口、97 样例、17 技能、74 项命令及控制、16 个故障、40 张专项卡的真实证据。缺项要落到责任 Issue。 | 汇总所有未测项、残留与缺陷。核对实机、CI 和人工审核记录，提交确认，不自行开启下一波。 |

外环证据在各汇总任务的 `outer-loop/`，W0–W8 依次由 02、11、54、22、27、37、60、46、49 的验证负责人归并，不增加产品写权。检查启动时记录只读身份，区分进程可达、存储就绪、许可有效与业务完成。对照同一 Work、Attempt、原生提交和副作用凭证，Windows 停机必须使用另获许可的隔离机。clean 要求全部适用能力有源码与实机证据。changed 仅在复验后且另获授权时最多一个维护 PR。blocked 保留原因与恢复条件。clean / blocked 不开维护 PR，产品缺陷独立提交规格。

### 3. 许愿池：增量需求接入

- **推进现有计划。** 总控确认后先核对对应独立 PLAN。批准后按 Ready 领取，用 `poteto-mode` 实施，按项目 Skill 交证，按授权范围同步状态。
- **新增需求。** 先明确目标、非目标和可证伪的验收条件。Issue 和 SPEC 二选一形成唯一规格，再同步总控、门禁、写入范围及已存在的派生视图。范围获批后单独编制 PLAN。
- **发现缺陷。** 记录复现、影响版本、证据路径和阻塞节点。已有同一问题则关联原任务，新增产品缺陷单独立项。未经批准不在外环修改产品。

## 四、开发历程（Development Evolution Log）

| 日期 | Wave / 任务 | Commit / PR / 动作 | 核心产出与验证证据 | 状态 / 阻塞 |
|---|---|---|---|---|
| 2026-12-22 | 架构与规格 | 核对用户在当前会话中对架构及“Issue 拆分确认”的指令 | [架构](ARCHITECTURE_AND_PLAN.md)与 49 份本地 Issue 作为本版输入。文件中原 Draft 标记保留。 | 当时仅确认本地规格，尚未发布 |
| 2026-12-22 | W0 / FM-003 | 引用拆分阶段既有失败记录，本次未重跑 | [原测试](../../tests/core/resources/resources.integration.test.ts#L348)过滤 `optional-invoice-`，4 例失败，32 例未选。available、empty、error 的工具声明不符，missing 的发现列表为空。 | 根因和修复后结果待验 |
| 2026-12-22 | W0–W6 | 在 `docs/ci-development-guide` 核对，既有 HEAD 为 `393c31c`，并非本次交付提交 | 49 节点、76 直接依赖、32 对候选、313 项边界。第一章记录调度对照，第三章记录阻塞模拟。 | 总控草案，未运行产品内环、外环、远端 CI 或实机验收 |
| 2026-12-22 | 接口修订 | 在 `docs/flowmate-api-contracts` 核对原始契约与 Web 投影 | 101 组目标 DTO 样例、21 条既有 Zod 断言、一次 SQLite 顺序重放。未运行真实网关或并发负载 | 原版确认继续有效，本次接口改动待确认 |
| 2026-12-23 | v2.1.0 草案 | docs/flowmate-v210-self-hosted · 原版总控及接口修订已确认 | 49 项保留，新增 50–61，重新核对双模式、命令、四端交互与调度。详见架构第七章 | 待评审。Docker 引擎不可达，PG 与 Figma 对照未验 |
| 2026-12-23 | W0–W8 计划编制 | docs/flowmate-v210-issue-plans · 以 393c31c 为代码定位基线 | 用户确认 v2.1.0 原规格和总控。新增 61 份实施与测试计划，原任务依赖、泳道和门禁不变。FM-060 的夹具与实际 E2E 入口已在计划中区分 | Draft · 未获实施授权。未运行产品测试 |
| 2026-12-23 | W0–W8 远端映射 | [GitHub Issues](https://github.com/ChaoDiDiaoAA/Flowmate/issues) | 原 #6–#33 已关闭。61 项新规格按 FM 标识核对，远程 #36–#96 为 Open。任务、计划与交互图双向查找。 | 只同步引用。PLAN 待批，未授权实施 |

以后只追加有证据的事实。历史轮次与数字不是本版进度。

## 五、版本级任务编排与状态核对

**启动判断。** 先核实规格确认、总控批准、独立 PLAN 路径与批准记录。再核对前一里程碑、本行全部直接前置、共享资源与验证基线。每项前置默认要求 Merged 且相应门禁通过。仅在明确授权、标明适用版本和下游范围后，可用 LocalVerified 代替指定合并条件。当前没有此类授权。所有任务均非 Ready。M0、M1、M2 分别指第一章 G0、G4（含 G9、G10 起始段）、G6（含 G11） 的放行记录。

下表每个 PLAN 链接同时包含实施与测试计划。三列合写数字依次为实施单元 / 验收条件 AC / 测试用例 TC。共 188 个实施单元、879 项 AC、1322 个 TC，均为计划量，执行结果保持 Pending。“无”表示没有本次任务的提交或 PR 记录。远端列为 2026-12-23 回读的 Issue 状态。Open 仅表示已建单，计划仍须单独批准。证据列按 `docs/verification/issue-FM-NNN/分类/` 展开，例如 `docs/verification/issue-FM-022/contracts/`。分类仅指拟存位置，完成后替换为可访问的本次运行证据链接。每次启动前复核 Git 与远端实际状态。

| 版本/Wave | 任务 ID | 唯一规格（Issue 或 SPEC.md） | PLAN.md 路径/批准 | 依赖门禁 | 本地验收证据 | Commit | PR/CI | 远端状态 |
|---|---|---|---|---|---|---|---|---|
| 2.1.0 / W0 | FM-001 | [隔离入口](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) | [PLAN](../plans/v2.1.0/FM-001/PLAN.md) · Draft / 未批 · 3/8/11 | 无任务前置 | 待验 · `baseline` | 无 | 无 / 未验 | [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) · Open |
| 2.1.0 / W0 | FM-003 | [技能回归](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) | [PLAN](../plans/v2.1.0/FM-003/PLAN.md) · Draft / 未批 · 3/8/15 | 无任务前置 | 历史失败待复验 · `baseline` | 无 | 无 / 未验 | [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) · Open |
| 2.1.0 / W0 | FM-002 | [四端基线](../issue/FM-002-固化四端业务样本和前端对照基线.md) | [PLAN](../plans/v2.1.0/FM-002/PLAN.md) · Draft / 未批 · 3/10/14 | 01 | 待验 · `baseline` | 无 | 无 / 未验 | [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) · Open |
| 2.1.0 / W1 | FM-004 | [Web选型](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) | [PLAN](../plans/v2.1.0/FM-004/PLAN.md) · Draft / 未批 · 3/8/11 | M0＋01 | 待验 · `contracts` | 无 | 无 / 未验 | [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) · Open |
| 2.1.0 / W1 | FM-012 | [材料实验](../issue/FM-012-验证原件接收与解析服务的正式衔接.md) | [PLAN](../plans/v2.1.0/FM-012/PLAN.md) · Draft / 未批 · 3/8/11 | M0＋01 | 待验 · `contracts` | 无 | 无 / 未验 | [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47) · Open |
| 2.1.0 / W1 | FM-005 | [共享界面](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) | [PLAN](../plans/v2.1.0/FM-005/PLAN.md) · Draft / 未批 · 4/10/15 | M0＋02 | 待验 · `contracts` | 无 | 无 / 未验 | [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) · Open |
| 2.1.0 / W1 | FM-006 | [Web导航](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) | [PLAN](../plans/v2.1.0/FM-006/PLAN.md) · Draft / 未批 · 3/10/14 | M0＋05 | 待验 · `contracts` | 无 | 无 / 未验 | [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) · Open |
| 2.1.0 / W1 | FM-007 | [桌面导航](../issue/FM-007-接入Electron工作台与受控桌面导航.md) | [PLAN](../plans/v2.1.0/FM-007/PLAN.md) · Draft / 未批 · 3/14/20 | M0＋05 | 待验 · `contracts` | 无 | 无 / 未验 | [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) · Open |
| 2.1.0 / W1 | FM-008 | [登录成员](../issue/FM-008-建立可信登录与组织成员上下文.md) | [PLAN](../plans/v2.1.0/FM-008/PLAN.md) · Draft / 未批 · 3/14/23 | M0＋04、06 | 待验 · `contracts` | 无 | 无 / 未验 | [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) · Open |
| 2.1.0 / W1 | FM-009 | [统一受理](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) | [PLAN](../plans/v2.1.0/FM-009/PLAN.md) · Draft / 未批 · 4/11/19 | M0＋08、07 | 待验 · `contracts` | 无 | 无 / 未验 | [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) · Open |
| 2.1.0 / W1 | FM-010 | [对象授权](../issue/FM-010-按对象和动作核验财务与经办人权限.md) | [PLAN](../plans/v2.1.0/FM-010/PLAN.md) · Draft / 未批 · 3/8/11 | M0＋09 | 待验 · `contracts` | 无 | 无 / 未验 | [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) · Open |
| 2.1.0 / W1 | FM-011 | [归属迁移](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) | [PLAN](../plans/v2.1.0/FM-011/PLAN.md) · Draft / 未批 · 3/8/11 | M0＋09 | 待验 · `contracts` | 无 | 无 / 未验 | [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) · Open |
| 2.1.0 / W2 | FM-050 | [本地启动](../issue/FM-050-核验本地唯一写者与启动修正.md) | [PLAN](../plans/v2.1.0/FM-050/PLAN.md) · Draft / 未批 · 3/14/17 | M0＋01 | 待验 · `contracts` | 无 | 无 / 未验 | [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) · Open |
| 2.1.0 / W2 | FM-051 | [容器接线](../issue/FM-051-建立本机Docker三服务与受限桥接.md) | [PLAN](../plans/v2.1.0/FM-051/PLAN.md) · Draft / 未批 · 3/12/15 | M0＋01 | 待验 · `contracts` | 无 | 无 / 未验 | [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) · Open |
| 2.1.0 / W2 | FM-052 | [业务专库](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) | [PLAN](../plans/v2.1.0/FM-052/PLAN.md) · Draft / 未批 · 3/9/12 | M0＋11、51 | 待验 · `contracts` | 无 | 无 / 未验 | [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) · Open |
| 2.1.0 / W2 | FM-053 | [原生卷](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) | [PLAN](../plans/v2.1.0/FM-053/PLAN.md) · Draft / 未批 · 3/18/27 | M0＋50、51 | 待验 · `contracts` | 无 | 无 / 未验 | [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) · Open |
| 2.1.0 / W2 | FM-054 | [执行许可](../issue/FM-054-实现本机控制协议与当次执行许可.md) | [PLAN](../plans/v2.1.0/FM-054/PLAN.md) · Draft / 未批 · 4/18/28 | M0＋09、52、53 | 待验 · `contracts` | 无 | 无 / 未验 | [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) · Open |
| 2.1.0 / W3 | FM-013 | [原件绑定](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) | [PLAN](../plans/v2.1.0/FM-013/PLAN.md) · Draft / 未批 · 4/22/34 | M0＋10、11、12、52 | 待验 · `contracts` | 无 | 无 / 未验 | [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) · Open |
| 2.1.0 / W3 | FM-028 | [私有目录](../issue/FM-028-为本人建立可持久查询的一级私有目录.md) | [PLAN](../plans/v2.1.0/FM-028/PLAN.md) · Draft / 未批 · 3/16/24 | M0＋10、11 | 待验 · `contracts` | 无 | 无 / 未验 | [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) · Open |
| 2.1.0 / W3 | FM-014 | [证据定位](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) | [PLAN](../plans/v2.1.0/FM-014/PLAN.md) · Draft / 未批 · 3/18/27 | M0＋13 | 待验 · `contracts` | 无 | 无 / 未验 | [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) · Open |
| 2.1.0 / W3 | FM-019 | [固定票组](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) | [PLAN](../plans/v2.1.0/FM-019/PLAN.md) · Draft / 未批 · 4/26/37 | M0＋13、54 | 待验 · `contracts` | 无 | 无 / 未验 | [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · Open |
| 2.1.0 / W3 | FM-015 | [单票候选](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) | [PLAN](../plans/v2.1.0/FM-015/PLAN.md) · Draft / 未批 · 3/20/28 | M0＋14、03 | 待验 · `contracts` | 无 | 无 / 未验 | [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) · Open |
| 2.1.0 / W3 | FM-016 | [人工复核](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) | [PLAN](../plans/v2.1.0/FM-016/PLAN.md) · Draft / 未批 · 4/28/41 | M0＋15 | 待验 · `contracts` | 无 | 无 / 未验 | [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) · Open |
| 2.1.0 / W3 | FM-020 | [逐票调度](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) | [PLAN](../plans/v2.1.0/FM-020/PLAN.md) · Draft / 未批 · 3/11/17 | M0＋19、15 | 待验 · `contracts` | 无 | 无 / 未验 | [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) · Open |
| 2.1.0 / W3 | FM-021 | [指派待办](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) | [PLAN](../plans/v2.1.0/FM-021/PLAN.md) · Draft / 未批 · 3/17/28 | M0＋20 | 待验 · `contracts` | 无 | 无 / 未验 | [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) · Open |
| 2.1.0 / W3 | FM-022 | [补料回执](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) | [PLAN](../plans/v2.1.0/FM-022/PLAN.md) · Draft / 未批 · 3/17/25 | M0＋21 | 待验 · `contracts` | 无 | 无 / 未验 | [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) · Open |
| 2.1.0 / W4 | FM-018 | [台账汇总](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) | [PLAN](../plans/v2.1.0/FM-018/PLAN.md) · Draft / 未批 · 3/13/19 | M1＋16 | 待验 · `live` | 无 | 无 / 未验 | [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) · Open |
| 2.1.0 / W4 | FM-026 | [逐票处置](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) | [PLAN](../plans/v2.1.0/FM-026/PLAN.md) · Draft / 未批 · 3/12/19 | M1＋16、20 | 待验 · `live` | 无 | 无 / 未验 | [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) · Open |
| 2.1.0 / W4 | FM-023 | [停止续跑](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) | [PLAN](../plans/v2.1.0/FM-023/PLAN.md) · Draft / 未批 · 3/18/29 | M1＋22、54 | 待验 · `live` | 无 | 无 / 未验 | [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) · Open |
| 2.1.0 / W4 | FM-025 | [设备审批](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) | [PLAN](../plans/v2.1.0/FM-025/PLAN.md) · Draft / 未批 · 3/25/32 | M1＋19 | 待验 · `live` | 无 | 无 / 未验 | [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) · Open |
| 2.1.0 / W4 | FM-039 | [提示版本](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) | [PLAN](../plans/v2.1.0/FM-039/PLAN.md) · Draft / 未批 · 3/14/23 | M1＋10 | 待验 · `live` | 无 | 无 / 未验 | [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) · Open |
| 2.1.0 / W4 | FM-040 | [技能试用](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) | [PLAN](../plans/v2.1.0/FM-040/PLAN.md) · Draft / 未批 · 3/32/41 | M1＋03、10 | 待验 · `live` | 无 | 无 / 未验 | [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) · Open |
| 2.1.0 / W4 | FM-038 | [模型配置](../issue/FM-038-按用途管理模型连接与新请求配置.md) | [PLAN](../plans/v2.1.0/FM-038/PLAN.md) · Draft / 未批 · 3/17/26 | M1＋10 | 待验 · `live` | 无 | 无 / 未验 | [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) · Open |
| 2.1.0 / W4 | FM-041 | [扩展实例](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) | [PLAN](../plans/v2.1.0/FM-041/PLAN.md) · Draft / 未批 · 2/12/21 | M1＋40 | 待验 · `live` | 无 | 无 / 未验 | [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) · Open |
| 2.1.0 / W4 | FM-055 | [派发对账](../issue/FM-055-按代次领取派发并对账原生提交.md) | [PLAN](../plans/v2.1.0/FM-055/PLAN.md) · Draft / 未批 · 3/14/17 | M1＋19、20、54 | 待验 · `live` | 无 | 无 / 未验 | [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) · Open |
| 2.1.0 / W4 | FM-058 | [资源交接](../issue/FM-058-按原版本续传提示词与技能资源.md) | [PLAN](../plans/v2.1.0/FM-058/PLAN.md) · Draft / 未批 · 2/12/15 | M1＋13、52 | 待验 · `live` | 无 | 无 / 未验 | [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) · Open |
| 2.1.0 / W4 | FM-017 | [结果领取](../issue/FM-017-按已接受版本交付并让经办人领取结果.md) | [PLAN](../plans/v2.1.0/FM-017/PLAN.md) · Draft / 未批 · 3/14/23 | M1＋16 | 待验 · `live` | 无 | 无 / 未验 | [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52) · Open |
| 2.1.0 / W4 | FM-056 | [恢复中心](../issue/FM-056-在桌面恢复中心只继续获准事项.md) | [PLAN](../plans/v2.1.0/FM-056/PLAN.md) · Draft / 未批 · 3/18/22 | M1＋07、23、54、55 | 待验 · `live` | 无 | 无 / 未验 | [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) · Open |
| 2.1.0 / W4 | FM-057 | [输入队列](../issue/FM-057-核对原生输入队列与控制回执.md) | [PLAN](../plans/v2.1.0/FM-057/PLAN.md) · Draft / 未批 · 3/12/16 | M1＋55 | 待验 · `live` | 无 | 无 / 未验 | [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) · Open |
| 2.1.0 / W4 | FM-024 | [原结果补投](../issue/FM-024-按原生凭证补投自托管执行结果.md) | [PLAN](../plans/v2.1.0/FM-024/PLAN.md) · Draft / 未批 · 3/15/20 | M1＋19、55、57 | 待验 · `live` | 无 | 无 / 未验 | [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) · Open |
| 2.1.0 / W4 | FM-027 | [批次联验](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) | [PLAN](../plans/v2.1.0/FM-027/PLAN.md) · Draft / 未批 · 3/9/13 | M1＋17、18、23、24、25、26、56、58 | 待验 · `live` | 无 | 无 / 未验 | [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) · Open |
| 2.1.0 / W5 | FM-029 | [会话目录](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) | [PLAN](../plans/v2.1.0/FM-029/PLAN.md) · Draft / 未批 · 4/21/37 | M1＋28、13 | 待验 · `live` | 无 | 无 / 未验 | [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) · Open |
| 2.1.0 / W5 | FM-035 | [研究计划](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) | [PLAN](../plans/v2.1.0/FM-035/PLAN.md) · Draft / 未批 · 3/13/23 | M1＋14 | 待验 · `live` | 无 | 无 / 未验 | [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) · Open |
| 2.1.0 / W5 | FM-030 | [跨页保持](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) | [PLAN](../plans/v2.1.0/FM-030/PLAN.md) · Draft / 未批 · 4/15/26 | M1＋29 | 待验 · `live` | 无 | 无 / 未验 | [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) · Open |
| 2.1.0 / W5 | FM-042 | [子助手](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) | [PLAN](../plans/v2.1.0/FM-042/PLAN.md) · Draft / 未批 · 3/17/25 | M1＋19、41 | 待验 · `live` | 无 | 无 / 未验 | [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) · Open |
| 2.1.0 / W5 | FM-043 | [运行时间线](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) | [PLAN](../plans/v2.1.0/FM-043/PLAN.md) · Draft / 未批 · 3/24/33 | M1＋19、30 | 待验 · `live` | 无 | 无 / 未验 | [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) · Open |
| 2.1.0 / W5 | FM-031 | [历史回放](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) | [PLAN](../plans/v2.1.0/FM-031/PLAN.md) · Draft / 未批 · 3/11/19 | M1＋30、14 | 待验 · `live` | 无 | 无 / 未验 | [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) · Open |
| 2.1.0 / W5 | FM-032 | [偏好确认](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) | [PLAN](../plans/v2.1.0/FM-032/PLAN.md) · Draft / 未批 · 3/17/28 | M1＋30 | 待验 · `live` | 无 | 无 / 未验 | [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) · Open |
| 2.1.0 / W5 | FM-033 | [引擎隔离](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) | [PLAN](../plans/v2.1.0/FM-033/PLAN.md) · Draft / 未批 · 3/11/19 | M1＋32 | 待验 · `live` | 无 | 无 / 未验 | [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) · Open |
| 2.1.0 / W5 | FM-036 | [采集恢复](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) | [PLAN](../plans/v2.1.0/FM-036/PLAN.md) · Draft / 未批 · 3/12/21 | M1＋35 | 待验 · `live` | 无 | 无 / 未验 | [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) · Open |
| 2.1.0 / W5 | FM-034 | [删除清理](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) | [PLAN](../plans/v2.1.0/FM-034/PLAN.md) · Draft / 未批 · 3/11/18 | M1＋33 | 待验 · `live` | 无 | 无 / 未验 | [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69) · Open |
| 2.1.0 / W5 | FM-037 | [报告引文](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) | [PLAN](../plans/v2.1.0/FM-037/PLAN.md) · Draft / 未批 · 3/17/27 | M1＋36、31 | 待验 · `live` | 无 | 无 / 未验 | [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) · Open |
| 2.1.0 / W5 | FM-061 | [事项记忆](../issue/FM-061-限定自托管事项记忆与来源授权.md) | [PLAN](../plans/v2.1.0/FM-061/PLAN.md) · Draft / 未批 · 3/26/35 | M1＋19、33、52 | 待验 · `live` | 无 | 无 / 未验 | [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) · Open |
| 2.1.0 / W6 | FM-059 | [存量迁移](../issue/FM-059-核验旧服务端数据迁移与回切.md) | [PLAN](../plans/v2.1.0/FM-059/PLAN.md) · Draft / 未批 · 3/8/11 | M1＋24、52、53、54 | 待验 · `live` | 无 | 无 / 未验 | [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) · Open |
| 2.1.0 / W6 | FM-060 | [百票冷启动](../issue/FM-060-联验百票冷启动与未知外部效果.md) | [PLAN](../plans/v2.1.0/FM-060/PLAN.md) · Draft / 未批 · 3/12/28 | M1＋27、42、43、56、57、58、59、61 | 待验 · `live` | 无 | 无 / 未验 | [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) · Open |
| 2.1.0 / W7 | FM-044 | [评测委托](../issue/FM-044-实测团队评测委托与试验目录隔离.md) | [PLAN](../plans/v2.1.0/FM-044/PLAN.md) · Draft / 未批 · 2/7/9 | M2＋10 | 待验 · `regression` | 无 | 无 / 未验 | [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) · Open |
| 2.1.0 / W7 | FM-048 | [工程检查](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) | [PLAN](../plans/v2.1.0/FM-048/PLAN.md) · Draft / 未批 · 2/7/9 | M2＋06、07 | 待验 · `regression` | 无 | 无 / 未验 | [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) · Open |
| 2.1.0 / W7 | FM-045 | [评分分母](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) | [PLAN](../plans/v2.1.0/FM-045/PLAN.md) · Draft / 未批 · 3/15/26 | M2＋38、44 | 待验 · `regression` | 无 | 无 / 未验 | [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) · Open |
| 2.1.0 / W7 | FM-046 | [回归发布](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) | [PLAN](../plans/v2.1.0/FM-046/PLAN.md) · Draft / 未批 · 4/15/26 | M2＋43、45 | 待验 · `regression` | 无 | 无 / 未验 | [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) · Open |
| 2.1.0 / W7 | FM-047 | [证据导出](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) | [PLAN](../plans/v2.1.0/FM-047/PLAN.md) · Draft / 未批 · 3/11/18 | M2＋45 | 待验 · `regression` | 无 | 无 / 未验 | [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82) · Open |
| 2.1.0 / W8 | FM-049 | [全量验收](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) | [PLAN](../plans/v2.1.0/FM-049/PLAN.md) · Draft / 未批 · 3/9/13 | M2＋27、34、37、39、42、46、47、48、60 | 待验 · `regression` | 无 | 无 / 未验 | [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) · Open |

本次停在 61 份 PLAN 评审。通过书面批准且核实前置与环境后，才能另行领取 Ready 项。派生图及未来 Goal 不得替代授权与前置证据。
