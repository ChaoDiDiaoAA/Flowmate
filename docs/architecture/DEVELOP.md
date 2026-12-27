# DEVELOP.md — Flowmate 开发总控与演进历程

> **开发范式**：Issue-Driven（任务图驱动） + Contract-First（契约优先） + pstack 双循环验证（Inner Loop 实机举证 + Outer Loop 验证地图演化）
> **协同仓库**：[ChaoDiDiaoAA/Flowmate](https://github.com/ChaoDiDiaoAA/Flowmate) · v2.2.8
> **架构总纲**：[ARCHITECTURE_AND_PLAN.md](ARCHITECTURE_AND_PLAN.md) ｜ **Goal 提示词**：[全量、分波与单项](GOAL_PROMPTS.md) ｜ **交互式 DAG**：[issue-dag.html](issue-dag.html)
> **任务规格模板**：[Issue](C:/Users/yyc/.codex/instructions/github-issue-template.md) · [本地唯一规格](../issue/) ｜ **实施计划模板**：[PLAN.md](C:/Users/yyc/.codex/instructions/PLAN.md)。实施与测试合并在 [76 份独立计划](../plans/v2.2/) 中。不另建同任务 SPEC。
> **技能库**：`C:/Users/yyc/.codex/plugins/cache/cursor-plugins/pstack/0.15.51/skills/` ｜ **项目验证 Skill**：`.agents/skills/verify-flowmate/SKILL.md` 桌面与四端演示配方 ｜ **证据目录**：`docs/verification/`，已验项见第五章
> **交付门禁**：按全量 Goal 授权执行本地等价检查、实机、OCR 及自动合并，不执行远程 CI。独立企业试点与正式发布另核准。
> **当前状态**：v2.2.8 W9 工程回归已执行。76 项已关闭。G8、G16 按本轮授权通过。独立财务签认留在生产上线前。实体手机单列待补测，不阻塞 #84。#89 TC-10 至 TC-12、#95 TC-11 至 TC-13 已获准单列补测，不阻塞。未执行远程 CI，未发布。

**从哪里读起。** 先看第五章的授权、依赖与证据，再从第二章进入规格。无任务前置的是 01 和 03。01 扩展验证入口，03 独立复现老故障。02 已完成四端静态基线，正式业务路径按各波验收。

## 一、并行 / 串行依赖编排图（DAG）

- **Serial-Gate** 控制共享契约、存储、业务决定、部署和集成。只阻断依赖其结果的任务和要求该结果的里程碑。
- **Parallel** 允许独立调查和隔离验证。代码默认串行写入，禁止额外 Worktree。一个目录不允许多名责任人抢改。
- **pstack Gate** 检查基线、失败反例、实机副作用和清理。缺证不得宣称通过。

**读图。** 两位数字表示 FM 编号。括号列全部直接前置，连线表示真实依赖。验证排位仅指隔离资源先后。完整交互视图见 [任务图](issue-dag.html)。W0–W9 是波次，W01–W12 是原验收编号。FM-231 等三位数演示申请只在用例内生效，不是研发任务。

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","mainBkg":"#ffffff","primaryTextColor":"#172033","lineColor":"#64748b","clusterBkg":"#ffffff","clusterBorder":"#cbd5e1","titleColor":"#172033","edgeLabelBackground":"#ffffff","fontSize":"14px"},"themeCSS":":root, svg { background: #ffffff !important; background-color: #ffffff !important; } .cluster rect { fill: #ffffff !important; } .edgeLabel, .edgeLabel rect, .labelBkg { background-color: #ffffff !important; fill: #ffffff !important; }","flowchart":{"subGraphTitleMargin":{"top":1,"bottom":13},"nodeSpacing":24,"rankSpacing":22,"padding":5,"htmlLabels":false,"curve":"linear","diagramPadding":7,"useMaxWidth":true}}}%%
flowchart TD
  subgraph W0["W0 · 验证基线"]
    I1["01 隔离入口 V〔无〕"]:::verify
    I3["03 技能回归 K〔无〕"]:::verify
    I2["02 四端基线 V〔01〕"]:::verify
  end
  subgraph W1["W1 · 端与契约"]
    I4["04 Web选型 A〔01〕"]:::verify
    I12["12 材料实验 I〔01〕"]:::verify
    I5["05 共享界面 U〔02〕"]:::laneU
    I6["06 Web导航 U〔05〕"]:::laneU
    I7["07 桌面导航 D〔05〕"]:::laneD
    I8["08 登录成员 A〔04、06〕"]:::serial
    I9["09 统一受理 A〔08、07〕"]:::serial
    I10["10 对象授权 A〔09〕"]:::laneA
    I11["11 归属迁移 S〔09〕"]:::serial
  end
  subgraph W2["W2 · 双模式与存储"]
    I50["50 本地启动 L〔01〕"]:::verify
    I51["51 容器接线 Z〔01〕"]:::serial
    I52["52 业务专库 S〔11、51〕"]:::serial
    I53["53 原生卷 N〔50、51〕"]:::verify
    I54["54 执行许可 T〔09、52、53〕"]:::serial
  end
  subgraph W3["W3 · 单票与待办"]
    I13["13 原件绑定 I〔10、11、12、52〕"]:::laneI
    I28["28 私有目录 S〔10、11〕"]:::laneS
    I14["14 证据定位 I〔13〕"]:::laneI
    I19["19 固定票组 B〔13、54〕"]:::laneB
    I15["15 单票候选 I〔14、03〕"]:::laneI
    I16["16 人工复核 I〔15〕"]:::serial
    I20["20 逐票调度 B〔19、15〕"]:::laneB
    I21["21 指派待办 B〔20〕"]:::laneB
    I22["22 补料回执 B〔21〕"]:::serial
  end
  subgraph W4["W4 · 批次与资源"]
    I18["18 台账汇总 F〔16〕"]:::laneF
    I26["26 逐票处置 B〔16、20〕"]:::serial
    I23["23 停止续跑 B〔22、54〕"]:::serial
    I25["25 设备审批 D〔19〕"]:::laneD
    I39["39 提示版本 P〔10〕"]:::laneP
    I40["40 技能试用 K〔03、10〕"]:::laneK
    I38["38 模型配置 C〔10〕"]:::laneC
    I41["41 扩展实例 K〔40〕"]:::serial
    I55["55 派发对账 Q〔19、20、54〕"]:::serial
    I58["58 资源交接 P〔13、52〕"]:::laneP
    I17["17 结果领取 I〔16〕"]:::laneI
    I56["56 恢复中心 D〔07、23、54、55〕"]:::laneD
    I57["57 输入队列 Q〔55〕"]:::laneQ
    I62["62 来源资格 A〔10、13、16、26、52〕"]:::laneA
    I24["24 原结果补投 C〔19、55、57〕"]:::laneC
    I27["27 批次联验 V〔17、18、23、24、25、26、56、58〕"]:::verify
  end
  subgraph W5["W5 · 会话与研究"]
    I29["29 会话目录 W〔28、13〕"]:::laneW
    I35["35 研究计划 R〔14〕"]:::laneR
    I30["30 跨页保持 W〔29〕"]:::laneW
    I63["63 事务与许可 S〔62、54〕"]:::laneS
    I42["42 子助手 K〔19、41〕"]:::laneK
    I43["43 运行时间线 E〔19、30〕"]:::laneE
    I31["31 历史回放 H〔30、14〕"]:::laneH
    I32["32 偏好确认 W〔30〕"]:::laneW
    I33["33 引擎隔离 W〔32〕"]:::laneW
    I36["36 采集恢复 R〔35〕"]:::laneR
    I34["34 删除清理 W〔33〕"]:::serial
    I37["37 报告引文 R〔36、31〕"]:::laneR
    I61["61 事项记忆 H〔19、33、52〕"]:::laneH
  end
  subgraph W6["W6 · 迁移与百票联验"]
    I59["59 存量迁移 Z〔24、52、53、54〕"]:::verify
    I60["60 百票冷启动 V〔27、42、43、56、57、58、59、61〕"]:::verify
  end
  subgraph W7["W7 · 评测回归"]
    I44["44 评测委托 E〔10〕"]:::verify
    I48["48 工程检查 V〔06、07〕"]:::verify
    I45["45 评分分母 E〔38、44〕"]:::laneE
    I64["64 连接与身份 A〔63、08、10〕"]:::laneA
    I46["46 回归发布 E〔43、45〕"]:::serial
    I47["47 证据导出 X〔45〕"]:::laneX
  end
  subgraph W8["W8 · 企业 OA 接入"]
    I65["65 飞书适配 FS〔64〕"]:::laneFS
    I66["66 钉钉适配 DT〔64〕"]:::laneDT
    I67["67 原单对账 O〔65、66〕"]:::serial
    I68["68 申请确认 O〔62、67、29〕"]:::serial
    I69["69 单次发送 Q〔68、65、66〕"]:::serial
    I70["70 事件核验 O〔67、69〕"]:::serial
    I71["71 结果回写 H〔70、30、26、18〕"]:::serial
    I72["72 财务审批台 U〔71、06、07、43〕"]:::laneU
    I73["73 个人申请 W〔71、21、22、30〕"]:::laneW
    I74["74 双平台故障 V〔72、73、60、48〕"]:::verify
    I75["75 授权试点 Z〔74、64〕"]:::verify
    I76["76 停写恢复 Z〔75、59〕"]:::verify
  end
  subgraph W9["W9 · 全量收口"]
    I49["49 全量验收 V〔27、34、37、39、42、46、47、48、60、76〕"]:::verify
  end
  I1 --> I2
  I1 --> I4
  I1 --> I12
  I2 --> I5
  I5 --> I6
  I5 --> I7
  I4 --> I8
  I6 --> I8
  I8 --> I9
  I7 --> I9
  I9 --> I10
  I9 --> I11
  I1 --> I50
  I1 --> I51
  I11 --> I52
  I51 --> I52
  I50 --> I53
  I51 --> I53
  I9 --> I54
  I52 --> I54
  I53 --> I54
  I10 --> I13
  I11 --> I13
  I12 --> I13
  I52 --> I13
  I10 --> I28
  I11 --> I28
  I13 --> I14
  I13 --> I19
  I54 --> I19
  I14 --> I15
  I3 --> I15
  I15 --> I16
  I19 --> I20
  I15 --> I20
  I20 --> I21
  I21 --> I22
  I16 --> I18
  I16 --> I26
  I20 --> I26
  I22 --> I23
  I54 --> I23
  I19 --> I25
  I10 --> I39
  I3 --> I40
  I10 --> I40
  I10 --> I38
  I40 --> I41
  I19 --> I55
  I20 --> I55
  I54 --> I55
  I13 --> I58
  I52 --> I58
  I16 --> I17
  I7 --> I56
  I23 --> I56
  I54 --> I56
  I55 --> I56
  I55 --> I57
  I10 --> I62
  I13 --> I62
  I16 --> I62
  I26 --> I62
  I52 --> I62
  I19 --> I24
  I55 --> I24
  I57 --> I24
  I17 --> I27
  I18 --> I27
  I23 --> I27
  I24 --> I27
  I25 --> I27
  I26 --> I27
  I56 --> I27
  I58 --> I27
  I28 --> I29
  I13 --> I29
  I14 --> I35
  I29 --> I30
  I62 --> I63
  I54 --> I63
  I19 --> I42
  I41 --> I42
  I19 --> I43
  I30 --> I43
  I30 --> I31
  I14 --> I31
  I30 --> I32
  I32 --> I33
  I35 --> I36
  I33 --> I34
  I36 --> I37
  I31 --> I37
  I19 --> I61
  I33 --> I61
  I52 --> I61
  I24 --> I59
  I52 --> I59
  I53 --> I59
  I54 --> I59
  I27 --> I60
  I42 --> I60
  I43 --> I60
  I56 --> I60
  I57 --> I60
  I58 --> I60
  I59 --> I60
  I61 --> I60
  I10 --> I44
  I6 --> I48
  I7 --> I48
  I38 --> I45
  I44 --> I45
  I63 --> I64
  I8 --> I64
  I10 --> I64
  I43 --> I46
  I45 --> I46
  I45 --> I47
  I64 --> I65
  I64 --> I66
  I65 --> I67
  I66 --> I67
  I62 --> I68
  I67 --> I68
  I29 --> I68
  I68 --> I69
  I65 --> I69
  I66 --> I69
  I67 --> I70
  I69 --> I70
  I70 --> I71
  I30 --> I71
  I26 --> I71
  I18 --> I71
  I71 --> I72
  I6 --> I72
  I7 --> I72
  I43 --> I72
  I71 --> I73
  I21 --> I73
  I22 --> I73
  I30 --> I73
  I72 --> I74
  I73 --> I74
  I60 --> I74
  I48 --> I74
  I74 --> I75
  I64 --> I75
  I75 --> I76
  I59 --> I76
  I27 --> I49
  I34 --> I49
  I37 --> I49
  I39 --> I49
  I42 --> I49
  I46 --> I49
  I47 --> I49
  I48 --> I49
  I60 --> I49
  I76 --> I49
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
  classDef laneFS,laneDT,laneO fill:#e0f2fe,stroke:#0369a1,color:#172033
  style W0 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W1 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W2 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W3 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W4 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W5 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W6 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W7 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W8 fill:#ffffff,stroke:#94a3b8,color:#172033
  style W9 fill:#ffffff,stroke:#94a3b8,color:#172033
```

**配色图例**：红色“门”为串行决定，紫色“验”为验证门禁，蓝色与绿色等模块色按泳道字母区分，琥珀色为待确认的后续 Wave。颜色只标主要职责。标“门”的节点可以和独立任务并行准备，最终写入及放行必须由指定责任人串行完成。

**分波表。** “＋”表示同轮隔离验证，“→”表示建议的资源使用顺序。每波按各自最后一个必要结果收口。数字上限以两个独立执行环境、两名独立负责角色和已批准的输入为条件。未落实隔离时退回单路。没有获批 PLAN 时可实施数为 0。

| Wave                    | 最大并行度 | 可并行任务                                                                     | 串行阻断点 / 解锁条件                                                                                           |
| ----------------------- | ---------: | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| W0 · M0 验证基线       |          2 | 01＋03 → 02                                                                   | 01 交出可清理环境后启动 02。03 的四例须复验，M0 明确已知失败及影响。                                            |
| W1 · M1 端与契约       |          2 | 04＋12 → 05 → 06＋07 → 08 → 09 → 10＋11                                   | M0 通过，08 等 04、06，09 等 07、08。10 核验权限，11 交付兼容基线。                                             |
| W2 · M1 双模式与存储   |          2 | 50＋51 → 52＋53 → 54                                                         | 50 与 51 分离主机资源。52 另需 11，53 需 50、51。54 需两库与 09，查状态不触发执行。                             |
| W3 · M1 单票与待办     |          2 | 13＋28 → 14＋19 → 15 → 16＋20 → 21 → 22                                   | 13 需 10、11、12 和 52，19 另需 54。16、22、28 各自出证后与 W2 收口 M1。                                        |
| W4 · M2 批次与资源     |          2 | 18＋26 → 23＋25 → 39＋40 → 38＋41 → 55＋58 → 17＋56 → 57＋62 → 24 → 27 | M1 通过。55、57、24 分开验证派发、输入、投递。27 汇合 17、18、23–26、56、58。 62 在 26 之后核定申请资格。      |
| W5 · M2 会话与研究     |          2 | 29＋35 → 30＋63 → 42＋43 → 31＋32 → 33＋36 → 34＋37 → 61                 | 29、35 可与 W4 按条件交错，42 依赖 41，61 依赖 19、33、52。交给 W6 联合验收。 63 只在隔离库验证三项许可。       |
| W6 · M2 迁移与百票联验 |          1 | 59 → 60                                                                       | 59 先检查旧环境适用性。60 接受 27、42、43、56–59、61 与原绑定证据后完成 M2。                                   |
| W7 · M3 评测回归       |          2 | 44＋48 → 45＋64 → 46＋47                                                     | M2 通过。45 同时需要 38、44，46 另等 43。48 的工程检查独立出证。 64 核定应用与组织范围。                        |
| W8 · M3 企业 OA 接入   |          2 | 65＋66 → 67 → 68 → 69 → 70 → 71 → 72＋73 → 74 → 75 → 76               | 适配器分平台验证。先只读，再验唯一发送与结果回写。74 完成隔离对照后，75 才可按独立授权试点。76 收口在途与停写。 |
| W9 · M3 全量收口       |          1 | 49                                                                             | 49 核对原九项和 76 的同版证据，再合并全部 Wave 外环结论。                                                       |

**排位依据。** 76 个节点、161 条直接依赖、218 个实施单元、959 项 AC、1432 个 TC。按直接边核出 1492 对先后关系。遍历 2850 个任务对，检查 407 个独占路径。43 对可隔离并行，49 轮为验证排位，不承诺并发编码。

**关键交接。** 26 交接处置凭证给 62，63 用隔离 PG 验证事务，64 核实人员和连接。65、66 先分平台检查，67 汇合两份只读证据。68–71 依次处理确认、发送、核验和写回。72 与 73 只读共享投影。74 汇总隔离结果，75 按独立许可试点，76 复核在途。49 在 W9 总验。

| 移除放行凭证 | 受影响后继数 | 仍能独立做的核对                         |
| ------------ | -----------: | ---------------------------------------- |
| FM-003       |           35 | 手动自举 01，保留技能历史记录            |
| FM-051       |           53 | 本地 50 的原库与无 Docker 测试           |
| FM-052       |           51 | 53 的隔离原生卷绑定检查                  |
| FM-054       |           34 | 28 的私人目录契约                        |
| FM-024       |            7 | 37 的研究报告交付                        |
| FM-059       |            5 | 61 的记忆撤权                            |
| FM-060       |            4 | 只读复核已有评测样本，不越过 M2 实机门禁 |

**泳道交接。** 每个字母对应一类责任，具体人员待独立计划落实。只有前置、角色、文件、运行实例和测试资源都独立时才配对。

| 泳道与责任角色           | 只读输入 → 独占成果 → 接收方                                                            | 隔离资源与禁写点                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| V 验证协调者             | 现有命令、样例 → 01、02 环境与夹具，27 联验，48 检查，49 总验 → 各波。60 汇合恢复证据。 | 独立进程、证据和测试副本。禁止为过验修改产品。 新增 74 只修改各自领域路径。                       |
| A 接入与契约协调者       | 04 部署实验 → 08 主体、09 受理与入口、10 权限 → I、S、W                                 | 两组织两客户端。禁止代写迁移。 新增 62、64 只修改各自领域路径。                                   |
| U 公共界面与 Web 负责人  | 静态站 → 05 组件与导出、06 路由 → D 和各业务视图                                        | 单独浏览器资料。禁止改桌面主进程。 新增 72 只修改各自领域路径。                                   |
| D 桌面与设备负责人       | 05 视图、19 事项 → 07 导航、25 单次授权 → 09、27。56 负责恢复中心。                     | 专用 Electron 与测试窗口。禁止自行扩展 IPC 白名单。                                               |
| S 存储与目录负责人       | 09 契约、10 授权 → 11 归属迁移、28 私有目录 → 13、29。52 负责 PG 业务迁移序列。         | 每次试迁移复制旧库。目录模块不得另占迁移序号。 新增 63 只修改各自领域路径。                       |
| I 发票负责人             | 12 接收实验 → 13–17 版本、证据、候选、决定、交付 → F、B                                | 独立材料根及导出目录。不改事项协调器。                                                            |
| F 台账负责人             | 16 有效决定 → 18 可复算汇总 → 27                                                        | 只读候选与接受记录，禁止回写票面。                                                                |
| B 持续事项负责人         | 13 票据、15 候选、16 决定 → 19–23 调度与待办、26 处置 → 27                             | 独立票组、待办和尝试。禁止替代人工接受。                                                          |
| C 自托管结果与模型负责人 | 原生结果与 10 授权 → 24 补投、38 模型 → 27、45                                          | 独立投递记录和凭据。原运行不能切换新的默认模型。                                                  |
| W 工作区与记忆负责人     | 28 目录 → 29、30 会话、32–34 偏好与清理 → 49                                           | 双用户、隔离的 Native 库及 OpenViking 空间。不改团队原件。 新增 73 只修改各自领域路径。           |
| H 历史与事项记忆负责人   | 14 原件、30 消息 → 31 回放证据 → 37。61 维护 Work 来源和权限。                          | 只读历史快照，禁止重跑推理。 新增 71 只修改各自领域路径。                                         |
| R 研究负责人             | 14 证据、31 历史 → 35–37 计划、采集和引文 → 49                                         | 单独研究快照和搜索预算。不复用个人记忆库。                                                        |
| P 提示词负责人           | 10 权限 → 39 已发布版本 → 49。58 负责版本资源续传。                                     | 隔离资源目录，不改运行中快照。                                                                    |
| K 技能与执行负责人       | 03 可选工具回归、10 权限 → 40–42 技能、扩展与委派 → 49                                 | 独立工具清单及设备预算，不改公共注册入口。                                                        |
| E 活动与评测负责人       | 43 运行事实、44 隔离实验 → 45 评分、46 回归基准 → 49                                    | 评测根与生产库分离，不改线上结果。                                                                |
| X 导出负责人             | 45 报告 → 47 脱敏导出与传输回执 → 49                                                    | 专属沙箱和测试授权，禁止改评分与发布版本。                                                        |
| L 本地宿主负责人         | 01 隔离根 → 50 本地启动修正 → 53、60                                                    | 只用本地副本，Host 与 ServiceOwner 互斥。                                                         |
| Z 部署与迁移负责人       | 51 三服务接线 → 52、53。59 旧实例退出 → 60                                              | 部署根 D:\docker\flowmate-pa，旧实例只能按切换批准转移一次写权。 新增 75、76 只修改各自领域路径。 |
| N 原生运行时负责人       | 50、51 → 53 绑定、原生检查点与写者 → 54、59                                             | 独占原卷和恢复检查。只读检查不得调用会写入的执行器。                                              |
| T 许可控制负责人         | 09、52、53 → 54 控制与原许可 → 19、23、55、56、59                                       | 本机控制器独占许可和 epoch。禁止共享运行中的测试实例。                                            |
| Q 派发与输入负责人       | 19、20、54 → 55 业务派发 → 57 输入队列 → 24 结果                                       | 不同原生库及工作区。队列控制不得修改结果投递。 新增 69 只修改各自领域路径。                       |
| FS 飞书适配负责人        | 64 → 原生定义、实例契约 → 67、69                                                        | 独立飞书测试组织，不操作钉钉。                                                                    |
| DT 钉钉适配负责人        | 64 → 模板与失败排查 → 67、69                                                            | 只读核实，禁止重发旧请求。                                                                        |
| O 审批领域负责人         | 67 原单核验，68 受理，70 事件                                                             | 只持有业务状态和查询权限，不能直接创建原生实例。                                                  |

**并行前检查。** 先区分只读调查、受控夹具、单写入者接线和实机联调。相同 Compose 项目、回环端口、PG 连接角色、测试工作区、活动卷、模型配额、设备、打包输出或设计节点不能同时变更。50 与 51 不共享根。52 和 53 只可分别用独立存储夹具，55 和 58 需要不同工作区。59 与 60 独占获准测试环境，顺序执行。任一前提缺失时退回单路。部署根固定为 `D:\docker\flowmate-pa`，本期不启用远端。模拟移除 06＋07 的独立构建输出后，两项拆开，复算由 49 轮变为 50 轮。

**共享写入与交接门禁。** G0–G8 保留原责任身份，G9–G11 约束本机服务、许可与恢复。G12–G16 核验 OA。共享输入变更只重新核对受影响消费者，保留原始失败记录。

| 门禁与唯一收口人    | 输入、接线与通过证据                                                                                                                | 失败影响、恢复与解锁                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| G0 · V 基线        | 01 自举、02 四端样本、03 四例。检查启动、探测、驱动、清理与失败重放。                                                               | 基线不全不得验收 M0。恢复环境并重放失败样例。03 未修复时 15、40 保持阻塞。                                |
| G1 · U 前端        | 05 独占根依赖、共享导出与主题。06 管 Web 注册，07 管桌面导航。实际构建两端并比对焦点、布局与失联状态。                              | 不兼容时恢复已验证的组件边界。06、07 各自交接，不允许业务泳道抢改入口。                                   |
| G2 · A 契约        | 04 和 08 确定可信主体。09 收口 `apps/composition.ts`、`apps/host/dispatch.ts`、IPC、HTTP 与公共导出。双客户端重放只得一份回执。 | 主体或意图不一致先拒绝。复核原操作后解锁 10、11。后续模块只提交获准的领域接口，公共注册仍归 09 的协调者。 |
| G3 · S 存储        | 10 确认主体授权，11 独占本地迁移。13 还要 12、52，28 核对私有目录。                                                                 | 错配、丢失原始归属或旧修订写入成功时停止。恢复副本后复测。                                                |
| G4 · B 交接        | 16 决定、22 补件、28 目录各自出证。双主体双客户端验证无越权、错投和重复写入。                                                       | 与 G9、G10 核对 M1。保存不能绕过执行门禁。停稳后显式继续。                                                |
| G5 · V 批次        | 23 停止、26 处置、56 恢复与 58 资源一并交付，27 对照 8 个直接前置。                                                                 | 处置未完或在途写入未收口时禁止结项。恢复原执行归属后复测。独立研究不必等待 27。                           |
| G6 · V 四端        | 27、34、37、39、42、43、61 提交同版证据，另需 G11 冷启联验才可通过 M2。                                                             | M2 所需实机证据不全时，受影响功能补测后再开放 M3。                                                        |
| G7 · E 回归        | 44 隔离后，45 查分母，46 核对同版审核与回归，47 核对外发权限，48 独立核对适用作业。                                                 | 旧样本、传输未知或零作业不得放行 49。按原执行号回查并复跑受影响检查。                                     |
| G8 · V 总验        | 49 核对原九项和 76 的同版证据，再合并全部 Wave 外环结论。                                                                           | 缺证阻止总验。研发授权与生产发布分开。                                                                    |
| G9 · Z 本地与部署  | 核验 50 无 Docker、51 本机三服务与无公网入口、52 PG 回滚、53 原卷互斥及格式。                                                       | 缺引擎只阻塞对应实机项目，禁用替代空卷。恢复原身份后准许 54。                                             |
| G10 · T 执行许可   | 54 在 M1 核对 OFF、enable 和选择。M2 再检查 55 的旧租约、57 的控制回查及 24 同结果补投。                                            | 旧代次、身份错误或未知效果拦截外发。只有第一段通过才放行 19，第二段供 27、60。                            |
| G11 · V 切换与恢复 | 59 证明旧写者退出或确认无迁移。60 独占隔离机，核对百票和 40 项专项验收。                                                            | 旧实例不可达时不得当作无数据。未决外发、重复写入或缺卷阻止 M2 通过。                                      |
| G12 · S 来源与存储 | 处置资格、双平台费用占用、PG 迁移与三项许可。                                                                                       | 无可信交接时只允许自托管来源。                                                                            |
| G13 · A 只读核验   | 分企业核对模板、身份、原单和失权。两端创建次数均为零。                                                                              | 连接异常时停止该端，另一端可独立核对。                                                                    |
| G14 · O 受理与回写 | 一次确认、一条发送意图，先核验详情再回写同版记录。                                                                                  | 未知结果只查原单，旧事件零覆盖。                                                                          |
| G15 · V 四端与故障 | 四端按权限读取同一申请。隔离环境逐项覆盖 O 和 OA-D。                                                                                | 缺少的真实验证移交 75，不能登记为已通过。                                                                 |
| G16 · Z 试点与停写 | 核查两端独立签认与一笔低额无支付试点。演练断电和撤权。                                                                              | 未获企业授权时保留阻塞。不得自动发单或发布。                                                              |

## 二、总体任务追踪总表（Issue / SPEC 映射）

表中各项均待本版批准。并行列指隔离调查或验证，同一工作区写入串行。完整文件范围以规格为准。

| Wave | 任务 / 规格链接                                                                                                                          | 执行属性         | 模块 / 写入范围                                                           | 前置依赖                               | 并行兄弟       | 核心验收                                                                                       | 状态 / PR / 证据               |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------- | -------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------- | ------------------------------ |
| W0   | [FM-001 隔离入口](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)       | V · pstack Gate | `.agents/skills/verify-flowmate/SKILL.md` 等 6 项                       | 无                                     | 03             | 第二次清理后无遗留进程，已有文件不变。                                                         | 已交付 / PR #112 / 主线通过 |
| W0   | [FM-003 技能回归](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38)   | K · pstack Gate | `packages/core/src/skill-hub/capability-map.ts` 等 6 项                 | 无                                     | 01、02         | available、missing、empty、error 均回归，四者分别查工具授权和真实返回。                        | 已交付 / PR #114 / 主线通过 |
| W0   | [FM-002 四端基线](../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37)             | V · pstack Gate | `tests/support/finance-scenarios.ts` 等 3 项                            | 01                                     | 03             | 原 49 个入口及四端 OA 各有终端标识，97 个样例可独立定位。                                      | 已交付 / PR #115 / 主线通过 |
| W1   | [FM-004 Web选型](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39)     | A · pstack Gate | `tests/experiments/web-authority.integration.test.ts` 等 2 项           | 01                                     | 12             | 两组实验都保留原数据与拒绝数，未达标就不推荐。                                                 | 已交付 / PR #117 / 主线通过 |
| W1   | [FM-012 材料实验](../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)           | I · pstack Gate | `tests/experiments/material-intake.integration.test.ts` 等 2 项         | 01                                     | 04、05、08、09 | 两份同名原件可按 ID 追到各自版本，失败材料不进入候选集合。                                     | 已交付 / PR #118 / 主线通过 |
| W1   | [FM-005 共享界面](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)       | U · Parallel    | `package.json` 等 11 项                                                 | 02                                     | 12             | 替换业务对象再渲染，旧草稿不串用，外层文档不横滚。                                             | 已交付 / PR #119 / 主线通过 |
| W1   | [FM-006 Web导航](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)         | U · Parallel    | `apps/web/package.json` 等 8 项                                         | 05                                     | 07             | 刷新同一深链接后仍回到获准区域，未接入时没有模拟成功。                                         | 已交付 / PR #120 / 主线通过 |
| W1   | [FM-007 桌面导航](../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)           | D · Parallel    | `apps/desktop/renderer/src/app.tsx` 等 8 项                             | 05                                     | 06             | 断开后台服务前后写入者数量不增加，旧回包不进入新窗口。                                         | 已交付 / PR #121 / 主线通过 |
| W1   | [FM-008 登录成员](../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)               | A · Serial-Gate | `apps/web/src/auth/` 等 5 项                                            | 04、06                                 | 12             | 伪造身份、过期和跨组织请求无法读取受限资料。                                                   | 已交付 / PR #122 / 主线通过 |
| W1   | [FM-009 统一受理](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)          | A · Serial-Gate | `apps/composition.ts` 等 15 项                                          | 08、07                                 | 12             | 同一意图只有一笔回执，旧连接不触发新提交。                                                     | 已交付 / PR #123 / 主线通过 |
| W1   | [FM-010 对象授权](../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)           | A · Parallel    | `packages/core/src/access/` 等 6 项                                     | 09                                     | 11             | 相同票号在不同主体下只返回获准字段。                                                           | 已交付 / PR #124 / 主线通过 |
| W1   | [FM-011 归属迁移](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)       | S · Serial-Gate | `packages/core/src/storage/bootstrap.ts` 等 6 项                        | 09                                     | 10             | 合法一条通过，三种归属错配全部拒绝，旧修订更新影响零行。                                       | 已交付 / PR #126 / 主线通过 |
| W2   | [FM-050 本地启动](../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)                 | L · pstack Gate | `apps/local-durable-runtime.ts` 等 3 项                                 | 01                                     | 51             | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。                               | 已交付 / PR #128 / 主线通过 |
| W2   | [FM-051 容器接线](../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)             | Z · Serial-Gate | `deploy/self-hosted/` 等 4 项                                           | 01                                     | 50             | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。                        | 已交付 / PR #130 / 主线通过 |
| W2   | [FM-052 业务专库](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)           | S · Serial-Gate | `packages/core/src/storage/self-hosted/` 等 3 项                        | 11、51                                 | 53             | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。                       | 已交付 / PR #131 / 主线通过 |
| W2   | [FM-053 原生卷](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88)                   | N · pstack Gate | `apps/cloud-runtime-storage.ts` 等 3 项                                 | 50、51                                 | 52             | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。    | 已交付 / PR #132 / 主线通过 |
| W2   | [FM-054 执行许可](../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)             | T · Serial-Gate | `packages/contracts/src/pa-control.ts` 等 4 项                          | 09、52、53                             | 无             | 只读及重复启用均不调度旧事项，逐项选择有独立结果，旧 epoch 外发次数为零。                      | 已交付 / PR #140 / 电源待补测 |
| W3   | [FM-013 原件绑定](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)         | I · Parallel    | `packages/data/src/documents.ts` 等 9 项                                | 10、11、12、52                         | 28             | 同名两版均在，失败项可定位且不会污染可处理集合。                                               | 已交付 / PR #133 / 主线通过 |
| W3   | [FM-028 私有目录](../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)         | S · Parallel    | `apps/desktop/renderer/src/workspace.tsx` 等 8 项                       | 10、11                                 | 13、15、21、22 | 改名保持 ID，跨组织无结果，空名或超长输入不写入。                                              | 已交付 / PR #134 / 主线通过 |
| W3   | [FM-014 证据定位](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49)       | I · Parallel    | `apps/desktop/renderer/src/invoice-evidence.ts` 等 6 项                 | 13                                     | 19             | 同一引用切换页面后位置不变，失权后原文不可见。                                                 | 已交付 / PR #135 / 主线通过 |
| W3   | [FM-019 固定票组](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)         | B · Parallel    | `packages/core/src/personal-agent/invoice-work.ts` 等 8 项              | 13、54                                 | 14             | 重复创建只返回原 Work，历史材料集合不扩大。                                                    | 已交付 / PR #142 / 主线通过 |
| W3   | [FM-015 单票候选](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50)         | I · Parallel    | `packages/employee-invoice/src/tools/save_invoice_candidate.ts` 等 6 项 | 14、03                                 | 28             | 缺税号保持未知，金额能复算，保存成功才出现候选 ID。                                            | 已交付 / PR #136 / 主线通过 |
| W3   | [FM-016 人工复核](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51)       | I · Serial-Gate | `packages/core/src/invoice-edit/service.ts` 等 6 项                     | 15                                     | 20             | 陈旧决定零写入，同一保存请求仅增加一个版本。                                                   | 已交付 / PR #137 / 主线通过 |
| W3   | [FM-020 逐票调度](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55)           | B · Parallel    | `apps/personal-agent.ts` 等 7 项                                        | 19、15                                 | 16             | 一个待办、一张独立候选，失败条目不阻塞另一票。                                                 | 已交付 / PR #143 / 主线通过 |
| W3   | [FM-021 指派待办](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56)         | B · Parallel    | `apps/web-api/src/assignments/` 等 6 项                                 | 20                                     | 28             | 更换办理人后原用户列表、直达与写入均失效。                                                     | 已交付 / PR #144 / 主线通过 |
| W3   | [FM-022 补料回执](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57)       | B · Serial-Gate | `apps/web/src/supplement/` 等 6 项                                      | 21                                     | 28             | 模拟丢响应后仍只有一条说明，另一浏览器能查回。                                                 | 已交付 / PR #145 / 主线通过 |
| W4   | [FM-018 台账汇总](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53)       | F · Parallel    | `packages/core/src/jobs/invoice-ledger.ts` 等 5 项                      | 16                                     | 17、26         | 339 元票面不因接受变化，交付额随有效资格变化。                                                 | 已交付 / PR #148 / 主线通过 |
| W4   | [FM-026 逐票处置](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61)           | B · Serial-Gate | `packages/core/src/personal-agent/repository.ts` 等 6 项                | 16、20                                 | 18             | 错绑无写入，拒绝候选和未收口写入均不能提前结项。                                               | 已交付 / PR #149 / 主线通过 |
| W4   | [FM-023 停止续跑](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58)           | B · Serial-Gate | `packages/core/src/personal-agent/attempts.ts` 等 7 项                  | 22、54                                 | 17、25         | 过期继续失败，取消后旧回执仍可查。                                                             | 已交付 / PR #150 / 主线通过 |
| W4   | [FM-025 设备审批](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60)       | D · Parallel    | `packages/core/src/personal-agent/approval-wait.ts` 等 7 项             | 19                                     | 23、24、57     | 旧回执重放、错误设备或无桌面审批均零执行。                                                     | 已交付 / PR #151 / 主线通过 |
| W4   | [FM-039 提示版本](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74)       | P · Parallel    | `packages/core/src/prompt-templates.ts` 等 6 项                         | 10                                     | 38、40         | 并发发布只有匹配修订号的命令有效，旧运行可重放。                                               | 已交付 / PR #152 / 主线通过 |
| W4   | [FM-040 技能试用](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) | K · Parallel    | `apps/desktop/renderer/src/skills.tsx` 等 7 项                          | 03、10                                 | 39             | 17 个 ID 均有真实映射或明确缺口，缺口未解决不得验收。                                          | 已交付 / PR #153 / 主线通过 |
| W4   | [FM-038 模型配置](../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73)             | C · Parallel    | `packages/core/src/configuration/service.ts` 等 6 项                    | 10                                     | 30、39、41     | 变更后新请求生效，旧运行与另两种用途不被连带修改。                                             | 已交付 / PR #154 / 主线通过 |
| W4   | [FM-041 扩展实例](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76)     | K · Serial-Gate | `packages/core/src/extensions/service.ts` 等 6 项                       | 40                                     | 38             | 依赖检查可复现，未确认停止的实例不会提前消失。                                                 | 已交付 / PR #155 / 主线通过 |
| W4   | [FM-055 派发对账](../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)               | Q · Serial-Gate | `packages/core/src/self-hosted/dispatch/` 等 4 项                       | 19、20、54                             | 58             | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。 | 已交付 / PR #156 / 主线通过 |
| W4   | [FM-058 资源交接](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93)               | P · Parallel    | `apps/cloud-resource-upload.ts` 等 3 项                                 | 13、52                                 | 55             | 在完成前切换默认版本，原上传不替换为新版。重放结束操作不得生成第二个资源。                     | 已交付 / PR #157 / 主线通过 |
| W4   | [FM-017 结果领取](../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52)         | I · Parallel    | `apps/desktop/main/invoice-export.ts` 等 7 项                           | 16                                     | 18、23、56     | 三种格式可读，拒绝未授权旧链接，内容没有其他用户资料。                                         | 已交付 / PR #158 / 主线通过 |
| W4   | [FM-056 恢复中心](../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91)               | D · Parallel    | `apps/desktop/renderer/src/pa-recovery/` 等 2 项                        | 07、23、54、55                         | 17             | 跨模式同号 41 各自保存阶段。取消后另建关联事项，不允许恢复原终态。                             | 已交付 / PR #159 / 主线通过 |
| W4   | [FM-057 输入队列](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92)                 | Q · Parallel    | `apps/cloud-queue-authority.ts` 等 4 项                                 | 55                                     | 25、62         | 分别加入第 101 条、超长指令和其他票的 entryId，均应无新增输入。                                | 已交付 / PR #160 / 主线通过 |
| W4   | [FM-062 来源资格](../issue/FM-062-按原票和处置凭证核定可报销费用.md) [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97)             | A · Parallel    | `packages/contracts/src/oa-source.ts` 等 4 项                           | 10、13、16、26、52                     | 57             | 已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算。                           | 已交付 / PR #161 / 主线通过 |
| W4   | [FM-024 原结果补投](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)             | C · Parallel    | `apps/cloud-native-result-receiver.ts` 等 4 项                          | 19、55、57                             | 25             | W47 投递失败后只补原结果，收据唯一。不得重新调用模型。                                         | 已交付 / PR #162 / 主线通过 |
| W4   | [FM-027 批次联验](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)       | V · pstack Gate | `tests/journeys/batch-handoff.e2e.test.ts` 等 2 项                      | 17、18、23、24、25、26、56、58         | 37             | 三端查询与桌面决定一致，票据、候选、补料与交付统计可复算。                                     | 已交付 / PR #163 / 主线通过 |
| W5   | [FM-029 会话目录](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64)       | W · Parallel    | `packages/core/src/sessions/service.ts` 等 8 项                         | 28、13                                 | 35             | 取消不改变选中值，分支不覆盖原会话，归档不接受新输入。                                         | 已交付 / PR #165 / 主线通过 |
| W5   | [FM-035 研究计划](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70)   | R · Parallel    | `packages/core/src/research/workflow.ts` 等 6 项                        | 14                                     | 29             | 未确认无外部采集，旧计划不能启动新一次研究。                                                   | 已交付 / PR #166 / 主线通过 |
| W5   | [FM-030 跨页保持](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | W · Parallel    | `packages/core/src/sessions/input-ledger.ts` 等 8 项                    | 29                                     | 38、63         | 切页保留绑定，陈旧发送被拒绝，切用户后无旧消息或草稿。                                         | 已交付 / PR #167 / 主线通过 |
| W5   | [FM-063 事务与许可](../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) [#98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98)         | S · Parallel    | `packages/data/src/oa/migrations/` 等 4 项                              | 62、54                                 | 30             | 空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF。                                     | 已交付 / PR #168 / 主线通过 |
| W5   | [FM-042 子助手](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77)       | K · Parallel    | `packages/core/src/subagents.ts` 等 6 项                                | 19、41                                 | 43             | 只读委派无写操作，拒绝违规再次委派，未停止时占用仍可见。                                       | 已交付 / PR #169 / 主线通过 |
| W5   | [FM-043 运行时间线](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78)   | E · Parallel    | `packages/core/src/personal-agent/timeline.ts` 等 7 项                  | 19、30                                 | 42             | 重复事件不增加步骤，查询不发起执行，耗时可核对。                                               | 已交付 / PR #170 / 主线通过 |
| W5   | [FM-031 历史回放](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66)     | H · Parallel    | `packages/core/src/memory/history.ts` 等 9 项                           | 30、14                                 | 32             | 旧回答内容稳定，旧引用失权时不可打开，回放不增加模型调用。                                     | 已交付 / PR #171 / 主线通过 |
| W5   | [FM-032 偏好确认](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67)     | W · Parallel    | `apps/desktop/renderer/src/memory.tsx` 等 6 项                          | 30                                     | 31             | 同目录新会话只能得到获准偏好，检查点和原文不跨会话。                                           | 已交付 / PR #172 / 主线通过 |
| W5   | [FM-033 引擎隔离](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68)   | W · Parallel    | `packages/core/src/openviking/runtime.ts` 等 8 项                       | 32                                     | 36             | 在撤权与断线窗口内无越权注入、无全局回退。                                                     | 已交付 / PR #173 / 主线通过 |
| W5   | [FM-036 采集恢复](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71)         | R · Parallel    | `packages/core/src/research/read-tools.ts` 等 6 项                      | 35                                     | 33             | 中断恢复无重复副作用，越权与过期调用零新证据。                                                 | 已交付 / PR #174 / 主线通过 |
| W5   | [FM-034 删除清理](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69)   | W · Serial-Gate | `packages/core/src/openviking/sync.ts` 等 6 项                          | 33                                     | 37             | 重复清理和旧事件均不影响同名新目录。                                                           | 已交付 / PR #175 / 主线通过 |
| W5   | [FM-037 报告引文](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72)         | R · Parallel    | `packages/core/src/research/synthesis-tools.ts` 等 8 项                 | 36、31                                 | 27、34、61     | 部分结论可辨认，失效引文不开放，重复确认不产生第二版。                                         | 已交付 / PR #176 / 主线通过 |
| W5   | [FM-061 事项记忆](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96)               | H · Parallel    | `apps/cloud-openviking-transfer.ts` 等 7 项                             | 19、33、52                             | 37             | 撤销来源或更换实例后旧索引不允许复活偏好，默认不采集任何发票。                                 | 已交付 / PR #178 / 主线通过 |
| W6   | [FM-059 存量迁移](../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94)                 | Z · pstack Gate | `scripts/self-hosted/transfer-workspace.ts` 等 2 项                     | 24、52、53、54                         | 无             | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。         | 已交付 / PR #181 / 主线通过 |
| W6   | [FM-060 百票冷启动](../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95)             | V · pstack Gate | `tests/journeys/windows-pa-recovery.e2e.test.ts` 等 2 项                | 27、42、43、56、57、58、59、61         | 无             | 给 W47 注入已接收但响应丢失。补投同一 deliveryId，业务只见一个回执，模型增量为零。             | 已交付 / PR #182、#183 / 主线通过 |
| W7   | [FM-044 评测委托](../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79)             | E · pstack Gate | `tests/experiments/evaluation-delegation.integration.test.ts` 等 3 项   | 10                                     | 48             | 两组织结果互不可见，试验结束无在途写入。                                                       | 已交付 / PR #185 / 主线通过 |
| W7   | [FM-048 工程检查](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) | V · pstack Gate | `scripts/test.ts` 等 4 项                                               | 06、07                                 | 44、45         | 受控失败能阻断，零作业和缺凭据不显示为通过。                                                   | 已交付 / PR #186 / 主线通过 |
| W7   | [FM-045 评分分母](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80)       | E · Parallel    | `agent-eval/src/desktop/service.ts` 等 8 项                             | 38、44                                 | 48、64         | 39/40 能查到失败 T29，分母不同的用例不会共用比率。                                             | 已交付 / PR #187 / 主线通过 |
| W7   | [FM-064 连接与身份](../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) [#99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99)     | A · Parallel    | `apps/web-api/src/oa/connections.ts` 等 4 项                            | 63、08、10                             | 45             | 两个组织使用相同显示名，仅返回当前组织可见的模板与许可。                                       | 已交付 / PR #188 / 主线通过 |
| W7   | [FM-046 回归发布](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | E · Serial-Gate | `agent-eval/src/curation/feedback.ts` 等 7 项                           | 43、45                                 | 47             | 旧门禁不能发布新版本，原始失败可追溯。                                                         | 已交付 / PR #189 / 主线通过 |
| W7   | [FM-047 证据导出](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82)     | X · Parallel    | `agent-eval/src/langfuse/export.ts` 等 7 项                             | 45                                     | 46             | 原始秘密标记未出现在传输内容，失败不丢原报告。                                                 | 已交付 / PR #190 / 主线通过 |
| W8   | [FM-065 飞书适配](../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100)       | FS · Parallel   | `apps/oa-connector/feishu/` 等 3 项                                     | 64                                     | 66             | 只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致。                | 已交付 / PR #192 / 主线通过 |
| W8   | [FM-066 钉钉适配](../issue/FM-066-复核钉钉创建失败并接入实例查重.md) [#101](https://github.com/ChaoDiDiaoAA/Flowmate/issues/101)           | DT · Parallel   | `apps/oa-connector/dingtalk/` 等 3 项                                   | 64                                     | 65             | 用独立测试实例验证详情内 status 与 result。模拟空列表须展示未查到，不能认定为驳回。            | 已交付 / PR #193 / 主线通过 |
| W8   | [FM-067 原单对账](../issue/FM-067-按原平台核实未决申请与离线审批.md) [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102)           | O · Serial-Gate | `packages/core/src/oa/reconcile.ts` 等 4 项                             | 65、66                                 | 无             | 关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零。                   | 已交付 / PR #194 / 主线通过 |
| W8   | [FM-068 申请确认](../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) [#103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) | O · Serial-Gate | `apps/web-api/src/oa/drafts.ts` 等 4 项                                 | 62、67、29                             | 无             | 双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执。             | 已交付 / PR #195 / 主线通过 |
| W8   | [FM-069 单次发送](../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) [#104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104)   | Q · Serial-Gate | `apps/oa-connector/send-worker.ts` 等 4 项                              | 68、65、66                             | 无             | 两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING。                   | 已交付 / PR #196 / 主线通过 |
| W8   | [FM-070 事件核验](../issue/FM-070-持久化平台事件并按实例详情确认状态.md) [#105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105)       | O · Serial-Gate | `apps/oa-connector/events/` 等 3 项                                     | 67、69                                 | 无             | 同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中。                         | 已交付 / PR #197 / 主线通过 |
| W8   | [FM-071 结果回写](../issue/FM-071-将原生审批决定写回原票事项与同一会话.md) [#106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106)     | H · Serial-Gate | `packages/core/src/oa/projection.ts` 等 4 项                            | 70、30、26、18                         | 无             | 驳回后补件再通过，旧意见仍属旧实例。原票、原事项、申请详情和会话显示相同序号与决定。           | 已交付 / PR #198 / 主线通过 |
| W8   | [FM-072 财务审批台](../issue/FM-072-在桌面与 B 端核对审批来源和异常队列.md) [#107](https://github.com/ChaoDiDiaoAA/Flowmate/issues/107)   | U · Parallel    | `apps/desktop/renderer/src/oa/` 等 4 项                                 | 71、06、07、43                         | 73             | 从原票与事项分别进入同一申请，展开历史再返回，筛选、焦点与序号一致。                           | 已交付 / PR #199 / 主线通过 |
| W8   | [FM-073 个人申请](../issue/FM-073-让 C 端和手机从原待办补件并查看回执.md) [#108](https://github.com/ChaoDiDiaoAA/Flowmate/issues/108)     | W · Parallel    | `apps/web/src/routes/c/oa/` 等 4 项                                     | 71、21、22、30                         | 72             | 手机补件后电脑看到同一申请新版本。返回原会话仍能回看旧实例和原件。                             | 已交付 / PR #200 / 主线通过 |
| W8   | [FM-074 双平台故障](../issue/FM-074-分别验证双平台故障矩阵和会话回归.md) [#109](https://github.com/ChaoDiDiaoAA/Flowmate/issues/109)       | V · pstack Gate | `tests/journeys/oa-matrix/` 等 3 项                                     | 72、73、60、48                         | 无             | 两平台分别列出通过、阻塞、未测与失败，检查四端同一回执，不复用另一平台结果。                   | 已交付 / PR #209 / 主线通过 |
| W8   | [FM-075 授权试点](../issue/FM-075-按平台核实低额试点许可与原生办理证据.md) [#110](https://github.com/ChaoDiDiaoAA/Flowmate/issues/110)     | Z · pstack Gate | `tests/journeys/oa-pilot/` 等 3 项                                      | 74、64                                 | 无             | 记录本人确认、Worker 实际创建、原生人员办理、事件或查询、PG 回写和四端回执。两个平台分别判定。 | PR #217 / 主线通过 |
| W8   | [FM-076 停写恢复](../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111)         | Z · pstack Gate | `tests/journeys/oa-shutdown/` 等 3 项                                   | 75、59                                 | 无             | 断电再启动没有新发送。获只读授权后按旧实例逐笔核实，审批回执和版本历史可追溯。                 | 已交付 / PR #207 / 主线通过 |
| W9   | [FM-049 全量验收](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84)       | V · pstack Gate | `tests/journeys/release-coverage.e2e.test.ts` 等 2 项                   | 27、34、37、39、42、46、47、48、60、76 | 无             | 覆盖缺口能被定位，未验证项明确列出，外环结果可供下一次决策。                                   | PR #217 / 主线通过 |

<a id="oa-work"></a>

**变更依据。** 以下表格追踪原有 43 项修订与 18 项范围保留。未拆分、合并或重编号。全部更新资料和计划路径。FM-062 至 FM-076 已发布，对应 [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) 至 [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111)。应用身份不等于审批权限。

| 规格                                                                                                                                     | 调整                                                                                                                                       | 接口或验证入口                | HTTP / IPC 引用 | 消费前置                                           | 提供给                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- | --------------: | -------------------------------------------------- | ---------------------------------------------- |
| [FM-001 隔离入口](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)       | 修订 · 扩展现有桌面配方。四端、OA 夹具、测试企业和端口分开。重复清理不得触及真实实例。                                                    | `verifyEnvironment`         |           0 / 0 | 无                                                 | 02、04、12、50、51                             |
| [FM-003 技能回归](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38)   | 保留 · 保留技能回归的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `checkOptionalCapabilities` |           0 / 0 | 无                                                 | 15、40                                         |
| [FM-002 四端基线](../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37)             | 修订 · 保留原 49 个入口与 97 个样例。新增四端 OA 导航和独立平台回放，禁止写当前申请。                                                     | `captureBaseline`           |           0 / 0 | 01                                                 | 05                                             |
| [FM-004 Web选型](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39)     | 保留 · 保留Web选型的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                      | `compareIngress`            |           0 / 0 | 01                                                 | 08                                             |
| [FM-012 材料实验](../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)           | 保留 · 保留材料实验的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `probeMaterial`             |           0 / 0 | 01                                                 | 13                                             |
| [FM-005 共享界面](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)       | 修订 · 复用列表、状态标签和权限提示。OA 的确认和意见由领域组件接管。                                                                      | `renderPanel`               |           0 / 0 | 02                                                 | 06、07                                         |
| [FM-006 Web导航](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)         | 修订 · 登记 B、C、手机的 OA 入口。公开包和内网构建隔离，生产不加载模拟决定。                                                              | `resolveEntry`              |           0 / 0 | 05                                                 | 08、48、72                                     |
| [FM-007 桌面导航](../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)           | 修订 · 桌面 OA 导航保留原工作区和返回位置。审批详情不复用设备授权弹窗。                                                                   | `openDesktop`               |           0 / 2 | 05                                                 | 09、48、56、72                                 |
| [FM-008 登录成员](../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)               | 修订 · 登录主体只提供租户和成员，员工和部门绑定由 64 核验。                                                                               | `resolvePrincipal`          |           5 / 0 | 04、06                                             | 09、10、64                                     |
| [FM-009 统一受理](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)          | 修订 · 保留原操作路由。统一注册新增 v2 工作区 API 及事件流，不把平台凭据传给 Renderer。                                                   | `lookupOperation`           |           2 / 2 | 07、08                                             | 10、11、13、16、19、22、24、30、54             |
| [FM-010 对象授权](../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)           | 修订 · 核对申请人、授权复核员和管理员的不同可见范围。越区查询不暴露申请存在性。                                                           | `authorize`                 |           0 / 0 | 08、09                                             | 13、14、17、21、22、28、38、39、40、44、62、64 |
| [FM-011 归属迁移](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)       | 保留 · 保留归属迁移的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `migrateScope`              |           0 / 0 | 09                                                 | 13、28、52                                     |
| [FM-050 本地启动](../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)                 | 修订 · 本地离线不直连 OA，可信交接必须由本人选择。                                                                                        | `openLocal`                 |           0 / 0 | 01                                                 | 53                                             |
| [FM-051 容器接线](../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)             | 修订 · 复用部署根与容器内网。连接器使用独立身份出站，不增加公网端口。                                                                     | `inspectEnvironment`        |           0 / 0 | 01                                                 | 52、53                                         |
| [FM-052 业务专库](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)           | 修订 · 为 63 预留业务专库最小权限和增量迁移接口。禁止接管原生任务库。                                                                     | `commitCommand`             |           0 / 0 | 11、51                                             | 13、54、58、59、61、62                         |
| [FM-053 原生卷](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88)                   | 修订 · OA 账本不写入 Pi 原生卷。缺卷不得创建替代根。                                                                                      | `inspectNative`             |           0 / 0 | 50、51                                             | 54、59                                         |
| [FM-054 执行许可](../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)             | 修订 · 执行许可独立于只读和送审许可。两类 OA 授权均不由 enable 推导。                                                                     | `control`                   |           0 / 0 | 09、52、53                                         | 19、23、55、56、59、63                         |
| [FM-013 原件绑定](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)         | 修订 · 向 62 交接原件编号与票面版本。重复上传不能形成第二份可报销权益。                                                                   | `registerDocument`          |           5 / 2 | 09、10、11、12、52                                 | 14、18、19、29、58、62                         |
| [FM-028 私有目录](../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)         | 保留 · 保留私有目录的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `createFolder`              |           3 / 1 | 10、11                                             | 29、32、34                                     |
| [FM-014 证据定位](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49)       | 修订 · 原件追溯显示经授权的申请状态。过期引用不能跳转到同名原件。                                                                         | `readEvidence`              |           3 / 2 | 10、13                                             | 15、31、35                                     |
| [FM-019 固定票组](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)         | 修订 · 保留原 workId 和 itemId。申请等待不续跑旧 Agent。                                                                                  | `create`                    |           4 / 2 | 09、13、54                                         | 20、23、24、25、27、42、43、55、61             |
| [FM-015 单票候选](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50)         | 保留 · 保留单票候选的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `checkInvoice`              |           2 / 2 | 03、14                                             | 16、20                                         |
| [FM-016 人工复核](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51)       | 修订 · 向 26 交付冻结票面与接受回执。人工接受不等于已处置或已完成 OA 审批。                                                               | `decideCandidate`           |           4 / 4 | 09、15                                             | 17、18、26、27、62                             |
| [FM-020 逐票调度](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55)           | 保留 · 保留逐票调度的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `readProgress`              |           1 / 1 | 15、19                                             | 21、26、27、55                                 |
| [FM-021 指派待办](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56)         | 修订 · 待办仅向有权成员显示原申请入口，列表不能签发平台审批决定。                                                                         | `assignTodo`                |           6 / 1 | 10、20                                             | 22、27、73                                     |
| [FM-022 补料回执](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57)       | 修订 · 区分原件补料和 OA 驳回修订。后者保留旧实例，重新预览。                                                                             | `supplement`                |           2 / 2 | 09、10、21                                         | 23、27、73                                     |
| [FM-018 台账汇总](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53)       | 修订 · 台账读取 71 核实后的投影，审批中金额不算已支付。                                                                                   | `summarize`                 |           1 / 1 | 13、16                                             | 27、71                                         |
| [FM-026 逐票处置](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61)           | 修订 · 为 62 保留可回查的 dispositionRequestId。候选拒绝不构成有效费用。                                                                  | `disposeItem`               |           2 / 1 | 16、20                                             | 27、62、71                                     |
| [FM-023 停止续跑](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58)           | 保留 · 保留停止续跑的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `continueWork`              |           4 / 3 | 19、22、54                                         | 27、56                                         |
| [FM-025 设备审批](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60)       | 修订 · 桌面工具的一次授权不能用于平台送审和审批。                                                                                         | `authorizeOnce`             |           1 / 2 | 19                                                 | 27                                             |
| [FM-039 提示版本](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74)       | 保留 · 保留提示版本的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `publishPrompt`             |           3 / 2 | 10                                                 | 49                                             |
| [FM-040 技能试用](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) | 保留 · 保留技能试用的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `trial`                     |           3 / 2 | 03、10                                             | 41                                             |
| [FM-038 模型配置](../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73)             | 保留 · 保留模型配置的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `resolveProfile`            |           3 / 2 | 10                                                 | 45                                             |
| [FM-041 扩展实例](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76)     | 保留 · 保留扩展实例的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `disposeExtension`          |           3 / 3 | 40                                                 | 42                                             |
| [FM-055 派发对账](../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)               | 修订 · Agent 任务派发与 OA 外发分开领取，旧任务重放不发起审批。                                                                           | `claim`                     |           0 / 0 | 19、20、54                                         | 24、56、57                                     |
| [FM-058 资源交接](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93)               | 保留 · 保留资源交接的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `transfer`                  |           0 / 0 | 13、52                                             | 27、60                                         |
| [FM-017 结果领取](../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52)         | 修订 · 领取结果与企业报销独立，发票交付不触发审批、入账或支付。                                                                           | `deliver`                   |           3 / 2 | 10、16                                             | 27                                             |
| [FM-056 恢复中心](../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91)               | 修订 · 恢复中心分开呈现任务与 OA 核验，继续运行不等于重新送审。                                                                           | `selectRecovery`            |           0 / 0 | 07、23、54、55                                     | 27、60                                         |
| [FM-057 输入队列](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92)                 | 修订 · 队列恢复不得重放 OA 外部操作。审批队列由 69 独立处理。                                                                             | `controlInput`              |           0 / 0 | 55                                                 | 24、60                                         |
| [FM-062 来源资格](../issue/FM-062-按原票和处置凭证核定可报销费用.md) [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97)             | 企业 OA · FM22-01 · 按当前租户核对原件和复核版本，从处置凭证重新计算人民币分，返回费用权益编号和原事项                                   | `resolveExpense`            |           5 / 0 | 10、13、16、26、52                                 | 63、68                                         |
| [FM-024 原结果补投](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)             | 修订 · 原结果补投不得用于重发 OA 创建请求。未决操作交给 67。                                                                              | `redeliver`                 |           0 / 1 | 09、19、55、57                                     | 27、59                                         |
| [FM-027 批次联验](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)       | 修订 · 原批次验收不得自动发单。保留 226 元样例的隔离凭证供审批资格测试。                                                                  | `verifyBatch`               |           0 / 0 | 16、17、18、19、20、21、22、23、24、25、26、56、58 | 49、60                                         |
| [FM-029 会话目录](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64)       | 修订 · 逻辑申请和 OA 会话一一绑定，归档后保留审计关系。                                                                                   | `openSession`               |           6 / 5 | 13、28                                             | 30、68                                         |
| [FM-035 研究计划](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70)   | 修订 · 研究任务不可自动引用审批表单和受限意见。                                                                                           | `confirmPlan`               |           4 / 2 | 14                                                 | 36                                             |
| [FM-030 跨页保持](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | 修订 · 迟到的决定按原会话和申请序号投影，禁止写当前选中会话。                                                                             | `submitInput`               |           3 / 3 | 09、29                                             | 31、32、43、71、73                             |
| [FM-063 事务与许可](../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) [#98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98)         | 企业 OA · FM22-02 · 在业务专库内按最小角色增量建表，独立初始化 Agent、只读和外发三个开关。连接器只使用内部网络                           | `openApprovalStore`         |           0 / 0 | 62、54                                             | 64                                             |
| [FM-042 子助手](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77)       | 修订 · 子助手不得继承 OA 写权限、审批权限或私有令牌。                                                                                     | `delegate`                  |           2 / 2 | 19、41                                             | 49、60                                         |
| [FM-043 运行时间线](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78)   | 修订 · 将请求、申请版本和核验回执关联到时间线，不记录请求正文和凭据。                                                                     | `readTimeline`              |           2 / 3 | 19、30                                             | 46、60、72                                     |
| [FM-031 历史回放](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66)     | 修订 · 回看审批意见不得重发工具、自动提交或触发记忆写入。                                                                                 | `readMessages`              |           2 / 2 | 14、30                                             | 37                                             |
| [FM-032 偏好确认](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67)     | 修订 · 不从 OA 表单和审批意见自动提取偏好。                                                                                               | `remember`                  |           4 / 3 | 28、30                                             | 33                                             |
| [FM-033 引擎隔离](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68)   | 修订 · 外部记忆检索不得跨租户读取审批意见与员工映射。                                                                                     | `updatePolicy`              |           2 / 2 | 32                                                 | 34、61                                         |
| [FM-036 采集恢复](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71)         | 保留 · 保留采集恢复的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `readSource`                |           3 / 2 | 35                                                 | 37                                             |
| [FM-034 删除清理](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69)   | 修订 · 删除个人目录不删除正式申请历史，也不恢复原目录访问权。                                                                             | `removeFolder`              |           2 / 1 | 28、33                                             | 49                                             |
| [FM-037 报告引文](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72)         | 保留 · 保留报告引文的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `reviewReport`              |           4 / 2 | 31、36                                             | 49                                             |
| [FM-061 事项记忆](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96)               | 修订 · 事项记忆不收录模板身份、审批意见、令牌或敏感附件。                                                                                 | `rememberWork`              |           5 / 0 | 19、33、52                                         | 60                                             |
| [FM-059 存量迁移](../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94)                 | 修订 · 切换前列出未决外发，保留旧实例查询凭证及回切路径。                                                                                 | `auditCutover`              |           0 / 0 | 24、52、53、54                                     | 60、76                                         |
| [FM-060 百票冷启动](../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95)             | 修订 · 联验原百票和未知效果，提供冷启动对照，不启动真实 OA。                                                                              | `verifyRecovery`            |           0 / 0 | 27、42、43、56、57、58、59、61                     | 49、74                                         |
| [FM-044 评测委托](../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79)             | 保留 · 保留评测委托的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `probeWorker`               |           0 / 0 | 10                                                 | 45                                             |
| [FM-048 工程检查](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) | 修订 · 新增 OA 受控契约检查，真实平台验证单列。本轮不执行远程 CI。                                                                        | `checkLayer`                |           0 / 0 | 06、07                                             | 49、74                                         |
| [FM-045 评分分母](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80)       | 保留 · 保留评分分母的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `readResult`                |           4 / 3 | 38、44                                             | 46、47                                         |
| [FM-064 连接与身份](../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) [#99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99)     | 企业 OA · FM22-03 · 从会话推导企业和工作区，按平台映射发起人和部门。只读检查模板、成员、事件能力、限额和独立许可                         | `checkConnection`           |           4 / 0 | 63、08、10                                         | 65、66、75                                     |
| [FM-046 回归发布](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | 保留 · 保留回归发布的原始职责与验收边界。此项不消费新 OA 接口，既有行为按原用例回归。                                                     | `publishSample`             |           5 / 1 | 43、45                                             | 49                                             |
| [FM-047 证据导出](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82)     | 修订 · 导出前复核意见和员工字段授权，脱敏失败即停止。                                                                                     | `exportEvidence`            |           2 / 1 | 45                                                 | 49                                             |
| [FM-065 飞书适配](../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100)       | 企业 OA · FM22-03 · 按应用和租户隔离令牌，读取定义与控件，按授权用户映射表单。创建适配器先接受控响应，真实创建只从 69 的出站路径进入     | `feishuApproval`            |           0 / 0 | 64                                                 | 67、69                                         |
| [FM-066 钉钉适配](../issue/FM-066-复核钉钉创建失败并接入实例查重.md) [#101](https://github.com/ChaoDiDiaoAA/Flowmate/issues/101)           | 企业 OA · FM22-03 · 用正式模板核对 13 个控件、部门与本人发起规则。金额字符串 3680.00 对应 368000 分。通过受控报文验证创建适配器          | `mapDingTalkRequest`        |           0 / 0 | 64                                                 | 67、69                                         |
| [FM-067 原单对账](../issue/FM-067-按原平台核实未决申请与离线审批.md) [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102)           | 企业 OA · FM22-04 · 已有实例按 ID 查详情。缺 ID 时按原模板、发起人和时间窗翻页，核对关联号、币种、金额及版本。核验和发送使用独立能力     | `reconcile`                 |           2 / 0 | 65、66                                             | 68、70                                         |
| [FM-068 申请确认](../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) [#103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) | 企业 OA · FM22-05 · 生成固定申请和会话，按本人、票面、模板、平台、金额及版本绑定一次性确认。事务中检查占用并写 operation 与 outbox       | `confirmDraft`              |           3 / 0 | 62、67、29                                         | 69                                             |
| [FM-069 单次发送](../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) [#104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104)   | 企业 OA · FM22-05 · 只领取 QUEUED，短事务标记 SENDING 和递增代次。出站前重验权限、模板和限额，禁用创建自动重试。按申请平台调用唯一适配器 | `claimSubmission`           |           2 / 0 | 68、65、66                                         | 70                                             |
| [FM-070 事件核验](../issue/FM-070-持久化平台事件并按实例详情确认状态.md) [#105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105)       | 企业 OA · FM22-06 · 飞书订阅原生实例变化，钉钉按可用 Stream 事件接收。先验证来源再持久化 inbox，按实例合并查询。协议应答和业务完成分开   | `acceptEvent`               |           0 / 0 | 67、69                                             | 71                                             |
| [FM-071 结果回写](../issue/FM-071-将原生审批决定写回原票事项与同一会话.md) [#106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106)     | 企业 OA · FM22-06 · 核实组织、实例与版本。同一事务保存事件、当前投影及通知。补件保留 claimId 与 sessionId，新建 revision 并再次预览      | `projectDecision`           |           6 / 0 | 70、30、26、18                                     | 72、73                                         |
| [FM-072 财务审批台](../issue/FM-072-在桌面与 B 端核对审批来源和异常队列.md) [#107](https://github.com/ChaoDiDiaoAA/Flowmate/issues/107)   | 企业 OA · FM22-06 · 复用平台筛选、详情和证据组件。接真实查询、只读核验与停写控件。显示上次核验时间及证据来源                             | `ApprovalLedger`            |           0 / 0 | 71、06、07、43                                     | 74                                             |
| [FM-073 个人申请](../issue/FM-073-让 C 端和手机从原待办补件并查看回执.md) [#108](https://github.com/ChaoDiDiaoAA/Flowmate/issues/108)     | 企业 OA · FM22-06 · 共享草稿、确认与补件组件。手机逐页展示来源、金额和平台，提交中禁双击，响应超时按原键查询                             | `ClaimEditor`               |           0 / 0 | 71、21、22、30                                     | 74                                             |
| [FM-074 双平台故障](../issue/FM-074-分别验证双平台故障矩阵和会话回归.md) [#109](https://github.com/ChaoDiDiaoAA/Flowmate/issues/109)       | 企业 OA · FM22-06 · 按平台隔离账号、申请和回执。逐行执行 O01 至 O16 和 OA-D01 至 OA-D06，保留失败尝试和版本                              | `verifyPlatform`            |           0 / 0 | 72、73、60、48                                     | 75                                             |
| [FM-075 授权试点](../issue/FM-075-按平台核实低额试点许可与原生办理证据.md) [#110](https://github.com/ChaoDiDiaoAA/Flowmate/issues/110)     | 企业 OA · FM22-07 · 先在隔离租户演练停写，核对本人及原单后仅自审飞书 0.01 元和钉钉 0.02 元各一笔模拟报销，不付款、不入账。独立财务签认留在生产上线前         | `checkPilot`                |           0 / 0 | 74、64                                             | 76                                             |
| [FM-076 停写恢复](../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111)         | 企业 OA · FM22-08 · 按租户关外发，列出已领取和未知操作。单独保留合规的只读核验，撤权后停止相关读取并告警                                 | `verifyStop`                |           0 / 0 | 75、59                                             | 49                                             |
| [FM-049 全量验收](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84)       | 修订 · W9 汇合原九项与 76。分别回查两端故障、试点停写以及 OA-D01 至 OA-D06。                                                              | `verifyRelease`             |           0 / 0 | 27、34、37、39、42、46、47、48、60、76             | 无                                             |

**契约优先。** 132 个内部 HTTP 目标中 110 个沿用，22 个新增。72 次 Preload 引用对应 68 个不同通道。C01–C68 与 6 个 pa 控制操作独立计数。181 对契约交接，含传递依赖。09 管根注册，62–71 按模块独占具体实现。字段、错误和样例见[公共契约](ARCHITECTURE_AND_PLAN.md#oa-api)。

**允许先验的范围。** 已确认接口可以驱动独立 Mock。06 先用角色夹具，08 联真实身份。32 的遗忘由 34 补查清理回执。07 的入口不反向依赖 56 的完整恢复中心。22 在活动阶段仅按原授权边界消费补件，停止或失败后不自动继续。24 仅补投原结果，派发与输入分别由 55、57 核对。共享契约未核准或需越界写入时停止相关实现。

**前端五项质量与覆盖索引。** [新版演示说明](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Personal-Agent-v2.1.0.md#L298)与各项的组件、性能探针、工程归属、接口和最小测试共同构成验收要求。47 项按终端列出可证伪行为。以下数组由唯一规格派生。原 49 个入口分布为 13、13、9、14。四端各新增 OA 入口，按端共 53 个覆盖点。平台回放是子操作，不单计入口。原 97 个样例加 6 个个人 OA 样例和 1 个团队样例，共 104 个预置场景。新上传的动态会话不计入固定分母。S98 与 S102 同为 1286 元，核对 FM-231 和 FM-240 不串单。S99 查 DT-832，S100 验重复事件，S101 验离线回查，S103 验钉钉部门。S10235 对应团队申请 FM-235，仅授权管理视图可见。S1–S81 为沿用样例，S82–S97 为新增会话，C01–68、F01–16、W01–12、M01–12、D01–16 在责任 Issue 中逐条标明。业务样例与同号运行标识不可互换。

| Wave 与主责                                                                                                                                    | 入口 / 拟议视图或验证驱动                                                                 | 主验会话                                                                       | 命令、故障及专项                                                                             | 测量与最小行为断言                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| W0 · [FM-001 隔离入口](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md) [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36)       | 隔离入口                                                                                  | —                                                                             | —                                                                                           | 用选定测试根启动两次，第二次须受阻，清理两次均不能误删外部文件。                                                        |
| W0 · [FM-003 技能回归](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38)   | 技能回归                                                                                  | —                                                                             | —                                                                                           | 移除 list_invoice_tables 的授权，再换成已授权空表。前者不可调用，后者可调用但无数据，基础技能都必须可见。               |
| W0 · [FM-002 四端基线](../issue/FM-002-固化四端业务样本和前端对照基线.md) [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37)             | 四端导航与回放 · `ShowcaseFixture`                                                     | —                                                                             | M12                                                                                          | 97 次打开与切页，统计重复挂载和消息增量。固定 S85 切换功能后仅中栏变化，移除 C 端我的事项须报缺口                       |
| W1 · [FM-004 Web选型](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md) [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39)     | Web选型                                                                                   | —                                                                             | —                                                                                           | 同一测试票由两个组织访问，越权返回、重复写和投递到错误所有者的次数均为零。                                              |
| W1 · [FM-012 材料实验](../issue/FM-012-验证原件接收与解析服务的正式衔接.md) [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47)           | 材料实验                                                                                  | —                                                                             | —                                                                                           | 同名材料串换解析结果应被拒绝。坏文件可单独重试，其他版本不增加。                                                        |
| W1 · [FM-005 共享界面](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md) [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40)       | 主题与三栏面板 · `PanelFrame`                                                          | —                                                                             | —                                                                                           | 拖动 120 帧，测布局次数与正文溢出。跨越 1199/1200 和 723/724 后输入焦点不丢                                             |
| W1 · [FM-006 Web导航](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md) [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41)         | 手机·我的 · `SurfaceRouter`                                                           | S56                                                                            | —                                                                                           | 首次启动记录 JS 传输量，切三入口核对按需分块。同一 URL 切换角色后无权页面不可返回，手机我的仍可调主题                   |
| W1 · [FM-007 桌面导航](../issue/FM-007-接入Electron工作台与受控桌面导航.md) [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42)           | 桌面模式与导航 · `LocationPicker`                                                      | S82                                                                            | F16、W02、M04、M11                                                                           | 切换两种位置 20 次核对 IPC 订阅及窗口堆内存。远程选项禁用，切回时恢复本地原阶段，不自动 enable                          |
| W1 · [FM-008 登录成员](../issue/FM-008-建立可信登录与组织成员上下文.md) [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43)               | 登录与成员切换 · `MemberSwitcher`                                                      | —                                                                             | —                                                                                           | 快速切换同名账号，记录重复请求与旧缓存命中。移除成员后旧页面不可打开，授权失败清空旧列表                                |
| W1 · [FM-009 统一受理](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md) [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44)          | 统一受理                                                                                  | —                                                                             | —                                                                                           | 重放原键检查仅一次写入，改输入得冲突。断线重订从最后确认位置查漏，不重发写请求。                                        |
| W1 · [FM-010 对象授权](../issue/FM-010-按对象和动作核验财务与经办人权限.md) [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45)           | 对象授权                                                                                  | —                                                                             | —                                                                                           | 同名跨组织对象和不存在对象的外部响应相同。撤权后重读原文、数量、下载与后台写入均失败。                                  |
| W1 · [FM-011 归属迁移](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md) [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46)       | 归属迁移                                                                                  | —                                                                             | —                                                                                           | 注入三组归属错配及旧 rev，错误行零提交。再次迁移不得增加重复绑定。                                                      |
| W2 · [FM-050 本地启动](../issue/FM-050-核验本地唯一写者与启动修正.md) [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85)                 | 本地启动                                                                                  | —                                                                             | F01、M01、M02、D01、D02、D04                                                                 | 事务抛错应回滚，提交后通知失败不得抹掉原记录。第二实例不能抢写。                                                        |
| W2 · [FM-051 容器接线](../issue/FM-051-建立本机Docker三服务与受限桥接.md) [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86)             | 容器接线                                                                                  | —                                                                             | W06、W11、M03、M09                                                                           | 替换成未登记地址或旧公钥，拨号及数据传输均为零。从 Worker 不得直连 PG。                                                 |
| W2 · [FM-052 业务专库](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md) [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87)           | 业务专库                                                                                  | —                                                                             | F04                                                                                          | 在 COMMIT 回包前断开，重连查原凭证。相同请求不能新增一笔补件或重复决定。                                                |
| W2 · [FM-053 原生卷](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md) [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88)                   | 原生卷                                                                                    | —                                                                             | F02、F08、F10、W09、M07、D06、D07、D08、D09、D12                                             | 同一检查点重复中断至第 5 次且无中止指令应停驻。有 abortRequested 的记录不得当作可重试任务。                             |
| W2 · [FM-054 执行许可](../issue/FM-054-实现本机控制协议与当次执行许可.md) [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89)             | 执行许可                                                                                  | —                                                                             | W01、W04、W08、pa.describe、pa.status、pa.enable、pa.reconcile、pa.continueSelected、pa.stop | 用旧 Worker 身份、错误卷或来自网页的控制请求调用，校验零模型、设备及记忆外写。                                          |
| W3 · [FM-013 原件绑定](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md) [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48)         | 桌面端·发票、B 端·资料库、手机·资料库 · `MaterialQueue`                             | S6、S20、S45                                                                   | C30、C31、C32、C33                                                                           | 多文件各自刷新，观察批量导入峰值内存与重传字节。同名两版及一次拍照取消，取消项没有上传回执                              |
| W3 · [FM-028 私有目录](../issue/FM-028-为本人建立可持久查询的一级私有目录.md) [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63)         | 桌面端·工作区、B 端·工作区、C 端·工作区、手机·工作区 · `FolderSelector`            | S3、S18、S33、S42                                                              | —                                                                                           | 切换同名目录 20 次，检查查询次数与残留卡片。新建空白名拒绝，异主同名不串读                                              |
| W3 · [FM-014 证据定位](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md) [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49)       | 桌面端·原件工作台、桌面端·处理历史、C 端·票据复核、手机·原件 · `EvidenceViewer`    | S7、S8、S35、S48                                                               | C45、C46                                                                                     | 连续放大翻页，记录解码时间与残留对象 URL。A 页迟到不覆盖 B，旧引用撤权后不可见                                          |
| W3 · [FM-019 固定票组](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md) [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54)         | 桌面端·Personal Agent、B 端·批量事项 · `WorkComposer`                                | S5、S22、S46、S84                                                              | C01、C02、C03、C04、C05、C06、M05、D03                                                       | 勾选百票，只更新选择与摘要。记录重复创建次数。B 端确认只登记，切模式不迁移，重放键不改变已定票组                        |
| W3 · [FM-015 单票候选](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md) [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50)         | 单票问答与候选 · `InvoiceCheck`                                                        | S1、S74、S75、S76、S77、S78、S79、S80、S81                                     | —                                                                                           | 逐步回传 100 个结果块，检查其他票是否重绘。只读问答不生成候选，保存缺回执显示待查                                       |
| W3 · [FM-016 人工复核](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md) [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51)       | 候选差异与人工决定 · `CandidateDiff`                                                   | S67、S68、S69、S71                                                             | C28、C29、C47、C48、C49、C50、C51、C52、C53、C54                                             | 200 行只改一项，比较输入到绘制与受影响行数。脏表单不得接受，陈旧修订保留输入，接受后未自动处置                          |
| W3 · [FM-020 逐票调度](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md) [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55)           | 逐票进度 · `WorkItemPage`                                                              | S85                                                                            | —                                                                                           | 100 票每页 8 张，采集单票更新重绘数与筛选 p95。A 缺件时 B 独立推进，旧尝试事件不能覆盖                                  |
| W3 · [FM-021 指派待办](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md) [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56)         | C 端·我的待办、手机·待办、C 端·我的事项、手机·我的事项 · `AssignedWorks`           | S34、S43                                                                       | —                                                                                           | 授权与撤销交替，比较前台恢复请求数及可见行。新授权事项进入列表，撤权后深链、列表与数量同时消失                          |
| W3 · [FM-022 补料回执](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md) [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57)       | C 端·补充材料、手机·处理 · `SupplementEditor`                                        | S36、S47                                                                       | F12、C07、C11、M06                                                                           | 双击、断线重连，区分提交次数与查询次数。丢响应后另端查到同一 inputId，原件与已停尝试不变                                |
| W4 · [FM-018 台账汇总](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md) [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53)       | B 端·工作台、B 端·发票台账、手机·发票台账 · `LedgerSummary`                         | S19、S21、S44                                                                  | —                                                                                           | 百票按页筛选，测请求数和局部行更新。换页合计不漂移，旧版候选不重复计入                                                  |
| W4 · [FM-026 逐票处置](../issue/FM-026-关联人工决定并按逐票处置条件结项.md) [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61)           | 逐票最终裁决 · `DispositionPanel`                                                      | —                                                                             | C08                                                                                          | 连续处置两票，观察汇总更新和重复请求。先接受再关联才计入已处置，未决效果仍阻止结项                                      |
| W4 · [FM-023 停止续跑](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md) [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58)           | 停止、取消与显式继续 · `AttemptActions`                                                | S88                                                                            | C09、C10、C24、D11                                                                           | W45 重试查询，测停止后轮询是否归零。子任务未退不得继续。停稳后明确授权才出现下一尝试                                    |
| W4 · [FM-025 设备审批](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md) [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60)       | 网页或桌面审批 · `ActionReview`                                                        | —                                                                             | C12、C13、C14、C15、C16、C17、C18、C19、C20、C21、C55、C56、C57、C58、M08                    | 反复重绑窗口，统计监听器与重复领取。手机只显示转交。更换目标后拒绝旧批准                                                |
| W4 · [FM-039 提示版本](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md) [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74)       | 桌面端·提示词、B 端·提示词 · `PromptVersions`                                        | S14、S29                                                                       | —                                                                                           | 比较长文本新旧版本，测预览输入延迟与请求量。并发发布仅一方成功，历史快照稳定                                            |
| W4 · [FM-040 技能试用](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) | 桌面端·技能、B 端·技能、手机·技能 · `SkillTrial`                                    | S15、S30、S54、S57、S58、S59、S60、S61、S62、S63、S64、S65、S66、S70、S72、S73 | —                                                                                           | 17 组样例切换，统计分块加载与首次展开时间。缺必需依赖时无法试用，S71 不落生产                                           |
| W4 · [FM-038 模型配置](../issue/FM-038-按用途管理模型连接与新请求配置.md) [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73)             | 桌面端·模型、B 端·模型 · `ProfileProbe`                                              | S12、S27、S90                                                                  | F06、F09                                                                                     | 多次探测合并相同在途读取，记录过期响应。评分端点失败不改写问答模型，正文不出现凭据                                      |
| W4 · [FM-041 扩展实例](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md) [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76)     | 桌面端·扩展、B 端·扩展 · `ExtensionStatus`                                           | S16                                                                            | —                                                                                           | 启停往返检查实例行和订阅数量。丢失停止回执时不得提前显示已释放                                                          |
| W4 · [FM-055 派发对账](../issue/FM-055-按代次领取派发并对账原生提交.md) [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90)               | 派发对账                                                                                  | —                                                                             | F05、F13、F15、W07、D05、D13                                                                 | 两个 Worker 竞争同一 claimVersion 仅一次成功。过期 epoch、未选择 Work 与过期唤醒均不触发模型。                          |
| W4 · [FM-058 资源交接](../issue/FM-058-按原版本续传提示词与技能资源.md) [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93)               | 资源续传 · `ResourceTransfer`                                                          | —                                                                             | C34、C35、C36、C37                                                                           | 中断后续传测实际重传字节与峰值内存。从确认偏移继续，改版资源不得覆盖原身份                                              |
| W4 · [FM-017 结果领取](../issue/FM-017-按已接受版本交付并让经办人领取结果.md) [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52)         | C 端·处理结果、手机·结果 · `DeliveryList`                                            | S40、S52                                                                       | —                                                                                           | 连续下载三个格式，检查响应字节和内存回收。切账号后旧领取地址被拒，重查不重新导出                                        |
| W4 · [FM-056 恢复中心](../issue/FM-056-在桌面恢复中心只继续获准事项.md) [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91)               | 自托管恢复中心 · `RecoverySelector`                                                    | S86、S87、S83、S97、S91、S94                                                   | W03、W12、D16                                                                                | 100 票冷启动和 W41 局部恢复，测核对时间与首屏可操作时间。只打开页面和刷新均为 OFF，混合选择显示逐项失败，不自动调用 C09 |
| W4 · [FM-057 输入队列](../issue/FM-057-核对原生输入队列与控制回执.md) [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92)                 | 原生输入队列 · `InputQueue`                                                            | —                                                                             | C38、C39、C40                                                                                | 100 条重排后计算受影响行数及传输大小。重复控制号不得二次追加，版本冲突回读原队列                                        |
| W4 · [FM-062 来源资格](../issue/FM-062-按原票和处置凭证核定可报销费用.md) [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97)             | 来源资格                                                                                  | 隔离原单                                                                       | O01、O04                                                                                     | 已接受 226 元候选且已处置时返回 22600 分。提交的自报金额不参与计算。                                                    |
| W4 · [FM-024 原结果补投](../issue/FM-024-按原生凭证补投自托管执行结果.md) [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59)             | 自托管投递详情 · `DeliveryReceipt`                                                     | S95                                                                            | F11、F14、C41、C42、D14                                                                      | W47 补投记录网络次数与模型增量，分页只加载当前页。补投同一 deliveryId 后仅有 RC-47 一份回执                             |
| W4 · [FM-027 批次联验](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md) [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62)       | 跨端批次交接 · `BatchJourney`                                                          | —                                                                             | —                                                                                           | 测手机写入到 C 端可见耗时与重试写次数。同源演示与两套独立设备分开验，W07 重放只有一条补件                               |
| W5 · [FM-029 会话目录](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md) [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64)       | 桌面端·新建对话 · `SessionDirectory`                                                  | S4、S9、S23、S37、S49                                                          | —                                                                                           | 97 会话快速改关键词，统计请求数和过期命中。归档解除绑定，取消创建保留原草稿                                             |
| W5 · [FM-035 研究计划](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md) [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70)   | 研究范围与计划确认 · `ResearchPlan`                                                    | —                                                                             | —                                                                                           | 重排长步骤表，统计不相关来源渲染次数。旧计划无法启动采集，个人端仅看获准内容                                            |
| W5 · [FM-030 跨页保持](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) | 手机·助手 · `BoundComposer`                                                           | S2、S55                                                                        | —                                                                                           | 流式 100 块期间切三页，测输入延迟及重复订阅。受理后切页不得改投，返回原位置能看到末条工具结果                           |
| W5 · [FM-063 事务与许可](../issue/FM-063-迁移审批账本并隔离执行与读写许可.md) [#98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98)         | 事务与许可                                                                                | 隔离原单                                                                       | O06、O12                                                                                     | 空库及旧库副本迁移两次，原回执可读。重启三个开关均为 OFF。                                                              |
| W5 · [FM-042 子助手](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md) [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77)       | 执行树与子报告 · `ChildRunTree`                                                        | S31、S92、S93                                                                  | F07、C43、D10                                                                                | 反复展开四个子报告，检查树节点重绘与预算占位。生成报告不等于父任务收到，等待停止仍占名额                                |
| W5 · [FM-043 运行时间线](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md) [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78)   | B 端·运行透视、C 端·运行记录、手机·运行透视 · `RunTimeline`                         | S11、S25、S26、S39、S51、S89                                                   | C22、C23、C25、C26、C27、C44、D15                                                            | 重复投递百条事件，测行数与处理耗时。模型、工具和等待时间分别核算，旧事件不重复计时                                      |
| W5 · [FM-031 历史回放](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md) [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66)     | 历史回答与原始引用 · `MessageBlocks`                                                   | —                                                                             | —                                                                                           | 长回答展开表格与来源，核对新增推理次数为零。模型切换后原答案仍在，失权来源隐藏                                          |
| W5 · [FM-032 偏好确认](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md) [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67)     | 桌面端·长期记忆、B 端·长期记忆、C 端·长期记忆、手机·长期记忆 · `FolderPreferences` | S17、S32、S41、S53                                                             | —                                                                                           | 输入搜索与暂停召回并发，记录过期查询数。未确认偏好不可跨会话，忘记后搜索返回空                                          |
| W5 · [FM-033 引擎隔离](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md) [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68)   | 记忆引擎设置 · `MemoryBinding`                                                         | —                                                                             | —                                                                                           | 断网多次切入，核对请求超时与残留重试。更改默认仅作用于新绑定，故障不降级到全局空间                                      |
| W5 · [FM-036 采集恢复](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md) [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71)         | 研究采集进度 · `SourceProgress`                                                        | —                                                                             | —                                                                                           | 多来源逐步返回时检查重复采集与更新帧。第二来源中断保留第一份快照，旧运行不得写新计划                                    |
| W5 · [FM-034 删除清理](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md) [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69)   | 删除与异步清理 · `RemoveFolder`                                                        | —                                                                             | —                                                                                           | 重复打开弹窗并取消，统计剩余轮询与焦点恢复。同名重建后原清理回执不影响新对象                                            |
| W5 · [FM-037 报告引文](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md) [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72)         | 桌面端·深度研究、B 端·深度研究、C 端·深度研究、手机·深度研究 · `ClaimReader`       | S10、S24、S38、S50                                                             | —                                                                                           | 长报告逐项展开引文，手机检查滚动及正文溢出。删除证据后显示部分结果，摘录权限不能导出全文                                |
| W5 · [FM-061 事项记忆](../issue/FM-061-限定自托管事项记忆与来源授权.md) [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96)               | Work 授权记忆 · `WorkMemoryConsent`                                                    | S96                                                                            | C59、C60、C61、C62、C63、C64、C65、C66、C67、C68、M10                                        | 两位置同词检索，统计未授权命中和实际请求数。未确认不保存，遗忘后旧索引不得再次注入                                      |
| W6 · [FM-059 存量迁移](../issue/FM-059-核验旧服务端数据迁移与回切.md) [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94)                 | 存量迁移                                                                                  | —                                                                             | —                                                                                           | 首次新写入前可验证旧路由回切。已有新增进度时必须先核验增量与反向导入，禁止旧快照覆盖。                                  |
| W6 · [FM-060 百票冷启动](../issue/FM-060-联验百票冷启动与未知外部效果.md) [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95)             | Windows 百票恢复联验 · `ColdStartJourney`                                              | —                                                                             | F03、W05、W10                                                                                | 记录 W41 重启到可查和手动推进耗时，核对模型增量。执行关闭时设备调用为零，未知第 71 张不可重发                           |
| W7 · [FM-044 评测委托](../issue/FM-044-实测团队评测委托与试验目录隔离.md) [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79)             | 评测委托                                                                                  | —                                                                             | —                                                                                           | 两组织交换请求号查无试验内容。取消未确认不得复用进程，实验后无生产写入。                                                |
| W7 · [FM-048 工程检查](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) | 工程检查                                                                                  | —                                                                             | —                                                                                           | 令断言失败、作业未获批和未发现用例分别发生，三者都不放行。记录实际作业与版本。                                          |
| W7 · [FM-045 评分分母](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md) [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80)       | 桌面端·评测、B 端·评测 · `EvaluationMetrics`                                         | S13、S28                                                                       | —                                                                                           | 展开 E-40 明细，测按需加载与单行更新。超时不算满分，机会分母不等于试验次数                                              |
| W7 · [FM-064 连接与身份](../issue/FM-064-按企业成员校验平台连接和模板可用范围.md) [#99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99)     | 连接与身份                                                                                | 隔离原单                                                                       | O10、O11、O13                                                                                | 两个组织使用相同显示名，仅返回当前组织可见的模板与许可。                                                                |
| W7 · [FM-046 回归发布](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) | 回归样本审核 · `ReplayApproval`                                                        | —                                                                             | —                                                                                           | 多轮重评切换，核对旧版请求与重复发布数。修改条件后原门禁不得发布，保留原失败记录                                        |
| W7 · [FM-047 证据导出](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md) [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82)     | 脱敏证据外发 · `ExportReceipt`                                                         | —                                                                             | —                                                                                           | 断网重连读回执，统计重复传输与报告读取。未通过扫描时发送数为零，本地原报告可读                                          |
| W8 · [FM-065 飞书适配](../issue/FM-065-核验飞书原生审批模板和实例读写契约.md) [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100)       | 飞书适配                                                                                  | 隔离原单                                                                       | O02、O05、O11、O13                                                                           | 只读查获准的测试原单，核对实例、审批人、金额和时间线。APPROVED 与原生结果一致。                                         |
| W8 · [FM-066 钉钉适配](../issue/FM-066-复核钉钉创建失败并接入实例查重.md) [#101](https://github.com/ChaoDiDiaoAA/Flowmate/issues/101)           | 钉钉适配                                                                                  | 隔离原单                                                                       | O04、O05、O11、O13                                                                           | 用独立测试实例验证详情内 status 与 result。模拟空列表须展示未查到，不能认定为驳回。                                     |
| W8 · [FM-067 原单对账](../issue/FM-067-按原平台核实未决申请与离线审批.md) [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102)           | 原单对账                                                                                  | 隔离原单                                                                       | O05、O09、O13                                                                                | 关机期间远端通过，重启经只读授权后补查已知旧实例和未绑定申请，创建调用为零。                                            |
| W8 · [FM-068 申请确认](../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md) [#103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) | 申请确认                                                                                  | 隔离原单                                                                       | O01、O02、O03、O04、O16                                                                      | 双击确认、两平台竞抢同一费用，仅一条有效申请链和一份发送意图。同键同参返回原回执。                                      |
| W8 · [FM-069 单次发送](../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md) [#104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104)   | 单次发送                                                                                  | 隔离原单                                                                       | O03、O04、O05、O06、O14、O16                                                                 | 两个领取者交错处理同一请求，仅一个获得许可。平台返回唯一实例后记录 PENDING。                                            |
| W8 · [FM-070 事件核验](../issue/FM-070-持久化平台事件并按实例详情确认状态.md) [#105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105)       | 事件核验                                                                                  | 隔离原单                                                                       | O07、O09、O13                                                                                | 同一事件到达三次只产生一次有效转换，任务通过但实例未完成时保持审批中。                                                  |
| W8 · [FM-071 结果回写](../issue/FM-071-将原生审批决定写回原票事项与同一会话.md) [#106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106)     | 结果回写                                                                                  | 隔离原单                                                                       | O07、O08、O10、O15                                                                           | 驳回后补件再通过，旧意见仍属旧实例。原票、原事项、申请详情和会话显示相同序号与决定。                                    |
| W8 · [FM-072 财务审批台](../issue/FM-072-在桌面与 B 端核对审批来源和异常队列.md) [#107](https://github.com/ChaoDiDiaoAA/Flowmate/issues/107)   | 桌面 · OA 审批、B 端 · OA 审批                                                          | S10235 · ApprovalLedger                                                       | O07、O10、O14、O15                                                                           | 1000 条记录，比较全量和 40 行窗口的绘制耗时与 DOM 数                                                                    |
| W8 · [FM-073 个人申请](../issue/FM-073-让 C 端和手机从原待办补件并查看回执.md) [#108](https://github.com/ChaoDiDiaoAA/Flowmate/issues/108)     | C 端 · OA 审批、手机 · OA 审批                                                          | S98–S103 · ClaimEditor                                                       | O03、O08、O09、O15                                                                           | 390 像素宽下切页 20 次，比较首屏、滚动位置、重复提交次数与订阅残留                                                      |
| W8 · [FM-074 双平台故障](../issue/FM-074-分别验证双平台故障矩阵和会话回归.md) [#109](https://github.com/ChaoDiDiaoAA/Flowmate/issues/109)       | 双平台故障                                                                                | 隔离原单                                                                       | O01、O02、O03、O04、O05、O06、O07、O08、O09、O10、O11、O12、O13、O14、O15、O16               | 两平台分别列出通过、阻塞、未测与失败，检查四端同一回执，不复用另一平台结果。                                            |
| W8 · [FM-075 授权试点](../issue/FM-075-按平台核实低额试点许可与原生办理证据.md) [#110](https://github.com/ChaoDiDiaoAA/Flowmate/issues/110)     | 授权试点                                                                                  | 隔离原单                                                                       | O02、O14、O16                                                                                | 记录本人确认、Worker 实际创建、原生人员办理、事件或查询、PG 回写和四端回执。两个平台分别判定。                          |
| W8 · [FM-076 停写恢复](../issue/FM-076-核对在途申请并演练停写撤权与恢复.md) [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111)         | 停写恢复                                                                                  | 隔离原单                                                                       | O06、O09、O10、O12、O14                                                                      | 断电再启动没有新发送。获只读授权后按旧实例逐笔核实，审批回执和版本历史可追溯。                                          |
| W9 · [FM-049 全量验收](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md) [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84)       | 全量验收 · `ReleaseJourney`                                                            | —                                                                             | —                                                                                           | 六视口复跑变动入口，测导航、首屏、恢复和资源残留。替换一份旧截图或删除清理结果必须定位具体 Issue                        |

**OA 验收。** [74 的实施与测试计划](../plans/v2.2/FM-074-PLAN.md)含平台分列的 32 项故障及 6 项会话回归。OA-D 与旧 D 编号互不替代。第一阶段用受控输入验证，真实授权、原生实例与回写分列。75 不以尚未执行的真实试点作为自己的前置条件。未完成两端业务验收时 49 不放行。

40 另验 S57–S73 全部技能的实际装配与受限试用，16 主验其中 S67、68、69、71 的人工决定。原历史入口保持回放，不重新注册。全部命令通过 [交互图](issue-dag.html)按名称或编号检索。

### 外环发现的独立缺陷 Issue

| Issue    | 缺陷与复现证据                                                                                                                                                    | 阻断范围           | 修复 PR / 验证状态                |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | --------------------------------- |
| 暂无新增 | 本版尚未执行外环。已知 [FM-003](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md) [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) 属于既有基线 | 03 直接影响 15、40 | 无 PR，四例定向通过，待全文件集成 |

FM 编号为本地主键。各行 GitHub 链接均来自远端回执。以后新增任务仍须独立发布和回填。

## 三、pstack 双环 + 许愿池自主进化工作流

### 1. Inner Loop：单任务交付

1. **领取。** 从第五章选择 Ready 项。先查 Git 分支、用户改动和依赖版本，指定唯一负责人。用 `poteto-mode` 选择流程，复杂接口用 `architect` 核对数据形状、调用方和副作用。每项仍要有独立且已批准的 PLAN，按用户级规则在原工作目录处理任务分支。
2. **基线。** 先运行 Issue 第三节已有测试，记录实际命令、退出码和原行为。缺陷先用 `tdd` 复现失败，修复后复跑同一输入。标明拟新增测试何时才可运行。可测选型先做获准的最小对照原型，固定版本、硬件、负载与样本。越权、错投或重复写入直接淘汰方案。保存时延分布、恢复和资源占用后再推荐。仅把实验无法决定的体验和产品取舍交给用户。
3. **实施与工程检查。** 只写获准路径，公共入口按第一章交接。运行定向用例及适用的 `bun run typecheck`、`bun run test:unit`、`bun run test:integration`、`bun run build:desktop`、`bun run test:e2e`，集成时核对 `bun run test`。Web 构建命令待 06 建立后核实。检查实际发现的用例数，不能以零用例或静态回放代替有效运行。性能按 PLAN 指定同环境基线、探针和失败阈值。
4. **实机举证。** 逐项执行本行链接中第三节的正常操作、反例及副作用断言。所有终端沿同一业务标识核对真实服务记录。按下表完成项目验证，保留失败尝试。
5. **复验与交接。** 找到首个偏差，修复后复跑原失败路径及受影响回归。证据不全则记 Blocked。按用户级规则执行适用的正式代码审查。分别更新本地验收、实机、提交、PR、当前提交 CI、人工审核、合并和关闭记录。未获授权不执行 Git 发布动作。合并后仍须检查集成结果。

| 阶段     | 必须核实的对象                                                          | 可交给下一步的结果                                                                         |
| -------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| launch   | 设备、服务地址、身份、测试数据根、分配端口和本轮进程                    | 可重现的启动命令与归属清单。禁止退回个人默认库。                                           |
| doctor   | 实际登录、成员权限、依赖、测试模型、外部实例与数据版本                  | 可用项与受阻项分列。仅服务存活不能判业务通过。                                             |
| drive    | 同一用户入口执行正常、撤权、断网、重放或冲突场景                        | 响应与原始回执、写入次数、内容版本、目标会话或实际动作一致。                               |
| evidence | 被测 Git 版本、未提交差异、账号角色、环境、命令、退出码、耗时和未验范围 | 第五章目录下按运行分开保留脱敏截图、日志、原始结果及前后差异。禁止记录凭据与真实财务材料。 |
| cleanup  | 只回收本轮创建的进程、临时数据和资源，含失败尝试                        | 再查端口与进程，复核外部原有数据未变、证据仍可读。有残留时说明归属与处理条件。             |

**契约测试。** 每个 Issue 按第二章定义与第三章断言做双向测试。提供方核对字段、有效与无效输入、状态码、回执和实际写入次数。消费方回放同一成功与失败样例，确认 IPC 和 HTTP 映射、错误展示与查询恢复。涉及写入时追加重复请求、旧版本、异主、写后断线及并发竞争。保存脱敏请求、响应、提交前后版本和夹具来源。模拟验证与实机证据分开。

**01 验证入口。** 先核对现有 [.agents/skills/verify-flowmate](../../.agents/skills/verify-flowmate/SKILL.md)，复用现有桌面配方。独立运行 03 的四个旧用例。用隔离环境验证端口、进程和重复清理，缺少的路径再按 create-verification-skill 补充。

**四端联调。** 47 项涉及界面对照，按各自规格限定终端。依据[静态站](https://flowmate.yycai.top/)和[新版静态包](../Flowmate-Cloudflare-Pages-v2.2.8/index.html)复用交互，正式端不得运行时依赖演示站。结合[Figma 四端对照](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou)，记录节点、组件变体、数据版本、主题和缩放。S10、S28、S36、S50、S87、S97 对照首屏、展开证据、展开工具、收起返回、跨页保持。用真实服务回执验证加载、空白、失权、冲突、失败、恢复和部分成功。

- Windows Electron 及 B、C 浏览器检查 1440×900、1280×800 和 1199/1200、723/724 断点两侧。复核三栏尺寸、深浅主题、缩放、滚动及键盘焦点。正文不横滚，宽表格可内部滚动。
- 手机浏览器检查 390×844、360×800。实测触控、返回、切后台、软键盘与底栏遮挡。最后一条结果和确认按钮均可达。模拟视口单独标明。
- 缺设计访问时保留节点缺口，继续实机与静态对照。不得用截图相似度替代真实权限、写入次数或人工体验确认。

### 2. Outer Loop：每个 Wave / 大功能后的验证体系演化

由验证协调者按 `maintain-verification-skill` 先定位项目 Skill 及功能地图。01 尚未覆盖的路径记录缺口，不能将初始化前的空地图判为 clean。

1. **Source Wave**。按变化的业务入口并行只读核对源码、功能地图、命令、页面与验证接缝。核对新旧接口签名、字段消费者、事件、错误语义和契约样例。每个功能文件都要有覆盖结论，标出新增、变更、移除、迁移及其影响范围。
2. **Live Pass**。跨端对照服务响应、原始存储结果和页面状态。对每个功能按用户视角实机驱动，保留同一候选版本仍有效的证据。发生版本、权限、样本或环境变化时重测对应路径。不可达时写明尝试入口和缺失条件。修复验证工具后必须重新实际驱动，最后清理。
3. **Triage**。Doc Drift 修正规格描述与功能地图间的偏差，不擅自改动已确认的产品要求。Harness Gap 在获准的验证资产范围内修复并复跑。Product Gap 记录复现输入、失败回执与受阻范围，另立 Bug Issue 返回内环，不在维护过程中改产品或降低断言。

| Wave | 集成驱动与观察结果                                                                                                                                     | 外环复查与移交                                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| W0   | 隔离启动、端口冲突、重复清理，核对原 49 入口、四端 OA、97 样例与技能四例。                                                                             | 检查功能地图能定位原始操作。缺失能力逐项登记，M0 通过才允许正式接入。                                                |
| W1   | 相同双账号、双客户端比较接入方式。重放旧操作、撤权、错配组织及中断迁移。                                                                               | 检查单一 Web 构建与桌面进入点、路由、深链与 IPC 白名单，手机 14 入口不能冒充服务可用。                               |
| W2   | 无 Docker 验证本地原库。再核实 PG 专库角色、原卷写者、Socket 和执行许可。旧 epoch 不能派发。                                                           | 检查三服务网络与凭据、存储权限、原生格式和未决动作。各凭证独立验证。                                                 |
| W3   | 同名原件分版，A 缺件、B 独立保存。手机断线后电脑查回唯一补件，旧版本写入为零。                                                                         | 复查原件到候选、决定、待办与目录的可见范围，原件未变、无自动续跑，再交给 M2。                                        |
| W4   | 27 以同一批次 07 串联 B 端创建、桌面核验、手机提交待办 71、C 端查回执。核对票面 339、税额 39、候选 226、初始可交付 0 元，只有 B 获准时为 226 元。      | 复查停止、审批、交付与处置。拒绝候选不等于条目终结，仍有在途写入时不得结项。另查 17 项技能及模型、指令、扩展旧版本。 |
| W5   | S2 切页后由 2 条变 4 条，S1 仍为 2 条，共 97 个样例。换账号、删来源、同名重建，检查实际模型输入。报告按原文区间复核。 分开核对文件夹偏好与 Work 来源。 | 查引文、活动和原始调用，验证跨位置误召回为零，过期授权无法注入。                                                     |
| W6   | 旧根只读对照。W41 正常 60/10/0/30，FP-071 未知时 60/10/1/29。重启 OFF，授权不等于选择。                                                                | 逐项收 W01–12、M01–12、D01–16 和 F01–16 证据。实机未复现的卡片不得记为 clean。                                   |
| W7   | E-40 核对 39/40、T29 与适用机会分母。编辑样本后拒绝旧回归凭据，导出断线查远端对象。                                                                    | 复查匿名化、评分超时、零作业、证据保留和版本一致性，交给 49。                                                        |
| W8   | 从已复核样票办理至原生审批再回查，分别验证撤权、离线和重复事件。                                                                                       | 核查两端各自 O01 至 O16 和会话回归。平台侧记录、模拟和真实 Worker 分开。                                             |
| W9   | 原有回归加飞书与钉钉各 16 个故障场景、OA-D01 至 OA-D06。检查原票、事项、会话、申请四处回写。                                                           | 核对双平台真实证据、受限试点记录、本地工程检查、OCR 和主线。缺证不得发布。                                           |

外环证据在各汇总任务的 `outer-loop/`。W0–W9 的收口人依次按 02、11、54、22、27、37、60、46、76、49 分配。各波全部任务交证后再执行 Source Wave、Live Pass 和 Triage，不能只验收汇总任务。

### 3. 许愿池：增量需求接入

- **推进现有计划。** 总控确认后先核对对应独立 PLAN。批准后按 Ready 领取，用 `poteto-mode` 实施，按项目 Skill 交证，按授权范围同步状态。
- **新增需求。** 先明确目标、非目标和可证伪的验收条件。Issue 和 SPEC 二选一形成唯一规格，再同步总控、门禁、写入范围及已存在的派生视图。范围获批后单独编制 PLAN。
- **发现缺陷。** 记录复现、影响版本、证据路径和阻塞节点。已有同一问题则关联原任务，新增产品缺陷单独立项。未经批准不在外环修改产品。

## 四、开发历程（Development Evolution Log）

| 日期       | Wave / 任务     | Commit / PR / 动作                                                                                | 核心产出与验证证据                                                                                                                                                                      | 状态 / 阻塞                                        |
| ---------- | --------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 2026-12-22 | 架构与规格      | 核对用户在当前会话中对架构及“Issue 拆分确认”的指令                                              | [架构](ARCHITECTURE_AND_PLAN.md)与 49 份本地 Issue 作为本版输入。文件中原 Draft 标记保留。                                                                                               | 当时仅确认本地规格，尚未发布                       |
| 2026-12-22 | W0 / FM-003     | 引用拆分阶段既有失败记录，本次未重跑                                                              | [原测试](../../tests/core/resources/resources.integration.test.ts#L348)过滤 `optional-invoice-`，4 例失败，32 例未选。available、empty、error 的工具声明不符，missing 的发现列表为空。 | 根因和修复后结果待验                               |
| 2026-12-22 | W0–W6          | 在 `docs/ci-development-guide` 核对，既有 HEAD 为 `393c31c`，并非本次交付提交                 | 49 节点、76 直接依赖、32 对候选、313 项边界。第一章记录调度对照，第三章记录阻塞模拟。                                                                                                   | 总控草案，未运行产品内环、外环、远端 CI 或实机验收 |
| 2026-12-22 | 接口修订        | 在 `docs/flowmate-api-contracts` 核对原始契约与 Web 投影                                        | 101 组目标 DTO 样例、21 条既有 Zod 断言、一次 SQLite 顺序重放。未运行真实网关或并发负载                                                                                                 | 原版确认继续有效，本次接口改动待确认               |
| 2026-12-23 | v2.1.0 草案     | docs/flowmate-v210-self-hosted · 原版总控及接口修订已确认                                        | 49 项保留，新增 50–61，重新核对双模式、命令、四端交互与调度。详见架构第七章                                                                                                            | 待评审。Docker 引擎不可达，PG 与 Figma 对照未验    |
| 2026-12-23 | W0–W8 计划编制 | docs/flowmate-v210-issue-plans · 以 393c31c 为代码定位基线                                       | 用户确认 v2.1.0 原规格和总控。新增 61 份实施与测试计划，原任务依赖、泳道和门禁不变。FM-060 的夹具与实际 E2E 入口已在计划中区分                                                          | Draft · 未获实施授权。未运行产品测试              |
| 2026-12-23 | W0–W8 远端映射 | [GitHub Issues](https://github.com/ChaoDiDiaoAA/Flowmate/issues)                                   | 原 #6–#33 已关闭。61 项新规格按 FM 标识核对，远程 #36–#96 为 Open。任务、计划与交互图双向查找。                                                                                       | 只同步引用。PLAN 待批，未授权实施                  |
| 2026-12-23 | v2.2.8 文档草案 | main · 8a40de1，远程只读                                                                         | 76 个节点、161 条直接依赖、218 个实施单元、959 项 AC、1432 个 TC。计划平铺到 v2.2，旧版数据见上文                                                                                       | 当时待确认，见下一行                               |
| 2026-12-23 | v2.2.8 规格同步 | 61 份修订、15 份新建，主线总验 [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) 调整至 W9 | 用户确认本版架构、规格、DAG 与 76 份计划。新增 [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) 至 [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111)。                 | 76 项 Open，未认领、未实施                         |
| 2026-12-26 | W0 · M0 | main · c0db803，#36–38 已关闭 | Source Wave 核对聊天、研究与发票。Live Pass 重跑隔离、技能四例、原有配方 3 项、资源及四端 10 项。Triage 为 changed，补齐[验证地图](../../.agents/skills/verify-flowmate/features/README.md)。 | W1 先验证 04、12。E2E 170 通过，5 条件跳过。跨 Windows 账户、物理手机和真实设备桥未验。远程 CI 未运行。 |
| 2026-12-26 | W1 · M1 | main · 61df2b3，#39–47 已关闭 | Source Wave 核对原有四份配方。Live Pass 单元 1704/3、集成 3081/60、E2E 170/5（通过/跳过）。首次 E2E 导航计数失败 5 项，[#125](https://github.com/ChaoDiDiaoAA/Flowmate/pull/125) 修复后完整重跑 E2E，0 失败。Triage 为 changed，补充[验证地图](../../.agents/skills/verify-flowmate/features/web-and-access.md)。 | 受控身份源、只读自托管夹具和副本迁移不替代生产验收。W2 先核对 50、51。远程 CI 未运行。 |
| 2026-12-26 | W2、W3 · M1 进行中 | main · 749b022，#48–51、#63、#85–88 已关闭 | Source Wave 复核 5 份功能配方。Live Pass 隔离 5 项，桌面聊天、研究、发票各 1 项，静态回放 6 项，Web 与身份等 24 项通过。补充[发票](../../.agents/skills/verify-flowmate/features/invoice-review.md)和[自托管与权限](../../.agents/skills/verify-flowmate/features/web-and-access.md)配方。 | 当时未完成的电源场景见下行。远程 CI 未执行。 |
| 2026-12-26 | W2 · M1 | main · 27257aa，#85–89 全部关闭 | Source Wave 核对五份配方。Live Pass 隔离 5 项、桌面 6 项、四端回放 6 项、Web 与权限 24 项通过。Triage 为 changed，补充[研究](../../.agents/skills/verify-flowmate/features/research.md)和[执行许可](../../.agents/skills/verify-flowmate/features/web-and-access.md)。 | G10 第一段通过。用户认可 #89 的隔离实测和电源模拟。TC-10、11、12 实机待补测，不阻塞。#54 可进入。远程 CI 未执行。 |
| 2026-12-26 | W3 · M1 | main · 44cdecf，#54–57 和 [#146](https://github.com/ChaoDiDiaoAA/Flowmate/pull/146) 已合并 | Source Wave 核对五份配方。Live Pass 在同版运行 bun --no-env-file run test，单元 1704/3、集成 3108/65、E2E 170/5（通过/跳过），零失败。热重载和面板拖动在本次整套运行通过。Triage 为 changed，补入[补件回查](../../.agents/skills/verify-flowmate/features/web-and-access.md)。 | G4 双主体、双客户端验证通过。手机断线后电脑查回原号，其他主体和撤权终端拒绝读取。G9 和 G10 第一段已复核。M1 通过，进入 W4。#89 电源实测待补测。远程 CI 未执行。 |
| 2026-12-27 | W4 · M2 | main · d31d22a，PR #148–163 已合并 | Source Wave 复核五份配方。Live Pass 通过 5 项隔离检查、3 项桌面、6 项静态、24 项权限与布局，批次 07 主线复验通过。完整本地 bun --no-env-file run test 返回 0，单元 1704/3、集成 3150/72、E2E 171/6（通过/跳过），零失败。Triage 为 changed，修订受信终端接线说明和补件按钮名称。 | G5 批次、G10 恢复与 G12 来源完成隔离验证。移动端为触控视口，常驻宿主、实体手机与 Figma 分开核验。#89 电源待补测。远程 CI 未执行。 |
| 2026-12-27 | W5 · M2 | main · 57d1997，PR #165–179 已合并 | Source Wave 检查 5 份功能配方。Live Pass 通过隔离 5 项、桌面 3 项、静态 6 项、权限与布局 24 项、目录 5 项。#177 修复 101 条输入批次。首轮完整测试在 773492b 有 1 项桌面失败，#179 恢复首条会话入口并验证标题确认。修复后 bun --no-env-file run test 返回 0，单元 1704/3、集成 3184/74、E2E 171/6（通过/跳过），零失败。Triage 为 changed，补充旧会话、目录清理和研究报告验证。 | 55 项已关闭，W6 先核对 #94。#89 电源实机待补测，不阻塞。常驻宿主、实体手机、性能对照与 Figma 仍按各项记录另验。远程 CI 未执行。 |
| 2026-12-27 | W6 · M2 | main · 40eb261，PR #181、#182、#183 已合并 | Source Wave 核对 5 份配方。Live Pass 常规 43 项、迁移与存储 85 项、百票冷启动 1 项通过。#182 的隐藏窗口取帧失败，#183 改为软件离屏绘制后主线两组通过。完整本地测试单元 1704/3、集成 3185/75、E2E 171/7（通过/跳过），0 失败。Triage 为 changed，补充切换预检和百票恢复。 | 57 项已关闭。#89 TC-10 至 TC-12 和 #95 TC-11 至 TC-13 待专机补测，均获准不阻塞。未进行生产迁移。远程 CI 未执行。 |
| 2026-12-27 | W7 · M3 | main · 3d9ef01，PR #185–190 已合并 | Source Wave 核对 5 份配方和总入口。Live Pass 46 项与 PG 成员回归 1 项通过。完整本地测试类型、Web 和桌面构建通过。单元 1704/3、集成 3195/76（通过/跳过）。首次 E2E 170/7、1 失败，dev.e2e 在修复临时 Main 后未等到重建。原用例连续 3 次通过，同提交完整 E2E 复跑 171/7、零失败。Triage 为 changed，补齐评测和 OA 验证入口。 | 63 项已关闭。监听超时原因未确认。#89、#95 各三项专机补测不阻塞。企业审批未外发。远程 CI 未执行。 |
| 2026-12-27 | W8 · M3 | main · 8224b61，PR #192–209 已合并 | Source Wave 核对六份配方。Live Pass 48 项，另验独立库与受控适配器。#204 四端核对，#205 登记 Web 路由，#206 接通桌面快捷指令。b7b2922 本地单元 1704/3、集成 3205/84（通过/跳过）。E2E 两轮均为 170/7 和 1 次补件截图超时。原用例单跑 3 次通过。#208 从 Electron 窗口取帧，保留 30 秒上限，8224b61 完整 E2E 171/7、0 失败。#209 双平台补测 Windows 227 条断言，Linux 179 条。Triage 为 changed，补入 OA 配方。 | 双平台本人自审与回写通过。生产上线前仍须独立财务签认。#89、#95 的 6 项专机验证保留。远程 CI 未执行。 |
| 2026-12-27 | W9 · G8 | [PR #211](https://github.com/ChaoDiDiaoAA/Flowmate/pull/211) · b0e3266 | Source Wave 核对六份配方，补齐四端样例及错证拒绝。Live Pass 三轮 18 项通过，主线复跑 6 项通过。本地完整套件单元 1704/3、集成 3205/84、E2E 177/7（通过/跳过），0 失败。Triage 为 changed，见[外环](../verification/issue-FM-049/outer-loop/results.md)。 | #84、#110 已关闭。生产发布仍待独立财务签认。实体手机单列待补测。未执行远程 CI。 |

定向复验记录。`bun --no-env-file test --isolate --timeout 30000 ./tests/core/resources/resources.integration.test.ts -t "optional-invoice-"` 在 8a40de1 通过 4 项，失败 0 项，6.36 秒。后续完整文件 36 项和桌面资源 4 项均通过，见 FM-003 证据。历史轮次与数字不是本版进度。

## 五、版本级任务编排与状态核对

**启动判断。** 先核实规格确认、总控批准、独立 PLAN 路径与批准记录。再核对前一里程碑、本行全部直接前置、共享资源与验证基线。每项前置默认要求 Merged 且相应门禁通过。仅在明确授权、标明适用版本和下游范围后，可用 LocalVerified 代替指定合并条件。当前没有此类授权。#84 已完成工程核对。G8 和 G16 已核对本人自审及回写，手机补测不阻塞 #84。M0、M1、M2 分别指第一章 G0、G4（含 G9、G10 起始段）、G6（含 G11） 的放行记录。

[计划目录](../plans/v2.2/)按 FM 编号平铺，数字依次为 U、AC、TC。76 个节点、161 条直接依赖、218 个实施单元、959 项 AC、1432 个 TC。均为计划量。2026-12-27 回读 GitHub。76 项已关闭。

| 版本/Wave  | 任务 ID | 唯一规格（Issue 或 SPEC.md）                                                    | PLAN.md 路径/批准                                                   | 依赖门禁                                   | 本地验收证据                                           | Commit | PR/CI       | 远端状态                                                           |
| ---------- | ------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------ | ------ | ----------- | ------------------------------------------------------------------ |
| 2.2.8 / W0 | FM-001  | [FM-001 隔离入口](../issue/FM-001-建立四端隔离验证入口并核实启动与清理.md)       | [PLAN](../plans/v2.2/FM-001-PLAN.md) · Done / 已合并 · 3/8/11  | 无                                         | [实测](../../docs/verification/issue-FM-001/baseline/windows-20261226/results.md) | c6560de | [#112](https://github.com/ChaoDiDiaoAA/Flowmate/pull/112) / 远程未执行 | [#36](https://github.com/ChaoDiDiaoAA/Flowmate/issues/36) · Closed   |
| 2.2.8 / W0 | FM-003  | [FM-003 技能回归](../issue/FM-003-修复发票技能可选工具声明与发现结果不一致.md)   | [PLAN](../plans/v2.2/FM-003-PLAN.md) · Done / 已合并 · 3/8/15  | 无                                         | [实测](../../docs/verification/issue-FM-003/baseline/windows-20261226/results.md) | 2e180e1 | [#114](https://github.com/ChaoDiDiaoAA/Flowmate/pull/114) / 远程未执行 | [#38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) · Closed   |
| 2.2.8 / W0 | FM-002  | [FM-002 四端基线](../issue/FM-002-固化四端业务样本和前端对照基线.md)             | [PLAN](../plans/v2.2/FM-002-PLAN.md) · Done / 已合并 · 3/10/14 | 01                                         | [实测](../../docs/verification/issue-FM-002/baseline/windows-20261226/results.md) | c0db803 | [#115](https://github.com/ChaoDiDiaoAA/Flowmate/pull/115) / 远程未执行 | [#37](https://github.com/ChaoDiDiaoAA/Flowmate/issues/37) · Closed   |
| 2.2.8 / W1 | FM-004  | [FM-004 Web选型](../issue/FM-004-用同一批次验证Web接入与企业业务宿主边界.md)     | [PLAN](../plans/v2.2/FM-004-PLAN.md) · Done / 已合并 · 3/8/11  | M0＋01                                     | [实测](../verification/issue-FM-004/contracts/windows-20261226/results.md) | 466e549 | [#117](https://github.com/ChaoDiDiaoAA/Flowmate/pull/117) / 远程未执行 | [#39](https://github.com/ChaoDiDiaoAA/Flowmate/issues/39) · Closed   |
| 2.2.8 / W1 | FM-012  | [FM-012 材料实验](../issue/FM-012-验证原件接收与解析服务的正式衔接.md)           | [PLAN](../plans/v2.2/FM-012-PLAN.md) · Done / 已合并 · 3/8/11  | M0＋01                                     | [实测](../verification/issue-FM-012/contracts/windows-20261226/results.md) | 07f6db9 | [#118](https://github.com/ChaoDiDiaoAA/Flowmate/pull/118) / 远程未执行 | [#47](https://github.com/ChaoDiDiaoAA/Flowmate/issues/47) · Closed   |
| 2.2.8 / W1 | FM-005  | [FM-005 共享界面](../issue/FM-005-迁移共享界面并验证原型组件在主仓运行.md)       | [PLAN](../plans/v2.2/FM-005-PLAN.md) · Done / 已合并 · 4/10/15 | M0＋02                                     | [实测](../verification/issue-FM-005/contracts/windows-20261226/results.md) | a601671 | [#119](https://github.com/ChaoDiDiaoAA/Flowmate/pull/119) / 远程未执行 | [#40](https://github.com/ChaoDiDiaoAA/Flowmate/issues/40) · Closed   |
| 2.2.8 / W1 | FM-006  | [FM-006 Web导航](../issue/FM-006-建立统一Web工程并按终端切换业务入口.md)         | [PLAN](../plans/v2.2/FM-006-PLAN.md) · Done / 已合并 · 3/10/14 | M0＋05                                     | [实测](../verification/issue-FM-006/contracts/windows-20261226/results.md) | bd454b4 | [#120](https://github.com/ChaoDiDiaoAA/Flowmate/pull/120) / 远程未执行 | [#41](https://github.com/ChaoDiDiaoAA/Flowmate/issues/41) · Closed   |
| 2.2.8 / W1 | FM-007  | [FM-007 桌面导航](../issue/FM-007-接入Electron工作台与受控桌面导航.md)           | [PLAN](../plans/v2.2/FM-007-PLAN.md) · Done / 已合并 · 3/14/20 | M0＋05                                     | [实测](../verification/issue-FM-007/contracts/windows-20261226/results.md) | 58b93d0 | [#121](https://github.com/ChaoDiDiaoAA/Flowmate/pull/121) / 远程未执行 | [#42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) · Closed   |
| 2.2.8 / W1 | FM-008  | [FM-008 登录成员](../issue/FM-008-建立可信登录与组织成员上下文.md)               | [PLAN](../plans/v2.2/FM-008-PLAN.md) · Done / 已合并 · 3/14/23 | M0＋04、06                                 | [实测](../verification/issue-FM-008/contracts/windows-20261226/results.md) | 76f31b9 | [#122](https://github.com/ChaoDiDiaoAA/Flowmate/pull/122) / 远程未执行 | [#43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) · Closed   |
| 2.2.8 / W1 | FM-009  | [FM-009 统一受理](../issue/FM-009-统一桌面与Web的命令受理和回执查询.md)          | [PLAN](../plans/v2.2/FM-009-PLAN.md) · Done / 已合并 · 4/11/19 | M0＋08、07                                 | [实测](../verification/issue-FM-009/contracts/windows-20261226/results.md) | 6d6d893 | [#123](https://github.com/ChaoDiDiaoAA/Flowmate/pull/123) / 远程未执行 | [#44](https://github.com/ChaoDiDiaoAA/Flowmate/issues/44) · Closed   |
| 2.2.8 / W1 | FM-010  | [FM-010 对象授权](../issue/FM-010-按对象和动作核验财务与经办人权限.md)           | [PLAN](../plans/v2.2/FM-010-PLAN.md) · Done / 已合并 · 3/8/11  | M0＋09                                     | [实测](../verification/issue-FM-010/contracts/windows-20261226/results.md) | 7da3336 | [#124](https://github.com/ChaoDiDiaoAA/Flowmate/pull/124) / 远程未执行 | [#45](https://github.com/ChaoDiDiaoAA/Flowmate/issues/45) · Closed   |
| 2.2.8 / W1 | FM-011  | [FM-011 归属迁移](../issue/FM-011-验证历史数据归属与版本迁移的可恢复性.md)       | [PLAN](../plans/v2.2/FM-011-PLAN.md) · Done / 已合并 · 3/8/11  | M0＋09                                     | [实测](../verification/issue-FM-011/contracts/windows-20261226/results.md) | 61df2b3 | [#126](https://github.com/ChaoDiDiaoAA/Flowmate/pull/126) / 远程未执行 | [#46](https://github.com/ChaoDiDiaoAA/Flowmate/issues/46) · Closed   |
| 2.2.8 / W2 | FM-050  | [FM-050 本地启动](../issue/FM-050-核验本地唯一写者与启动修正.md)                 | [PLAN](../plans/v2.2/FM-050-PLAN.md) · Done / 已合并 · 3/14/17 | M0＋01                                     | [实测](../verification/issue-FM-050/contracts/windows-20261226/results.md) | ff657a5 | [#128](https://github.com/ChaoDiDiaoAA/Flowmate/pull/128) / 远程未执行 | [#85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) · Closed   |
| 2.2.8 / W2 | FM-051  | [FM-051 容器接线](../issue/FM-051-建立本机Docker三服务与受限桥接.md)             | [PLAN](../plans/v2.2/FM-051-PLAN.md) · Done / 已合并 · 3/12/15 | M0＋01                                     | [实测](../verification/issue-FM-051/contracts/windows-20261226/results.md) | 6adcd46 | [#130](https://github.com/ChaoDiDiaoAA/Flowmate/pull/130) / 远程未执行 | [#86](https://github.com/ChaoDiDiaoAA/Flowmate/issues/86) · Closed   |
| 2.2.8 / W2 | FM-052  | [FM-052 业务专库](../issue/FM-052-接入既有PostgreSQL并迁移业务事务.md)           | [PLAN](../plans/v2.2/FM-052-PLAN.md) · Done / 已合并 · 3/9/12  | M0＋11、51                                 | [实测](../verification/issue-FM-052/contracts/windows-20261226/results.md) | 472f3d0 | [#131](https://github.com/ChaoDiDiaoAA/Flowmate/pull/131) / 远程未执行 | [#87](https://github.com/ChaoDiDiaoAA/Flowmate/issues/87) · Closed   |
| 2.2.8 / W2 | FM-053  | [FM-053 原生卷](../issue/FM-053-核验原生卷绑定与Pi任务恢复.md)                   | [PLAN](../plans/v2.2/FM-053-PLAN.md) · Done / 已合并 · 3/18/27 | M0＋50、51                                 | [实测](../verification/issue-FM-053/contracts/windows-20261226/results.md) | 1b4ad95 | [#132](https://github.com/ChaoDiDiaoAA/Flowmate/pull/132) / 远程未执行 | [#88](https://github.com/ChaoDiDiaoAA/Flowmate/issues/88) · Closed   |
| 2.2.8 / W2 | FM-054  | [FM-054 执行许可](../issue/FM-054-实现本机控制协议与当次执行许可.md)             | [PLAN](../plans/v2.2/FM-054-PLAN.md) · Done / 电源待补测 · 4/18/28 | M0＋09、52、53                             | [实测](../verification/issue-FM-054/contracts/windows-20261226/results.md) | 27257aa | [#140](https://github.com/ChaoDiDiaoAA/Flowmate/pull/140) / 远程未执行 | [#89](https://github.com/ChaoDiDiaoAA/Flowmate/issues/89) · Closed   |
| 2.2.8 / W3 | FM-013  | [FM-013 原件绑定](../issue/FM-013-登记票据并将原件与解析版本可靠绑定.md)         | [PLAN](../plans/v2.2/FM-013-PLAN.md) · Done / 已合并 · 4/22/34 | M0＋10、11、12、52                         | [实测](../verification/issue-FM-013/contracts/windows-20261226/results.md) | b567371 | [#133](https://github.com/ChaoDiDiaoAA/Flowmate/pull/133) / 远程未执行 | [#48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) · Closed   |
| 2.2.8 / W3 | FM-028  | [FM-028 私有目录](../issue/FM-028-为本人建立可持久查询的一级私有目录.md)         | [PLAN](../plans/v2.2/FM-028-PLAN.md) · Done / 已合并 · 3/16/24 | M0＋10、11                                 | [实测](../verification/issue-FM-028/contracts/windows-20261226/results.md) | 33504a4 | [#134](https://github.com/ChaoDiDiaoAA/Flowmate/pull/134) / 远程未执行 | [#63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) · Closed   |
| 2.2.8 / W3 | FM-014  | [FM-014 证据定位](../issue/FM-014-从台账与原件工作台定位证据和只读历史.md)       | [PLAN](../plans/v2.2/FM-014-PLAN.md) · Done / 已合并 · 3/18/27 | M0＋13                                     | [实测](../verification/issue-FM-014/contracts/windows-20261226/results.md) | 695cfda | [#135](https://github.com/ChaoDiDiaoAA/Flowmate/pull/135) / 远程未执行 | [#49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) · Closed   |
| 2.2.8 / W3 | FM-019  | [FM-019 固定票组](../issue/FM-019-固定票组并创建可独立追踪的持续事项.md)         | [PLAN](../plans/v2.2/FM-019-PLAN.md) · Done / 已合并 · 4/26/37 | M0＋13、54                                 | [实测](../verification/issue-FM-019/contracts/windows-20261226/results.md) | f0e3f49 | [#142](https://github.com/ChaoDiDiaoAA/Flowmate/pull/142) / 远程未执行 | [#54](https://github.com/ChaoDiDiaoAA/Flowmate/issues/54) · Closed   |
| 2.2.8 / W3 | FM-015  | [FM-015 单票候选](../issue/FM-015-从单票取证与金额复算生成可追溯候选.md)         | [PLAN](../plans/v2.2/FM-015-PLAN.md) · Done / 已合并 · 3/20/28 | M0＋14、03                                 | [实测](../verification/issue-FM-015/contracts/windows-20261226/results.md) | 7ea7e3b | [#136](https://github.com/ChaoDiDiaoAA/Flowmate/pull/136) / 远程未执行 | [#50](https://github.com/ChaoDiDiaoAA/Flowmate/issues/50) · Closed   |
| 2.2.8 / W3 | FM-016  | [FM-016 人工复核](../issue/FM-016-保存人工复核版本并按原候选接受或拒绝.md)       | [PLAN](../plans/v2.2/FM-016-PLAN.md) · Done / 已合并 · 4/28/41 | M0＋15                                     | [实测](../verification/issue-FM-016/contracts/windows-20261226/results.md) | 749b022 | [#137](https://github.com/ChaoDiDiaoAA/Flowmate/pull/137) / 远程未执行 | [#51](https://github.com/ChaoDiDiaoAA/Flowmate/issues/51) · Closed   |
| 2.2.8 / W3 | FM-020  | [FM-020 逐票调度](../issue/FM-020-逐票调度并让缺件票不阻塞其他票据.md)           | [PLAN](../plans/v2.2/FM-020-PLAN.md) · Done / 已合并 · 3/11/17 | M0＋19、15                                 | [实测](../verification/issue-FM-020/contracts/windows-20261226/results.md) | 12f134c | [#143](https://github.com/ChaoDiDiaoAA/Flowmate/pull/143) / 远程未执行 | [#55](https://github.com/ChaoDiDiaoAA/Flowmate/issues/55) · Closed   |
| 2.2.8 / W3 | FM-021  | [FM-021 指派待办](../issue/FM-021-按指派关系向电脑和手机分发个人待办.md)         | [PLAN](../plans/v2.2/FM-021-PLAN.md) · Done / 已合并 · 3/17/28 | M0＋20                                     | [实测](../verification/issue-FM-021/contracts/windows-20261226/results.md) | fe7c36c | [#144](https://github.com/ChaoDiDiaoAA/Flowmate/pull/144) / 远程未执行 | [#56](https://github.com/ChaoDiDiaoAA/Flowmate/issues/56) · Closed   |
| 2.2.8 / W3 | FM-022  | [FM-022 补料回执](../issue/FM-022-补料断线后按原请求查回执且只写入一次.md)       | [PLAN](../plans/v2.2/FM-022-PLAN.md) · Done / 已合并 · 3/17/25 | M0＋21                                     | [实测](../verification/issue-FM-022/contracts/windows-20261226/results.md) | dfabfe6 | [#145](https://github.com/ChaoDiDiaoAA/Flowmate/pull/145) / 远程未执行 | [#57](https://github.com/ChaoDiDiaoAA/Flowmate/issues/57) · Closed   |
| 2.2.8 / W4 | FM-018  | [FM-018 台账汇总](../issue/FM-018-让工作台与发票台账按同一业务口径汇总.md)       | [PLAN](../plans/v2.2/FM-018-PLAN.md) · Done / 已合并 · 3/13/19 | M1＋16                                     | [实测](../verification/issue-FM-018/contracts/windows-20261226/results.md) | 342cfd5 | [#148](https://github.com/ChaoDiDiaoAA/Flowmate/pull/148) / 远程未执行 | [#53](https://github.com/ChaoDiDiaoAA/Flowmate/issues/53) · Closed   |
| 2.2.8 / W4 | FM-026  | [FM-026 逐票处置](../issue/FM-026-关联人工决定并按逐票处置条件结项.md)           | [PLAN](../plans/v2.2/FM-026-PLAN.md) · Done / 已合并 · 3/12/19 | M1＋16、20                                 | [实测](../verification/issue-FM-026/contracts/windows-20261226/results.md) | 9e289ee | [#149](https://github.com/ChaoDiDiaoAA/Flowmate/pull/149) / 远程未执行 | [#61](https://github.com/ChaoDiDiaoAA/Flowmate/issues/61) · Closed   |
| 2.2.8 / W4 | FM-023  | [FM-023 停止续跑](../issue/FM-023-按原尝试确认停止并安全续跑或取消.md)           | [PLAN](../plans/v2.2/FM-023-PLAN.md) · Done / 已合并 · 3/18/29 | M1＋22、54                                 | [实测](../verification/issue-FM-023/contracts/windows-20261226/results.md) | 06323b2 | [#150](https://github.com/ChaoDiDiaoAA/Flowmate/pull/150) / 远程未执行 | [#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) · Closed   |
| 2.2.8 / W4 | FM-025  | [FM-025 设备审批](../issue/FM-025-为网页读取和桌面操作落实单次人工审批.md)       | [PLAN](../plans/v2.2/FM-025-PLAN.md) · Done / 已合并 · 3/25/32 | M1＋19                                     | [实测](../verification/issue-FM-025/contracts/windows-20261226/results.md) | d6b1a37 | [#151](https://github.com/ChaoDiDiaoAA/Flowmate/pull/151) / 远程未执行 | [#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) · Closed   |
| 2.2.8 / W4 | FM-039  | [FM-039 提示版本](../issue/FM-039-发布提示词新版本并保留原运行资源快照.md)       | [PLAN](../plans/v2.2/FM-039-PLAN.md) · Done / 已合并 · 3/14/23 | M1＋10                                     | [实测](../verification/issue-FM-039/contracts/windows-20261226/results.md) | 8f96c28 | [#152](https://github.com/ChaoDiDiaoAA/Flowmate/pull/152) / 远程未执行 | [#74](https://github.com/ChaoDiDiaoAA/Flowmate/issues/74) · Closed   |
| 2.2.8 / W4 | FM-040  | [FM-040 技能试用](../issue/FM-040-把十七个技能样例接入真实能力检查与受控试用.md) | [PLAN](../plans/v2.2/FM-040-PLAN.md) · Done / 已合并 · 3/32/41 | M1＋03、10                                 | [实测](../verification/issue-FM-040/contracts/windows-20261226/results.md) | e986ebb | [#153](https://github.com/ChaoDiDiaoAA/Flowmate/pull/153) / 远程未执行 | [#75](https://github.com/ChaoDiDiaoAA/Flowmate/issues/75) · Closed   |
| 2.2.8 / W4 | FM-038  | [FM-038 模型配置](../issue/FM-038-按用途管理模型连接与新请求配置.md)             | [PLAN](../plans/v2.2/FM-038-PLAN.md) · Done / 已合并 · 3/17/26 | M1＋10                                     | [实测](../verification/issue-FM-038/contracts/windows-20261226/results.md) | 2422a7c | [#154](https://github.com/ChaoDiDiaoAA/Flowmate/pull/154) / 远程未执行 | [#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) · Closed   |
| 2.2.8 / W4 | FM-041  | [FM-041 扩展实例](../issue/FM-041-按扩展依赖和实例状态控制启用停用与释放.md)     | [PLAN](../plans/v2.2/FM-041-PLAN.md) · Done / 已合并 · 2/12/21 | M1＋40                                     | [实测](../verification/issue-FM-041/contracts/windows-20261226/results.md) | 91ba364 | [#155](https://github.com/ChaoDiDiaoAA/Flowmate/pull/155) / 远程未执行 | [#76](https://github.com/ChaoDiDiaoAA/Flowmate/issues/76) · Closed   |
| 2.2.8 / W4 | FM-055  | [FM-055 派发对账](../issue/FM-055-按代次领取派发并对账原生提交.md)               | [PLAN](../plans/v2.2/FM-055-PLAN.md) · Done / 已合并 · 3/14/17 | M1＋19、20、54                             | [实测](../verification/issue-FM-055/contracts/windows-20261227/results.md) | 7f535ae | [#156](https://github.com/ChaoDiDiaoAA/Flowmate/pull/156) / 远程未执行 | [#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) · Closed   |
| 2.2.8 / W4 | FM-058  | [FM-058 资源交接](../issue/FM-058-按原版本续传提示词与技能资源.md)               | [PLAN](../plans/v2.2/FM-058-PLAN.md) · Done / 已合并 · 2/12/15 | M1＋13、52                                 | [实测](../verification/issue-FM-058/contracts/windows-20261227/results.md) | 0487f0c | [#157](https://github.com/ChaoDiDiaoAA/Flowmate/pull/157) / 远程未执行 | [#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) · Closed   |
| 2.2.8 / W4 | FM-017  | [FM-017 结果领取](../issue/FM-017-按已接受版本交付并让经办人领取结果.md)         | [PLAN](../plans/v2.2/FM-017-PLAN.md) · Done / 已合并 · 3/14/23 | M1＋16                                     | [实测](../verification/issue-FM-017/contracts/windows-20261227/results.md) | 4ca091b | [#158](https://github.com/ChaoDiDiaoAA/Flowmate/pull/158) / 远程未执行 | [#52](https://github.com/ChaoDiDiaoAA/Flowmate/issues/52) · Closed   |
| 2.2.8 / W4 | FM-056  | [FM-056 恢复中心](../issue/FM-056-在桌面恢复中心只继续获准事项.md)               | [PLAN](../plans/v2.2/FM-056-PLAN.md) · Done / 已合并 · 3/18/22 | M1＋07、23、54、55                         | [实测](../verification/issue-FM-056/contracts/windows-20261227/results.md) | 51dae23 | [#159](https://github.com/ChaoDiDiaoAA/Flowmate/pull/159) / 远程未执行 | [#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) · Closed   |
| 2.2.8 / W4 | FM-057  | [FM-057 输入队列](../issue/FM-057-核对原生输入队列与控制回执.md)                 | [PLAN](../plans/v2.2/FM-057-PLAN.md) · Done / 已合并 · 3/12/16 | M1＋55                                     | [实测](../verification/issue-FM-057/contracts/windows-20261227/results.md) | 6a74791 | [#160](https://github.com/ChaoDiDiaoAA/Flowmate/pull/160) / 远程未执行 | [#92](https://github.com/ChaoDiDiaoAA/Flowmate/issues/92) · Closed   |
| 2.2.8 / W4 | FM-062  | [FM-062 来源资格](../issue/FM-062-按原票和处置凭证核定可报销费用.md)             | [PLAN](../plans/v2.2/FM-062-PLAN.md) · Done / 已合并 · 2/3/5   | M1＋10、13、16、26、52                     | [实测](../verification/issue-FM-062/oa/windows-20261227/results.md) | 2dc9f66 | [#161](https://github.com/ChaoDiDiaoAA/Flowmate/pull/161) / 远程未执行 | [#97](https://github.com/ChaoDiDiaoAA/Flowmate/issues/97) · Closed   |
| 2.2.8 / W4 | FM-024  | [FM-024 原结果补投](../issue/FM-024-按原生凭证补投自托管执行结果.md)             | [PLAN](../plans/v2.2/FM-024-PLAN.md) · Done / 已合并 · 3/15/20 | M1＋19、55、57                             | [实测](../verification/issue-FM-024/contracts/windows-20261227/results.md) | 6422160 | [#162](https://github.com/ChaoDiDiaoAA/Flowmate/pull/162) / 远程未执行 | [#59](https://github.com/ChaoDiDiaoAA/Flowmate/issues/59) · Closed   |
| 2.2.8 / W4 | FM-027  | [FM-027 批次联验](../issue/FM-027-联验批次07从两票交接到经办人领取结果.md)       | [PLAN](../plans/v2.2/FM-027-PLAN.md) · Done / 已合并 · 3/9/13  | M1＋17、18、23、24、25、26、56、58         | [实测](../verification/issue-FM-027/contracts/windows-20261227/results.md) | d31d22a | [#163](https://github.com/ChaoDiDiaoAA/Flowmate/pull/163) / 远程未执行 | [#62](https://github.com/ChaoDiDiaoAA/Flowmate/issues/62) · Closed   |
| 2.2.8 / W5 | FM-029  | [FM-029 会话目录](../issue/FM-029-在工作区创建和管理会话并保留历史入口.md)       | [PLAN](../plans/v2.2/FM-029-PLAN.md) · Done / 已合并 · 4/21/37 | M1＋28、13                                 | [实测](../verification/issue-FM-029/contracts/windows-20261227/results.md) | a5e0fac | [#165](https://github.com/ChaoDiDiaoAA/Flowmate/pull/165) / 远程未执行 | [#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) · Closed   |
| 2.2.8 / W5 | FM-035  | [FM-035 研究计划](../issue/FM-035-创建研究任务并确认有版本的资料范围与计划.md)   | [PLAN](../plans/v2.2/FM-035-PLAN.md) · Done / 已合并 · 3/13/23 | M1＋14                                     | [实测](../verification/issue-FM-035/contracts/windows-20261227/results.md) | cb80f42 | [#166](https://github.com/ChaoDiDiaoAA/Flowmate/pull/166) / 远程未执行 | [#70](https://github.com/ChaoDiDiaoAA/Flowmate/issues/70) · Closed   |
| 2.2.8 / W5 | FM-030  | [FM-030 跨页保持](../issue/FM-030-跨功能切换时将消息草稿和迟到回复留在原会话.md) | [PLAN](../plans/v2.2/FM-030-PLAN.md) · Done / 已合并 · 4/15/26 | M1＋29                                     | [实测](../verification/issue-FM-030/contracts/windows-20261227/results.md) | 21e6209 | [#167](https://github.com/ChaoDiDiaoAA/Flowmate/pull/167) / 远程未执行 | [#65](https://github.com/ChaoDiDiaoAA/Flowmate/issues/65) · Closed   |
| 2.2.8 / W5 | FM-063  | [FM-063 事务与许可](../issue/FM-063-迁移审批账本并隔离执行与读写许可.md)         | [PLAN](../plans/v2.2/FM-063-PLAN.md) · Done / 已合并 · 2/3/5   | M1＋62、54                                 | [实测](../verification/issue-FM-063/oa/windows-20261227/results.md) | 2942dd8 | [#168](https://github.com/ChaoDiDiaoAA/Flowmate/pull/168) / 远程未执行 | [#98](https://github.com/ChaoDiDiaoAA/Flowmate/issues/98) · Closed   |
| 2.2.8 / W5 | FM-042  | [FM-042 子助手](../issue/FM-042-限制子助手委派范围并核验预算与停止收口.md)       | [PLAN](../plans/v2.2/FM-042-PLAN.md) · Done / 已合并 · 3/17/25 | M1＋19、41                                 | [实测](../verification/issue-FM-042/contracts/windows-20261227/results.md) | 1e8c001 | [#169](https://github.com/ChaoDiDiaoAA/Flowmate/pull/169) / 远程未执行 | [#77](https://github.com/ChaoDiDiaoAA/Flowmate/issues/77) · Closed   |
| 2.2.8 / W5 | FM-043  | [FM-043 运行时间线](../issue/FM-043-按角色展示活动历史与可追溯的运行时间线.md)   | [PLAN](../plans/v2.2/FM-043-PLAN.md) · Done / 已合并 · 3/24/33 | M1＋19、30                                 | [实测](../verification/issue-FM-043/contracts/windows-20261227/results.md) | edda687 | [#170](https://github.com/ChaoDiDiaoAA/Flowmate/pull/170) / 远程未执行 | [#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) · Closed   |
| 2.2.8 / W5 | FM-031  | [FM-031 历史回放](../issue/FM-031-按原始证据重放历史回答并隔离会话上下文.md)     | [PLAN](../plans/v2.2/FM-031-PLAN.md) · Done / 已合并 · 3/11/19 | M1＋30、14                                 | [实测](../verification/issue-FM-031/contracts/windows-20261227/results.md) | 36c54dd | [#171](https://github.com/ChaoDiDiaoAA/Flowmate/pull/171) / 远程未执行 | [#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) · Closed   |
| 2.2.8 / W5 | FM-032  | [FM-032 偏好确认](../issue/FM-032-让已确认偏好只在本人同一目录跨会话生效.md)     | [PLAN](../plans/v2.2/FM-032-PLAN.md) · Done / 已合并 · 3/17/28 | M1＋30                                     | [实测](../verification/issue-FM-032/contracts/windows-20261227/results.md) | 6adf95a | [#172](https://github.com/ChaoDiDiaoAA/Flowmate/pull/172) / 远程未执行 | [#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) · Closed   |
| 2.2.8 / W5 | FM-033  | [FM-033 引擎隔离](../issue/FM-033-保持Native与OpenViking的原绑定并验证撤权.md)   | [PLAN](../plans/v2.2/FM-033-PLAN.md) · Done / 已合并 · 3/11/19 | M1＋32                                     | [实测](../verification/issue-FM-033/contracts/windows-20261227/results.md) | f408df8 | [#173](https://github.com/ChaoDiDiaoAA/Flowmate/pull/173) / 远程未执行 | [#68](https://github.com/ChaoDiDiaoAA/Flowmate/issues/68) · Closed   |
| 2.2.8 / W5 | FM-036  | [FM-036 采集恢复](../issue/FM-036-使研究采集可停止恢复并保留原文证据.md)         | [PLAN](../plans/v2.2/FM-036-PLAN.md) · Done / 已合并 · 3/12/21 | M1＋35                                     | [实测](../verification/issue-FM-036/contracts/windows-20261227/results.md) | fae2bc5 | [#174](https://github.com/ChaoDiDiaoAA/Flowmate/pull/174) / 远程未执行 | [#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) · Closed   |
| 2.2.8 / W5 | FM-034  | [FM-034 删除清理](../issue/FM-034-删除私人目录时立即失效并防止同名重建串读.md)   | [PLAN](../plans/v2.2/FM-034-PLAN.md) · Done / 已合并 · 3/11/18 | M1＋33                                     | [实测](../verification/issue-FM-034/contracts/windows-20261227/results.md) | 0b590b2 | [#175](https://github.com/ChaoDiDiaoAA/Flowmate/pull/175) / 远程未执行 | [#69](https://github.com/ChaoDiDiaoAA/Flowmate/issues/69) · Closed   |
| 2.2.8 / W5 | FM-037  | [FM-037 报告引文](../issue/FM-037-交付可逐项复核的研究报告与部分结果.md)         | [PLAN](../plans/v2.2/FM-037-PLAN.md) · Done / 已合并 · 3/17/27 | M1＋36、31                                 | [实测](../verification/issue-FM-037/contracts/windows-20261227/results.md) | d245e1c | [#176](https://github.com/ChaoDiDiaoAA/Flowmate/pull/176) / 远程未执行 | [#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) · Closed   |
| 2.2.8 / W5 | FM-061  | [FM-061 事项记忆](../issue/FM-061-限定自托管事项记忆与来源授权.md)               | [PLAN](../plans/v2.2/FM-061-PLAN.md) · Done / 已合并 · 3/26/35 | M1＋19、33、52                             | [实测](../verification/issue-FM-061/contracts/windows-20261227/results.md) | 773492b | [#178](https://github.com/ChaoDiDiaoAA/Flowmate/pull/178) / 远程未执行 | [#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) · Closed   |
| 2.2.8 / W6 | FM-059  | [FM-059 存量迁移](../issue/FM-059-核验旧服务端数据迁移与回切.md)                 | [PLAN](../plans/v2.2/FM-059-PLAN.md) · Done / 已合并 · 3/8/11  | M1＋24、52、53、54                         | [实测](../verification/issue-FM-059/contracts/windows-20261227/results.md) | a7c5594 | [#181](https://github.com/ChaoDiDiaoAA/Flowmate/pull/181) / 远程未执行 | [#94](https://github.com/ChaoDiDiaoAA/Flowmate/issues/94) · Closed   |
| 2.2.8 / W6 | FM-060  | [FM-060 百票冷启动](../issue/FM-060-联验百票冷启动与未知外部效果.md)             | [PLAN](../plans/v2.2/FM-060-PLAN.md) · Done / 已合并 · 3/12/28 | M1＋27、42、43、56、57、58、59、61         | [实测](../verification/issue-FM-060/live/windows-20261227/results.md) | 6ab6463、40eb261 | [#182](https://github.com/ChaoDiDiaoAA/Flowmate/pull/182)＋[#183](https://github.com/ChaoDiDiaoAA/Flowmate/pull/183) / 远程未执行 | [#95](https://github.com/ChaoDiDiaoAA/Flowmate/issues/95) · Closed   |
| 2.2.8 / W7 | FM-044  | [FM-044 评测委托](../issue/FM-044-实测团队评测委托与试验目录隔离.md)             | [PLAN](../plans/v2.2/FM-044-PLAN.md) · Done / 已合并 · 2/7/9   | M2＋10                                     | [实测](../verification/issue-FM-044/regression/windows-20261227/results.md) | 01d665e | [#185](https://github.com/ChaoDiDiaoAA/Flowmate/pull/185) / 远程未执行 | [#79](https://github.com/ChaoDiDiaoAA/Flowmate/issues/79) · Closed   |
| 2.2.8 / W7 | FM-048  | [FM-048 工程检查](../issue/FM-048-在持续集成中分开验证工程回归与受限实机任务.md) | [PLAN](../plans/v2.2/FM-048-PLAN.md) · Done / 已合并 · 2/7/9   | M2＋06、07                                 | [实测](../verification/issue-FM-048/regression/windows-20261227/results.md) | 3b6af3f | [#186](https://github.com/ChaoDiDiaoAA/Flowmate/pull/186) / 远程未执行 | [#83](https://github.com/ChaoDiDiaoAA/Flowmate/issues/83) · Closed   |
| 2.2.8 / W7 | FM-045  | [FM-045 评分分母](../issue/FM-045-让桌面和团队端按真实分母核验评测结果.md)       | [PLAN](../plans/v2.2/FM-045-PLAN.md) · Done / 已合并 · 3/15/26 | M2＋38、44                                 | [实测](../verification/issue-FM-045/live/windows-20261227/results.md) | 51e8bbe | [#187](https://github.com/ChaoDiDiaoAA/Flowmate/pull/187) / 远程未执行 | [#80](https://github.com/ChaoDiDiaoAA/Flowmate/issues/80) · Closed   |
| 2.2.8 / W7 | FM-064  | [FM-064 连接与身份](../issue/FM-064-按企业成员校验平台连接和模板可用范围.md)     | [PLAN](../plans/v2.2/FM-064-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋63、08、10                             | [实测](../verification/issue-FM-064/oa/windows-20261227/results.md) | e6e6d00 | [#188](https://github.com/ChaoDiDiaoAA/Flowmate/pull/188) / 远程未执行 | [#99](https://github.com/ChaoDiDiaoAA/Flowmate/issues/99) · Closed   |
| 2.2.8 / W7 | FM-046  | [FM-046 回归发布](../issue/FM-046-把运行反馈转为受审样本并按版本发布回归基准.md) | [PLAN](../plans/v2.2/FM-046-PLAN.md) · Done / 已合并 · 4/15/26 | M2＋43、45                                 | [实测](../verification/issue-FM-046/live/windows-20261227/results.md) | bd3fb16 | [#189](https://github.com/ChaoDiDiaoAA/Flowmate/pull/189) / 远程未执行 | [#81](https://github.com/ChaoDiDiaoAA/Flowmate/issues/81) · Closed   |
| 2.2.8 / W7 | FM-047  | [FM-047 证据导出](../issue/FM-047-按授权导出脱敏评测证据并恢复失败的传输.md)     | [PLAN](../plans/v2.2/FM-047-PLAN.md) · Done / 已合并 · 3/11/18 | M2＋45                                     | [实测](../verification/issue-FM-047/live/windows-20261227/results.md) | 3d9ef01 | [#190](https://github.com/ChaoDiDiaoAA/Flowmate/pull/190) / 远程未执行 | [#82](https://github.com/ChaoDiDiaoAA/Flowmate/issues/82) · Closed   |
| 2.2.8 / W8 | FM-065  | [FM-065 飞书适配](../issue/FM-065-核验飞书原生审批模板和实例读写契约.md)         | [PLAN](../plans/v2.2/FM-065-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋64                                     | [实测](../verification/issue-FM-065/oa/windows-20261227/results.md) | 6efacd8 | [#192](https://github.com/ChaoDiDiaoAA/Flowmate/pull/192) / 远程未执行 | [#100](https://github.com/ChaoDiDiaoAA/Flowmate/issues/100) · Closed |
| 2.2.8 / W8 | FM-066  | [FM-066 钉钉适配](../issue/FM-066-复核钉钉创建失败并接入实例查重.md)             | [PLAN](../plans/v2.2/FM-066-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋64                                     | [实测](../verification/issue-FM-066/oa/windows-20261227/results.md) | e00af96 | [#193](https://github.com/ChaoDiDiaoAA/Flowmate/pull/193) / 远程未执行 | [#101](https://github.com/ChaoDiDiaoAA/Flowmate/issues/101) · Closed |
| 2.2.8 / W8 | FM-067  | [FM-067 原单对账](../issue/FM-067-按原平台核实未决申请与离线审批.md)             | [PLAN](../plans/v2.2/FM-067-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋65、66                                 | [实测](../verification/issue-FM-067/oa/windows-20261227/results.md) | 461cef4 | [#194](https://github.com/ChaoDiDiaoAA/Flowmate/pull/194) / 远程未执行 | [#102](https://github.com/ChaoDiDiaoAA/Flowmate/issues/102) · Closed |
| 2.2.8 / W8 | FM-068  | [FM-068 申请确认](../issue/FM-068-按费用占用规则创建草稿并确认唯一发送意图.md)   | [PLAN](../plans/v2.2/FM-068-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋62、67、29                             | [实测](../verification/issue-FM-068/oa/windows-20261227/results.md) | a150e1c | [#195](https://github.com/ChaoDiDiaoAA/Flowmate/pull/195) / 远程未执行 | [#103](https://github.com/ChaoDiDiaoAA/Flowmate/issues/103) · Closed |
| 2.2.8 / W8 | FM-069  | [FM-069 单次发送](../issue/FM-069-按当次许可发送并隔离结果未知的外部请求.md)     | [PLAN](../plans/v2.2/FM-069-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋68、65、66                             | [实测](../verification/issue-FM-069/oa/windows-20261227/results.md) | 9d18876 | [#196](https://github.com/ChaoDiDiaoAA/Flowmate/pull/196) / 远程未执行 | [#104](https://github.com/ChaoDiDiaoAA/Flowmate/issues/104) · Closed |
| 2.2.8 / W8 | FM-070  | [FM-070 事件核验](../issue/FM-070-持久化平台事件并按实例详情确认状态.md)         | [PLAN](../plans/v2.2/FM-070-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋67、69                                 | [实测](../verification/issue-FM-070/oa/windows-20261227/results.md) | 60de25b | [#197](https://github.com/ChaoDiDiaoAA/Flowmate/pull/197) / 远程未执行 | [#105](https://github.com/ChaoDiDiaoAA/Flowmate/issues/105) · Closed |
| 2.2.8 / W8 | FM-071  | [FM-071 结果回写](../issue/FM-071-将原生审批决定写回原票事项与同一会话.md)       | [PLAN](../plans/v2.2/FM-071-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋70、30、26、18                         | [实测](../verification/issue-FM-071/oa/windows-20261227/results.md) | 08e8eec | [#198](https://github.com/ChaoDiDiaoAA/Flowmate/pull/198) / 远程未执行 | [#106](https://github.com/ChaoDiDiaoAA/Flowmate/issues/106) · Closed |
| 2.2.8 / W8 | FM-072  | [FM-072 财务审批台](../issue/FM-072-在桌面与 B 端核对审批来源和异常队列.md)     | [PLAN](../plans/v2.2/FM-072-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋71、06、07、43                         | [实测](../verification/issue-FM-072/oa/windows-20261227/results.md) | cea8bbc | [#199](https://github.com/ChaoDiDiaoAA/Flowmate/pull/199) / 远程未执行 | [#107](https://github.com/ChaoDiDiaoAA/Flowmate/issues/107) · Closed |
| 2.2.8 / W8 | FM-073  | [FM-073 个人申请](../issue/FM-073-让 C 端和手机从原待办补件并查看回执.md)       | [PLAN](../plans/v2.2/FM-073-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋71、21、22、30                         | [实测](../verification/issue-FM-073/oa/windows-20261227/results.md) | 20edd3c | [#200](https://github.com/ChaoDiDiaoAA/Flowmate/pull/200) / 远程未执行 | [#108](https://github.com/ChaoDiDiaoAA/Flowmate/issues/108) · Closed |
| 2.2.8 / W8 | FM-074  | [FM-074 双平台故障](../issue/FM-074-分别验证双平台故障矩阵和会话回归.md)         | [PLAN](../plans/v2.2/FM-074-PLAN.md) · Done / 已合并 · 2/38/40 | M2＋72、73、60、48                         | [实测](../verification/issue-FM-074/oa/windows-20261227/results.md) | 8224b61 | [#209](https://github.com/ChaoDiDiaoAA/Flowmate/pull/209) / 远程未执行 | [#109](https://github.com/ChaoDiDiaoAA/Flowmate/issues/109) · Closed |
| 2.2.8 / W8 | FM-075  | [FM-075 授权试点](../issue/FM-075-按平台核实低额试点许可与原生办理证据.md)       | [PLAN](../plans/v2.2/FM-075-PLAN.md) · 已交付 / 主线通过 · 2/3/5   | M2＋74、64                                 | [实测](../verification/issue-FM-075/oa/windows-20261227/results.md) | 6fbebf2 | [#217](https://github.com/ChaoDiDiaoAA/Flowmate/pull/217) / 远程未执行 | [#110](https://github.com/ChaoDiDiaoAA/Flowmate/issues/110) · Closed |
| 2.2.8 / W8 | FM-076  | [FM-076 停写恢复](../issue/FM-076-核对在途申请并演练停写撤权与恢复.md)           | [PLAN](../plans/v2.2/FM-076-PLAN.md) · Done / 已合并 · 2/3/5   | M2＋75、59                                 | [实测](../verification/issue-FM-076/oa/windows-20261227/results.md) | b7b2922 | [#207](https://github.com/ChaoDiDiaoAA/Flowmate/pull/207) / 远程未执行 | [#111](https://github.com/ChaoDiDiaoAA/Flowmate/issues/111) · Closed |
| 2.2.8 / W9 | FM-049  | [FM-049 全量验收](../issue/FM-049-按四端实机证据复核全量场景和外环缺口.md)       | [PLAN](../plans/v2.2/FM-049-PLAN.md) · 已交付 / 主线通过 · 3/9/13  | M2＋27、34、37、39、42、46、47、48、60、76 | [实测](../verification/issue-FM-049/regression/windows-20261227/results.md) | 6fbebf2 | [#217](https://github.com/ChaoDiDiaoAA/Flowmate/pull/217) / 远程未执行 | [#84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84) · Closed   |

当前已确认 v2.2.8 文档。取得实施授权、核实前置和基线后再认领。外发和企业试点许可单独核实。
