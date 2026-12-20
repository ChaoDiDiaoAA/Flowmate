# Flowmate 开发总控与完整功能任务图

**开发范式：Issue-Driven（任务图驱动）+ `pstack` 双环自进化验证（Inner Loop 实机举证 + Outer Loop 验证地图自演化）。**

参考：[AiNativeDianping DEVELOP.md](https://github.com/helsome/AiNativeDianping/blob/main/DEVELOP.md)。本文负责当前版本的完整任务图、执行顺序与事实状态，具体范围和验收以关联 Issue 正文为准。

## 一、已确认的产品目标

用户已明确，B 端和 C 端 & Mobile 都服务企业财务人员。工程组织按 AiNativeDianping 的方式落地：**独立 Electron 桌面端 + 一个统一 Web 应用。Web 在同一 `apps/web` 工程中提供 B/C & Mobile 业务入口，统一构建、统一部署。**

| 入口 | 使用者与设备 | 本轮职责 |
|---|---|---|
| B Web · `/b` | 使用电脑浏览器的企业财务人员 | 资料、会话、研究、发票复核、持续事项，以及获准的资源、配置与评测管理 |
| C Web · `/c` | 使用电脑浏览器的企业财务人员 | 待办、证据阅读、补料、获准人工复核、明确继续与结果获取 |
| Mobile · `/mobile` | 使用手机浏览器的企业财务人员 | C 业务的移动体验，分别设计触控、软键盘、窄屏与弱网交互 |
| Electron 桌面客户端 | 使用本机桌面工作流的企业财务人员 | 同一客户端提供 B/C 两入口，保留受控本机能力和既有本地模式 |

B/C 业务页面从各自用户流程重新设计，不由 Electron 页面移植、套壳或缩放得到。B/C 共用必要的 Web 登录、主题、应用框架、基础交互和 API 客户端。C 与 Mobile 可复用同一业务组件，并分别验收设备体验。这里的“分端设计”不等于拆成两个前端应用。

各入口按权限访问同一业务空间和已提交结果，入口或设备不授予额外权限。Web 标准业务经可独立运行的服务提供，不要求安装或启动 Electron；依赖本机桥的特殊能力明确节点和授权条件。“C 端电脑浏览器”不等于 Electron 客户端。

### 统一 Web 工程的规划职责

```text
apps/
  desktop/                    Electron 桌面客户端
  web/                        单一 Web 前端工程
    src/
      routes/b/               B 业务路由
      routes/c/               C 电脑浏览器路由
      routes/mobile/          C 移动路由
      components/b/           B 业务组件
      components/c/           C/Mobile 业务组件
      components/shell/       公共应用框架
      components/ui/          通用交互组件
      layouts/                公共布局
      providers/              公共状态提供入口
      lib/                    认证与 API 客户端等公共能力
      styles/                 主题和共用样式
  web-api/                    后端接入层，不是第二个 Web 前端
```

这些 Web 路径是规划落点，尚未创建。路由目录表达业务归属，注册方式由基础任务依据现有工程确认。采用点评的单工程与目录隔离方法，不因此自动引入其框架依赖。共享前端能力先放在 `apps/web` 内，实际出现跨应用消费者时再评估是否提取。

### 必须完成的跨端业务结果

1. B 端登记测试材料并创建事项，C 端桌面和 Mobile 均能处理同一获准事项；跨设备补料、复核或继续后，B 端回看同一已提交结果。
2. B/C 可以查询并继续获准的同一会话和研究任务。刷新、重连或看历史不会重新执行旧模型调用或工具。
3. 原件、解析材料、候选、人工保存、接受回执与导出文件分别可追溯。手机上传原图不等于发票已解析。
4. 同一个 Electron 客户端的 B/C 两个入口符合桌面工作流；同一 Web 应用中的 B/C 业务区域分别符合自身设计。跨端操作同一获准业务对象时，已提交结果一致，不要求页面、导航或布局相同。涉及远程内容时不能授予通用原生权限。
5. B/C Web 经认证接口访问可独立运行的共享服务，标准业务不依赖 Electron；不会直接读取某台电脑的 SQLite，也不把模型密钥或 SSH 私钥交给浏览器。

保留已有本地模式，未经明确操作不迁移或上传其数据。本轮不默认增加原生手机 App、消费业务、收费体系、SaaS 多租户管理、多级审批、自动 OCR 或外部财务系统记账提交。

## 二、学习目标与当前状态

通过 Flowmate 的完整开发周期，学会规划任务图、按依赖领取 Issue、与 AI 实现、取得内环证据、执行外环维护并迁移到其他项目。先示范，再由用户主导任务拆分、方案取舍和验收。以实际参与成果判断学习进度，不以配置数量或 AI 独自完成的工作代替。

当前已发布 **33 张 GitHub Issue（#1–#33）**，覆盖 **Wave 0–8**。用户已审查 Wave 0 并明确授权执行。GitHub Open/Closed 与本地验收、提交、CI 分开记录。

### 本轮执行位置

**Wave 0 已完成本地执行、必要修复、定向复验及交付审查。用户已授权提交、推送和创建草稿 PR。尚未放行 Wave 1。#1、#2 不从头重做。**

以下记录本次发布前的本地验证基线。最新 PR 与远端 CI 状态见 [Issue #5](https://github.com/ChaoDiDiaoAA/Flowmate/issues/5)。

| Issue | 当前实际状态 | 依据与剩余事项 |
|---|---|---|
| #1 | 需求与任务范围验收通过 | 用户已审查 Wave 0；后续 #24 的设计产出不属于 #1 的前置条件 |
| #2 | 本地验收通过，尚未提交 | 629 个原版文件一致、60 个技能齐全、36 处本地引用有效；用户提供的新会话截图证明项目技能已被发现，未冒充已经执行 |
| #3 | 分阶段执行与必要修复完成，待完整 CI | Node.js 24.23.0、独立 Bun 1.4.4；最终类型检查、构建与受影响回归通过；首轮失败仍保留 |
| #4 | 三份地图实跑通过，本地外环修订完成 | 聊天、研究、发票均有源码与实机证据；已明确受控模型、原生对话框替身和证据保留边界 |
| #5 | 工作流在本地，远端未运行 | 复用完整工程入口并上传失败证据；等待提交、推送、草稿 PR 和实际 CI 作业 |

本轮证据目录为 `test-results/wave0-9f1ob84s/`，由 Git 忽略。以下是 2026-12-15 的实际结果，不能相加冒充一次全绿运行。

| 检查 | 实际结果 | 证据文件 |
|---|---|---|
| Bun 1.4.4 锁定安装 | 通过，清单与锁文件未改 | `install.log`、`environment.txt` |
| 首次完整 `bun --no-env-file run test` | 单元 1700 通过、3 跳过；集成 3036 通过、60 跳过、5 失败；在集成阶段退出 1 | `engineering.log`、`engineering-exit.txt` |
| 集成失败修复后的相关回归 | 两批共 109 项通过 | `repaired-integration.log`、`provider-regression.log` |
| 单独补跑完整桌面构建与 E2E | 构建通过；E2E 125 通过、37 失败、5 跳过 | `e2e.log`、`e2e-exit.txt` |
| 导航、上下文与退出修复 | 23 项通过 | `e2e-repaired-navigation.log` |
| 历史、发票、主题与开发流程复验 | 31 通过、1 失败；剩余失败为 Fill 模型隔离 | `e2e-repaired-workflows.log` |
| 导出回执未知的复现 | 控件仍可用，原禁用断言失败；修复后在后续两批发票检查中通过 | `invoice-export-before-fix.log` |
| 评测导出与各尺寸布局 | 2 项通过；评测导出的首轮部分完成问题未再现，未修改导出业务实现 | `evaluation-and-layout.log` |
| Fill 模型隔离修复后的完整发票文件与聊天模型偏好 | 18 项通过 | `invoice-model-regression.log` |
| 最终类型检查、桌面构建 | 均退出 0 | `final-typecheck.log`、`final-build.log` |

修复了 Provider 绕过 fetch 代理的传输选择、主题样式挂点、导出待确认保护和 Fill 模型隔离。旧测试入口、文案及夹具与当前契约同步；没有删断言或新增跳过项。模型隔离是恢复 Fill 的已保存模型选择，不是新增“绑定候选来源模型”的规则。

聊天截图、研究截图与 PDF 保存在 `proof/`。首轮全部 E2E 产物位于 `%TEMP%/flowmate-e2e-eZHqeq/`；修复后的产物在本轮证据目录下。发票导出文件由测试核对字节后随临时数据清理，该配方没有持久截图。最初的清理失败仍在日志中，修复后对应文件的关闭与清理通过。

跳过项包括缺失的历史评测材料、Windows 不适用的 Unix 场景及可选外部环境。5 项 E2E 跳过分别需要真实 WebBridge、KimiCU 或专用安装账户/VM。本轮没有验证真实模型质量、真手机、正式安装和恢复。

尚未取得修复后一次性全绿的完整工程入口结果，也没有远端 CI 结果。评测导出首次失败保留为稳定性关注项。Windows CI 时限设为 90 分钟；首轮集成与 E2E 的分段耗时合计已超过原来的 60 分钟。时限调整不减少测试覆盖。

2026-12-15，用户已确认发布授权，基础提交已推送并创建草稿 PR #34。初次 PR 事件没有生成 Actions 运行；手动触发返回默认分支不存在该工作流。后续核对发现 `runner.temp` 不能用于作业级 `env`，已将 TEMP/TMP 移到测试步骤；actionlint 能复现旧错误，修正后的配置通过检查。

当日 22:09，临时最小触发探针推送后，GitHub 首次同时登记探针与工程工作流。探针通过，工程 CI 已进入依赖安装与工程检查。这个观测定位了启动前的登记问题，但不证明 GitHub 内部未登记的具体原因。探针随后移除，并撤去任务分支的重复 push 入口，保留 PR、`main` 推送和手动入口。最新提交对应的运行和验收见 Issue #5；尚未合并 PR，也未放行 Wave 1。

后续 CI 排障已取得 Unit 与 Integration 的完整通过记录，E2E 的逐轮失败和定向复验见 Issue #5。分轮结果不合并为一次完整通过。为缩短反馈周期，CI 现将 `test:unit`、`test:integration`、`test:e2e` 分配到三个隔离的 Windows runner 并行执行；每个作业先做类型检查，E2E 入口继续完成桌面构建。三个作业全部通过才满足工程出口门禁，产物按测试层和运行次数区分。本地 `bun --no-env-file run test` 保持原串行顺序。最新提交的实际结果仍以 Issue #5 为准。

本轮正式审查使用 OpenCodeReview 1.14.13 委托模式。初次工作区共 656 项变更，工具选中的 3 个源码文件及 1 个 CI 文件均已审，未发现新的阻断问题。`total_files=656`、`reviewed_files=4`、`skipped_files=652`，按全部条目计算覆盖率为 0.61%，选中项覆盖率为 100%。过滤项包括直接比较一致的 629 个原版文件，以及工具默认排除的 13 个测试和 10 个 Markdown 文件。后 23 份文件已作为相关上下文另外核对，不计入工具选中项的覆盖率。首轮失败、评测稳定性关注项及未运行的 CI 不因审查结束而消失。

发布时发现 Git 自动转换原版 pstack 的换行格式。根 `.gitattributes` 已增加 `.agents/** -text -eol`，保留导入内容的原始字节；暂存内容与来源再次直接比较。该项属于发布时的必要增量配置，不改写原版技能或本机全局 Git 配置。

现有产品基线为 `main` 的 `393c31c`。本地工作分支为 `codex/flowmate-wave-foundation`。上述本地验收完成时，协作文件、原版 pstack、验证技能、CI 草稿及本轮修复尚未提交或推送；本次获准将它们一起交付至草稿 PR。现有产品能力是复用基线，新增 Web 接入、统一 Web 应用的 B/C & Mobile 业务区域与桌面双入口均为规划内容。

## 三、Wave、Serial-Gate 与 Parallel Lanes

**执行编排：Wave 分波编排 + 串行门禁（Serial-Gate）+ 多泳道无冲突并行（Parallel Lanes）。**

Wave 是一个有明确交付目标的阶段，不要求一个 Wave 只能放一个功能。Serial-Gate 负责共同前置条件或阶段汇合。Parallel Lane 是该阶段内可以独立推进的任务链。入口门禁通过后才分流；泳道交接后先停止并行写入，再由出口门禁集成。

参考项目明确区分串行门禁和并行泳道，但其中的 worktree 做法不适用于当前本机规则。Flowmate 在原仓库任务分支按独占文件协作。目录不重叠只是准入条件之一，不保证运行期无冲突，也不是技术性写入拦截。

原有功能任务 #1–#30 保留。Wave 按执行阶段重新编排，新增 #31、#32、#33 承担共享文件准备与汇合。Issue 编号是身份，不是执行顺序。以下并行度是上限，执行前还需核对实际文件、接口和资源。

| Wave | 目标 | 编排 | 最大并行度 | 入口与出口 |
|---|---|---|---:|---|
| 0 | 产品定义与工程基础 | #1 → #2 → #3 → #4 → #5 | 1 | 范围、原版 pstack、工程、验证与 CI 基线 |
| 1 | 共享平台与并行前置 | #6 → #7 → #8 → #9 → #10 → #31 | 1 | #5 后开始；#31 准备接口与文件归属 |
| 2 | 业务模块与设计规范 | W2-A 至 W2-E → #32 | 5，汇合时 1 | #31 放行；#32 串行接线与验收 |
| 3 | 本地持续事项与下一波准入 | #17 | 1 | #32 后开始；#17 准备 W4 接口与资源 |
| 4 | 云端、外部操作与 B/C Web | W4-A 至 W4-E → #23 | 5，汇合时 1 | #17 放行；#23 完成组合路径及桌面双入口 |
| 5 | UI/UX 与评测设施 | W5-A 至 W5-C → #33 | 3，汇合时 1 | #23 放行；#33 联调并维护地图 |
| 6 | 全场景与真实模型质量 | #28 | 1 | #33 后执行，工程结果与模型质量分开 |
| 7 | 打包、部署与恢复 | #29 | 1 | #28 后验证实际产物和目标环境 |
| 8 | CI 与 pstack 外环收口 | #30 | 1 | #5、#29 及全量证据就绪 |

### 并行泳道速查

| 泳道 | 任务链 | 入口门禁 | 出口门禁 | 独立交付 |
|---|---|---|---|---|
| W2-A | [#11](https://github.com/ChaoDiDiaoAA/Flowmate/issues/11) → [#12](https://github.com/ChaoDiDiaoAA/Flowmate/issues/12) | [#31](https://github.com/ChaoDiDiaoAA/Flowmate/issues/31) | [#32](https://github.com/ChaoDiDiaoAA/Flowmate/issues/32) | 资源与子代理 |
| W2-B | [#13](https://github.com/ChaoDiDiaoAA/Flowmate/issues/13) | [#31](https://github.com/ChaoDiDiaoAA/Flowmate/issues/31) | [#32](https://github.com/ChaoDiDiaoAA/Flowmate/issues/32) | Context 与 Memory |
| W2-C | [#14](https://github.com/ChaoDiDiaoAA/Flowmate/issues/14) → [#15](https://github.com/ChaoDiDiaoAA/Flowmate/issues/15) | [#31](https://github.com/ChaoDiDiaoAA/Flowmate/issues/31) | [#32](https://github.com/ChaoDiDiaoAA/Flowmate/issues/32) | 研究执行与报告 |
| W2-D | [#16](https://github.com/ChaoDiDiaoAA/Flowmate/issues/16) | [#31](https://github.com/ChaoDiDiaoAA/Flowmate/issues/31) | [#32](https://github.com/ChaoDiDiaoAA/Flowmate/issues/32) | 单票复核 |
| W2-E | [#24](https://github.com/ChaoDiDiaoAA/Flowmate/issues/24) | [#31](https://github.com/ChaoDiDiaoAA/Flowmate/issues/31) | [#32](https://github.com/ChaoDiDiaoAA/Flowmate/issues/32) | 分端 UI/UX 规范 |
| W4-A | [#18](https://github.com/ChaoDiDiaoAA/Flowmate/issues/18) | [#17](https://github.com/ChaoDiDiaoAA/Flowmate/issues/17) | [#23](https://github.com/ChaoDiDiaoAA/Flowmate/issues/23) | 云端 Work |
| W4-B | [#19](https://github.com/ChaoDiDiaoAA/Flowmate/issues/19) | [#17](https://github.com/ChaoDiDiaoAA/Flowmate/issues/17) | [#23](https://github.com/ChaoDiDiaoAA/Flowmate/issues/23) | Browser/WebBridge |
| W4-C | [#20](https://github.com/ChaoDiDiaoAA/Flowmate/issues/20) | [#17](https://github.com/ChaoDiDiaoAA/Flowmate/issues/17) | [#23](https://github.com/ChaoDiDiaoAA/Flowmate/issues/23) | 外部桌面操作 |
| W4-D | [#21](https://github.com/ChaoDiDiaoAA/Flowmate/issues/21) | [#17](https://github.com/ChaoDiDiaoAA/Flowmate/issues/17) | [#23](https://github.com/ChaoDiDiaoAA/Flowmate/issues/23) | B Web 工作台 |
| W4-E | [#22](https://github.com/ChaoDiDiaoAA/Flowmate/issues/22) | [#17](https://github.com/ChaoDiDiaoAA/Flowmate/issues/17) | [#23](https://github.com/ChaoDiDiaoAA/Flowmate/issues/23) | C 端 & Mobile |
| W5-A | [#25](https://github.com/ChaoDiDiaoAA/Flowmate/issues/25) | [#23](https://github.com/ChaoDiDiaoAA/Flowmate/issues/23) | [#33](https://github.com/ChaoDiDiaoAA/Flowmate/issues/33) | B 端 UI/UX |
| W5-B | [#26](https://github.com/ChaoDiDiaoAA/Flowmate/issues/26) | [#23](https://github.com/ChaoDiDiaoAA/Flowmate/issues/23) | [#33](https://github.com/ChaoDiDiaoAA/Flowmate/issues/33) | C 端 & Mobile UI/UX |
| W5-C | [#27](https://github.com/ChaoDiDiaoAA/Flowmate/issues/27) | [#23](https://github.com/ChaoDiDiaoAA/Flowmate/issues/23) | [#33](https://github.com/ChaoDiDiaoAA/Flowmate/issues/33) | 观察与评测设施 |

## 四、Issue 依赖图

下图描述阶段交付依赖。父任务交接的适用模块和证据必须通过。Issue 的 Open/Closed 状态不能替代证据；完整跨端验收尚未具备时，保留未勾选项并明确承接门禁。

```mermaid
flowchart TD
    subgraph W0["Wave 0"]
        I1["#1 Serial-Gate · 确定企业财务桌面端、B Web 与 C 端 & Mobile Web 的完整版本目标"]
        I2["#2 Serial-Gate · 引入原版 pstack，建立任务图、Issue 与 PR 协作入口"]
        I3["#3 Serial-Gate · 核实 Windows 环境、锁定依赖与完整工程验证基线"]
        I4["#4 Serial-Gate · 建立 verify-flowmate 实机验收基线与功能地图"]
        I5["#5 Serial-Gate · 接入现有 Windows 工程检查并保留 CI 证据"]
    end
    subgraph W1["Wave 1"]
        I6["#6 Serial-Gate · 建立 B/C 共享 Web 接入、身份与业务数据边界"]
        I7["#7 Serial-Gate · 接入统一模型配置、凭据管理与连接诊断"]
        I8["#8 Serial-Gate · 贯通两套 Runtime 的工具、预算、停止与跨端状态"]
        I9["#9 Serial-Gate · 实现财务会话、工作区上下文与跨端历史恢复"]
        I10["#10 Serial-Gate · 实现桌面与手机的资料上传、来源登记和访问控制"]
        I31["#31 Serial-Gate · 准备共享文件与稳定接口，开放业务并行泳道"]
    end
    subgraph W2["Wave 2"]
        I11["#11 W2-A · 接入统一 Tools、Skills、Prompts 与 Extensions 资源中心"]
        I12["#12 W2-A · 贯通受控子代理委派与两端执行证据"]
        I13["#13 W2-B · 统一跨端 Context、偏好、检查点与长期记忆边界"]
        I14["#14 W2-C · 贯通财务研究的计划、材料采集与跨端继续"]
        I15["#15 W2-C · 实现两端研究报告、证据审核与一致导出"]
        I16["#16 W2-D · 实现财务单票候选、跨端人工复核与接受导出"]
        I24["#24 W2-E · 制定桌面端、B Web 与 C 端 & Mobile Web 的分端 UI/UX 规范"]
        I32["#32 Serial-Gate · 串行集成业务泳道并准备 Personal Agent 与统一 Web 工程"]
    end
    subgraph W3["Wave 3"]
        I17["#17 Serial-Gate · 贯通 Personal Agent 本地持续事项、逐票 Todo 与移动补料"]
    end
    subgraph W4["Wave 4"]
        I18["#18 W4-A · 接入云端财务 Work、Authority/Runtime 与跨设备恢复"]
        I19["#19 W4-B · 接入受控 Browser/WebBridge 并明确手机能力交接"]
        I20["#20 W4-C · 保留受控外部桌面操作与跨端审批证据"]
        I21["#21 W4-D · 在统一 Web 工程中建设企业财务 B 端工作台"]
        I22["#22 W4-E · 在统一 Web 工程中建设企业财务 C 端 & Mobile 工作台"]
        I23["#23 Serial-Gate · 完成 Electron 桌面双入口及桌面与 Web 的业务联调"]
    end
    subgraph W5["Wave 5"]
        I25["#25 W5-A · 完成 B 端财务工作台 UI/UX 与全业务联调"]
        I26["#26 W5-B · 完成 C 端 & Mobile UI/UX、弱网恢复与实机验收"]
        I27["#27 W5-C · 贯通两端执行观察、数据集、评分、实验与回归管理"]
        I33["#33 Serial-Gate · 串行集成 B/C UI 与评测泳道，开放全量质量验收"]
    end
    subgraph W6["Wave 6"]
        I28["#28 Serial-Gate · 建立 B/C 财务场景评测、跨端回归与真实模型质量门禁"]
    end
    subgraph W7["Wave 7"]
        I29["#29 Serial-Gate · 完成桌面客户端与统一 Web 应用的打包、部署和恢复验收"]
    end
    subgraph W8["Wave 8"]
        I30["#30 Serial-Gate · 完成全功能实机验收、CI 收口与 pstack 外环验证地图自演化"]
    end
    I1 --> I2
    I2 --> I3
    I3 --> I4
    I4 --> I5
    I5 --> I6
    I6 --> I7
    I6 --> I8
    I7 --> I8
    I8 --> I9
    I6 --> I10
    I9 --> I10
    I5 --> I31
    I10 --> I31
    I31 --> I11
    I11 --> I12
    I31 --> I13
    I31 --> I14
    I14 --> I15
    I31 --> I16
    I31 --> I24
    I12 --> I32
    I13 --> I32
    I15 --> I32
    I16 --> I32
    I24 --> I32
    I32 --> I17
    I17 --> I18
    I17 --> I19
    I17 --> I20
    I17 --> I21
    I17 --> I22
    I18 --> I23
    I19 --> I23
    I20 --> I23
    I21 --> I23
    I22 --> I23
    I23 --> I25
    I23 --> I26
    I23 --> I27
    I25 --> I33
    I26 --> I33
    I27 --> I33
    I33 --> I28
    I28 --> I29
    I5 --> I30
    I29 --> I30
    classDef serial fill:#fee2e2,stroke:#b91c1c,color:#7f1d1d;
    classDef parallel fill:#dcfce7,stroke:#15803d,color:#14532d;
    class I1,I2,I3,I4,I5,I6,I7,I8,I9,I10,I17,I23,I28,I29,I30,I31,I32,I33 serial;
    class I11,I12,I13,I14,I15,I16,I18,I19,I20,I21,I22,I24,I25,I26,I27 parallel;
```

当前图包含 33 项任务、46 条直接调度依赖。条件组合验证在汇合门禁执行，不增加兄弟泳道之间的等待环。

### 阶段证据与条件依赖

- Wave 0 完成后再开始共享平台。不能把 CI 草稿已生成写成远端作业已通过。
- #31 先建立公共契约、仓储与配置接口，再开放业务泳道。研究、记忆和子代理的组合由 #32 验证；同一泳道 #11 → #12、#14 → #15 仍然串行。
- #6–#17 的早期验收先检查真实接口、服务、存储和已有可用界面。依赖尚未实现 Web 的验收保留，交 #23 补齐；不以此反向阻塞 Web 的实现。
- #24 在 Wave 2 先形成桌面入口及 B/C Web 的分端设计。#32 准备单一 Web 工程、共同登录/主题/布局、API 客户端、路由注册和统一构建入口；#21、#22 按设计实现，#25、#26 再打磨体验，不能把 Web 首次设计拖到 Wave 5。
- #17 完成持续事项及共同接口后，#18–#22 并行。#19/#20 的本地路径独立验证，依赖 #18 的云端组合在 #23 汇合。
- #23 完成 B/C Web、云端与桥的组合及 Electron 双入口，补齐早期完整跨端验收。同时明确 UI/评测公开接口，才开放 #25–#27。
- #25/#26 负责各自端的 UI，包括既定评测投影的呈现；#27 负责评测业务及投影模块。共享接线和整体验证由 #33 完成。
- “泳道交付就绪”不等于“端到端完成”。未完成的原验收项保留未勾选状态，并链接承接门禁。门禁失败时返回对应任务修复，不跳过。

## 五、GitHub Issue 追踪总表

当前 GitHub Issue 均保持 Open。本地验收与当前执行位置以第二节为准。后续任务仍为规划；下表表示调度关系，不以 Open 状态否定已取得的本地证据。

| Wave | Issue | 执行属性 | 前置依赖 | 汇合或解锁 |
|---|---|---|---|---|
| 0 | [#1 确定企业财务桌面端、B Web 与 C 端 & Mobile Web 的完整版本目标](https://github.com/ChaoDiDiaoAA/Flowmate/issues/1) | Serial-Gate | 无 | 解锁 #2 |
| 0 | [#2 引入原版 pstack，建立任务图、Issue 与 PR 协作入口](https://github.com/ChaoDiDiaoAA/Flowmate/issues/2) | Serial-Gate | #1 | 解锁 #3 |
| 0 | [#3 核实 Windows 环境、锁定依赖与完整工程验证基线](https://github.com/ChaoDiDiaoAA/Flowmate/issues/3) | Serial-Gate | #2 | 解锁 #4 |
| 0 | [#4 建立 verify-flowmate 实机验收基线与功能地图](https://github.com/ChaoDiDiaoAA/Flowmate/issues/4) | Serial-Gate | #3 | 解锁 #5 |
| 0 | [#5 接入现有 Windows 工程检查并保留 CI 证据](https://github.com/ChaoDiDiaoAA/Flowmate/issues/5) | Serial-Gate | #4 | 解锁 #6、#31、#30 |
| 1 | [#6 建立 B/C 共享 Web 接入、身份与业务数据边界](https://github.com/ChaoDiDiaoAA/Flowmate/issues/6) | Serial-Gate | #5 | 解锁 #7、#8、#10 |
| 1 | [#7 接入统一模型配置、凭据管理与连接诊断](https://github.com/ChaoDiDiaoAA/Flowmate/issues/7) | Serial-Gate | #6 | 解锁 #8 |
| 1 | [#8 贯通两套 Runtime 的工具、预算、停止与跨端状态](https://github.com/ChaoDiDiaoAA/Flowmate/issues/8) | Serial-Gate | #6、#7 | 解锁 #9 |
| 1 | [#9 实现财务会话、工作区上下文与跨端历史恢复](https://github.com/ChaoDiDiaoAA/Flowmate/issues/9) | Serial-Gate | #8 | 解锁 #10 |
| 1 | [#10 实现桌面与手机的资料上传、来源登记和访问控制](https://github.com/ChaoDiDiaoAA/Flowmate/issues/10) | Serial-Gate | #6、#9 | 解锁 #31 |
| 1 | [#31 准备共享文件与稳定接口，开放业务并行泳道](https://github.com/ChaoDiDiaoAA/Flowmate/issues/31) | Serial-Gate | #5、#10 | 解锁 #11、#13、#14、#16、#24 |
| 2 | [#11 接入统一 Tools、Skills、Prompts 与 Extensions 资源中心](https://github.com/ChaoDiDiaoAA/Flowmate/issues/11) | W2-A | #31 | 汇合 #32 |
| 2 | [#12 贯通受控子代理委派与两端执行证据](https://github.com/ChaoDiDiaoAA/Flowmate/issues/12) | W2-A | #11 | 汇合 #32 |
| 2 | [#13 统一跨端 Context、偏好、检查点与长期记忆边界](https://github.com/ChaoDiDiaoAA/Flowmate/issues/13) | W2-B | #31 | 汇合 #32 |
| 2 | [#14 贯通财务研究的计划、材料采集与跨端继续](https://github.com/ChaoDiDiaoAA/Flowmate/issues/14) | W2-C | #31 | 汇合 #32 |
| 2 | [#15 实现两端研究报告、证据审核与一致导出](https://github.com/ChaoDiDiaoAA/Flowmate/issues/15) | W2-C | #14 | 汇合 #32 |
| 2 | [#16 实现财务单票候选、跨端人工复核与接受导出](https://github.com/ChaoDiDiaoAA/Flowmate/issues/16) | W2-D | #31 | 汇合 #32 |
| 2 | [#24 制定桌面端、B Web 与 C 端 & Mobile Web 的分端 UI/UX 规范](https://github.com/ChaoDiDiaoAA/Flowmate/issues/24) | W2-E | #31 | 汇合 #32 |
| 2 | [#32 串行集成业务泳道并准备 Personal Agent 与统一 Web 工程](https://github.com/ChaoDiDiaoAA/Flowmate/issues/32) | Serial-Gate | #12、#13、#15、#16、#24 | 解锁 #17 |
| 3 | [#17 贯通 Personal Agent 本地持续事项、逐票 Todo 与移动补料](https://github.com/ChaoDiDiaoAA/Flowmate/issues/17) | Serial-Gate | #32 | 解锁 #18、#19、#20、#21、#22 |
| 4 | [#18 接入云端财务 Work、Authority/Runtime 与跨设备恢复](https://github.com/ChaoDiDiaoAA/Flowmate/issues/18) | W4-A | #17 | 汇合 #23 |
| 4 | [#19 接入受控 Browser/WebBridge 并明确手机能力交接](https://github.com/ChaoDiDiaoAA/Flowmate/issues/19) | W4-B | #17 | 汇合 #23 |
| 4 | [#20 保留受控外部桌面操作与跨端审批证据](https://github.com/ChaoDiDiaoAA/Flowmate/issues/20) | W4-C | #17 | 汇合 #23 |
| 4 | [#21 在统一 Web 工程中建设企业财务 B 端工作台](https://github.com/ChaoDiDiaoAA/Flowmate/issues/21) | W4-D | #17 | 汇合 #23 |
| 4 | [#22 在统一 Web 工程中建设企业财务 C 端 & Mobile 工作台](https://github.com/ChaoDiDiaoAA/Flowmate/issues/22) | W4-E | #17 | 汇合 #23 |
| 4 | [#23 完成 Electron 桌面双入口及桌面与 Web 的业务联调](https://github.com/ChaoDiDiaoAA/Flowmate/issues/23) | Serial-Gate | #18、#19、#20、#21、#22 | 解锁 #25、#26、#27 |
| 5 | [#25 完成 B 端财务工作台 UI/UX 与全业务联调](https://github.com/ChaoDiDiaoAA/Flowmate/issues/25) | W5-A | #23 | 汇合 #33 |
| 5 | [#26 完成 C 端 & Mobile UI/UX、弱网恢复与实机验收](https://github.com/ChaoDiDiaoAA/Flowmate/issues/26) | W5-B | #23 | 汇合 #33 |
| 5 | [#27 贯通两端执行观察、数据集、评分、实验与回归管理](https://github.com/ChaoDiDiaoAA/Flowmate/issues/27) | W5-C | #23 | 汇合 #33 |
| 5 | [#33 串行集成 B/C UI 与评测泳道，开放全量质量验收](https://github.com/ChaoDiDiaoAA/Flowmate/issues/33) | Serial-Gate | #25、#26、#27 | 解锁 #28 |
| 6 | [#28 建立 B/C 财务场景评测、跨端回归与真实模型质量门禁](https://github.com/ChaoDiDiaoAA/Flowmate/issues/28) | Serial-Gate | #33 | 解锁 #29 |
| 7 | [#29 完成桌面客户端与统一 Web 应用的打包、部署和恢复验收](https://github.com/ChaoDiDiaoAA/Flowmate/issues/29) | Serial-Gate | #28 | 解锁 #30 |
| 8 | [#30 完成全功能实机验收、CI 收口与 pstack 外环验证地图自演化](https://github.com/ChaoDiDiaoAA/Flowmate/issues/30) | Serial-Gate | #5、#29 | 解锁 无 |

## 六、独占文件与共享集成

实际可写范围等于本泳道清单减去共享路径和额外排除项。共享排除优先于通配符。未列出的新增文件必须由协调员先确认归属，不由执行者自行扩大范围。同一波内只能有一个泳道写同一文件；不同波可以在门禁通过后交接该文件。

以下共享路径由协调员维护。单一 Web 应用的登录、主题、公共布局、路由总入口、API 客户端、构建配置及公共测试都在此范围。B/C 分别设计业务页面，共用实际适用的基础设施，不复制 Electron 页面。

### 并行期只读的共享路径

- `AGENTS.md`
- `DEVELOP.md`
- `.github/**`
- `package.json`
- `bun.lock`
- `bunfig.toml`
- `tsconfig*.json`
- `electron*.config.*`
- `packages/*/package.json`
- `packages/*/tsconfig*.json`
- `packages/*/src/index.ts`
- `packages/contracts/**`
- `packages/core/src/application.ts`
- `packages/core/src/storage/**`
- `packages/core/src/configuration/**`
- `apps/composition.ts`
- `apps/personal-agent.ts`
- `apps/host/**`
- `apps/desktop/main/index.ts`
- `apps/desktop/preload/**`
- `apps/desktop/renderer/src/app.tsx`
- `apps/cloud-authority-main.ts`
- `apps/cloud-runtime-main.ts`
- `apps/web-api/src/index.ts`
- `apps/web-api/src/main.ts`
- `apps/web-api/src/routes/index.ts`
- `apps/web/package.json`
- `apps/web-api/package.json`
- `apps/web/tsconfig*.json`
- `apps/web-api/tsconfig*.json`
- `apps/web/vite.config.*`
- `apps/web/src/lib/**`
- `apps/web/index.html`
- `apps/web/src/main.tsx`
- `apps/web/src/app.tsx`
- `apps/web/src/router.tsx`
- `apps/web/src/routes/index.tsx`
- `apps/web/src/providers/**`
- `apps/web/src/layouts/**`
- `apps/web/src/components/shell/**`
- `apps/web/src/components/ui/**`
- `apps/web/src/styles/**`
- `apps/web/src/index.css`
- `apps/web/src/env.d.ts`
- `tests/web/shared/**`
- `tests/web/support/**`
- `tests/support/**`
- `tests/fixtures/**`
- `resources/**`
- `.agents/skills/verify-flowmate/SKILL.md`
- `.agents/skills/verify-flowmate/features/README.md`
- `.agents/skills/verify-flowmate/scripts/**`

原版 `.agents` 文件全部只读。项目 `verify-flowmate` 的专题文件可按下表由各泳道维护，总入口与共用脚本由协调员维护。未落在任何泳道清单中的 Web API 接线、公共云端中继和桌面总入口也交协调员处理。

### 每条泳道的写入范围

`apps/web/` 及部分 `apps/web-api/` 路径是规划落点。路径列出不代表文件已存在。入口门禁必须按实际实现核对新增路径归属。

#### W2-A · 资源与子代理

入口 #31；出口 #32。独占范围：

- `packages/core/src/resources/**`
- `packages/core/src/skill-hub/**`
- `packages/core/src/extensions/**`
- `packages/core/src/prompt-templates.ts`
- `packages/core/src/subagents.ts`
- `packages/core/src/personal-agent/subagents.ts`
- `packages/runtime-pi/src/resources/**`
- `packages/runtime-pi/src/extensions/subagents.ts`
- `packages/runtime-durable/src/subagents.ts`
- `tests/core/resources/**`
- `tests/core/extensions/**`
- `tests/runtime-pi/resources.integration.test.ts`
- `tests/runtime-pi/resource-owner.integration.test.ts`
- `tests/runtime-pi/subagents.integration.test.ts`
- `tests/runtime-pi/extensions.integration.test.ts`
- `tests/runtime-durable/subagents.integration.test.ts`
- `.agents/skills/verify-flowmate/features/resources-and-subagents.md`

额外排除：无。

资源与委派模块、定向测试和新增资源内容建议；作者资源目录与公共注册由出口门禁写入。

#### W2-B · Context 与 Memory

入口 #31；出口 #32。独占范围：

- `packages/core/src/memory/**`
- `packages/core/src/openviking/**`
- `packages/core/src/context/**`
- `packages/runtime-pi/src/memory/**`
- `packages/runtime-pi/src/context-evidence.ts`
- `tests/core/memory/**`
- `tests/core/context/**`
- `tests/runtime-pi/memory.integration.test.ts`
- `.agents/skills/verify-flowmate/features/context-memory.md`

额外排除：无。

上下文和记忆模块、定向证据；配置保存和存储接线交出口门禁，研究检查点代码由 W2-C 独占。

#### W2-C · 研究执行与报告

入口 #31；出口 #32。独占范围：

- `packages/core/src/research/**`
- `packages/core/src/runtime/research-usage.ts`
- `tests/core/research/**`
- `tests/runtime-pi/research.unit.test.ts`
- `tests/desktop/research-host.integration.test.ts`
- `tests/desktop/research.e2e.test.ts`
- `.agents/skills/verify-flowmate/features/research.md`

额外排除：无。

研究与报告模块、接口/存储证据和研究地图；偏好设置字段、公共导出和桌面总接线交出口门禁。

#### W2-D · 单票复核

入口 #31；出口 #32。独占范围：

- `packages/employee-invoice/src/**`
- `packages/core/src/invoice-edit/**`
- `packages/core/src/jobs/**`
- `packages/core/src/tools/invoice-form.ts`
- `tests/employee-invoice/**`
- `tests/core/application/invoice.integration.test.ts`
- `tests/core/application/invoice-form.integration.test.ts`
- `tests/desktop/invoice-form*.ts`
- `tests/desktop/invoice-export.unit.test.ts`
- `.agents/skills/verify-flowmate/features/invoice-review.md`

额外排除：无。

单票领域与表单模块、接受/导出证据；数据库迁移、仓储公共文件与作者 Skill 内容交出口门禁。

#### W2-E · 分端 UI/UX 规范

入口 #31；出口 #32。独占范围：

- `docs/public/UI-SYSTEM.md`
- `docs/public/UI-SYSTEM.zh-CN.md`
- `docs/design/b-c-mobile/**`

额外排除：无。

桌面入口，以及统一 Web 内 B、C 电脑浏览器与 Mobile 的分端设计和共同业务术语；不直接写共享组件代码，实际需要的组件与前端工程底座由出口门禁准备。

#### W4-A · 云端 Work

入口 #17；出口 #23。独占范围：

- `apps/cloud-*.ts`
- `apps/desktop/main/cloud-ssh*.ts`
- `apps/desktop/main/cloud-resource-transfer.ts`
- `apps/desktop/main/cloud-material-transfer.ts`
- `tests/runtime-durable/cloud-*.test.ts`
- `tests/desktop/cloud-ssh*.test.ts`
- `.agents/skills/verify-flowmate/features/cloud-work.md`

额外排除：`apps/cloud-desktop*.ts`、`apps/cloud-native-result-receiver.ts`、`apps/cloud-delivery-authority.ts`、`apps/cloud-authority-main.ts`、`apps/cloud-runtime-main.ts`、`tests/runtime-durable/cloud-desktop*.test.ts`、`tests/runtime-durable/cloud-native*.test.ts`。

云端叶模块与连接证据；桌面中继、公共启动入口与共享事件接线交 #23。

#### W4-B · Browser/WebBridge

入口 #17；出口 #23。独占范围：

- `apps/browser-bridge.ts`
- `apps/desktop/main/kimi-webbridge.ts`
- `apps/desktop/renderer/src/personal-browser-actions.tsx`
- `packages/core/src/personal-agent/browser-reads.ts`
- `packages/core/src/personal-agent/browser-tools.ts`
- `tests/core/tools/invoice-work-browser-tools.integration.test.ts`
- `tests/desktop/kimi-webbridge.unit.test.ts`
- `tests/desktop/personal-browser-actions.unit.test.ts`
- `.agents/skills/verify-flowmate/features/browser-bridge.md`

额外排除：无。

浏览器桥、读取授权和能力反馈；宿主分发、云中继与工作台主入口交 #23。

#### W4-C · 外部桌面操作

入口 #17；出口 #23。独占范围：

- `apps/desktop/main/kimi-desktop.ts`
- `apps/desktop/main/kimi-mcp.ts`
- `apps/desktop/main/cloud-kimi-bridge.ts`
- `apps/desktop/main/cloud-desktop-controller.ts`
- `packages/core/src/personal-agent/desktop-actions.ts`
- `packages/core/src/personal-agent/desktop-tools.ts`
- `tests/desktop/kimi-desktop.unit.test.ts`
- `tests/desktop/kimi-mcp*.test.ts`
- `tests/desktop/kimi-sample.integration.test.ts`
- `tests/desktop/cloud-kimi*.test.ts`
- `tests/desktop/cloud-desktop*.test.ts`
- `tests/desktop/fixtures/kimi-sample.cjs`
- `tests/core/tools/invoice-work-desktop-tools.integration.test.ts`
- `.agents/skills/verify-flowmate/features/desktop-actions.md`

额外排除：无。

本机桌面叶模块与动作证据；云桌面公共中继、Host/Preload 和全局权限接线交 #23。

#### W4-D · B Web 工作台

入口 #17；出口 #23。独占范围：

- `apps/web/src/routes/b/**`
- `apps/web/src/components/b/**`
- `tests/web/b/**`
- `.agents/skills/verify-flowmate/features/web-b.md`

额外排除：无。

同一 apps/web 中 B 区域的实现、局部验证和接口缺口；公共布局、登录、主题、API 客户端、依赖与路由汇总交 #23。

#### W4-E · C 端 & Mobile

入口 #17；出口 #23。独占范围：

- `apps/web/src/routes/c/**`
- `apps/web/src/routes/mobile/**`
- `apps/web/src/components/c/**`
- `tests/web/c/**`
- `tests/web/mobile/**`
- `.agents/skills/verify-flowmate/features/web-c-mobile.md`

额外排除：无。

同一 apps/web 中 C/Mobile 区域的实现和证据，可复用 C 业务组件；公共布局、登录、主题、API 客户端、依赖与路由汇总交 #23。

#### W5-A · B 端 UI/UX

入口 #23；出口 #33。独占范围：

- `apps/web/src/routes/b/**`
- `apps/web/src/components/b/**`
- `tests/web/b/**`
- `.agents/skills/verify-flowmate/features/web-b.md`

额外排除：无。

B 端交互与局部证据；评测投影按既定契约接入，跨泳道联调交出口门禁。

#### W5-B · C 端 & Mobile UI/UX

入口 #23；出口 #33。独占范围：

- `apps/web/src/routes/c/**`
- `apps/web/src/routes/mobile/**`
- `apps/web/src/components/c/**`
- `tests/web/c/**`
- `tests/web/mobile/**`
- `.agents/skills/verify-flowmate/features/web-c-mobile.md`

额外排除：无。

C 端桌面与 Mobile 交互和证据；共享样式与评测投影联调交出口门禁。

#### W5-C · 观察与评测设施

入口 #23；出口 #33。独占范围：

- `agent-eval/**`
- `apps/web-api/src/evaluation/**`
- `.agents/skills/verify-flowmate/features/evaluation.md`

额外排除：`agent-eval/package.json`、`agent-eval/tsconfig*.json`。

评测业务、后端投影与定向测试；B/C 呈现由 A/B 泳道负责，共享公开接线由出口门禁负责。

### 协调员与执行者

1. 协调员在入口门禁确认实际路径、接口、负责人、测试数据、端口和证据目录。门禁未通过时不启动并行实现。
2. 执行者只改所属泳道文件。跨泳道的必要变更交接给协调员；需要调整公共前置时，先停止受影响泳道，再串行调整并重新验证。
3. 同一 Web 工程也会共享开发服务器和构建目录。泳道定向测试使用隔离数据；统一构建、公共服务器、浏览器实例及跨路由回归由协调员串行运行。
4. 当前本机使用原仓库任务分支，不创建额外 worktree。只有协调员执行 Git 操作。执行者不得切换分支、暂存、提交、stash、reset 或清理他人修改。
5. 定向检查使用隔离数据和各自 `test-results/<泳道编号>/`。共享 `out/` 构建、全套测试、Electron/浏览器驱动、依赖安装和共用环境变更由协调员串行执行。
6. 执行者交接修改文件、实际检查、证据和未完成的集成项。全部相关写入停止后，协调员才操作共享文件、执行集成验收并维护地图总入口。

文件分工依靠协作遵守，不声称 Markdown 可以技术性拦截冲突。不新增文件锁、哈希、钩子或永久状态库。入口门禁仍需检查运行期共享状态；路径无交集不能证明数据、端口和副作用互不干扰。

## 七、pstack 双环与教学执行方式

### 领取与实现

先读根 AGENTS、当前 Issue 和实际源码，再读取原版 `poteto-mode`。检查该任务的前置验收是否已经满足。Open/Closed 状态本身不能替代证据，也不能用计划中的“已经有测试”证明它通过。

每次在原仓库使用任务分支。并行任务在协调员已建立的分支中按独占文件协作，执行者不自行建分支。完成本 Issue 的独占改动，将共享连带改动交给门禁。单项任务超出原范围时，先记录明确的新需求或缺陷，不顺带重构无关模块。业务代码的实现和正式审查继续按用户级规则执行。

### Inner Loop：实机举证

复用工程测试并通过 `verify-flowmate` 操作实际入口。B/C 场景验证两端指向同一对象、同一已提交结果；桌面专属能力检查真实执行节点。保留操作、响应、存储或文件等必要证据，清理本次资源。

模拟视口不能代替真手机；受控 Provider 不能代替真实模型质量；构建成功不能代替安装与恢复；本地通过不能代替远端 CI。记录实际检查范围、失败、跳过与未运行内容。

### Outer Loop：验证地图自演化

每完成一个 Wave 或新增用户可见能力后，使用原版 `maintain-verification-skill` 核对源码与功能地图，并运行对应实机路径。文档或脚本漂移只修验证技能；产品缺陷另建修复 Issue，不改预期掩盖失败。

#30 汇总本轮全量覆盖，不代替开发过程中的逐 Wave 维护。外环 clean、changed、blocked 结论按原版技能证据要求报告。

### 交付与学习

Issue 创建、认领、本地验收、远端 CI、PR 合并和部署分别记录。本轮已授权提交、推送和创建草稿 PR；合并与部署仍需单独授权。

讲解当前动作的目的、输入和完成标准。从第二节记录的当前执行位置继续。已确认的 #1 与本地验收通过的 #2 不重复启动；未完成的工程、实机和远端 CI 分别补齐证据。到 #31 时，练习判断 #11 与 #13 为什么可以并行、Application 为什么只能由协调员修改、泳道证据如何交给 #32。先示范，再让用户主导拆分、方案取舍、验收与交付。通过另一项目的小任务检验迁移能力，不把文件生成或 AI 独自完成等同于学会。

## 八、pstack 来源与已有证据

原版来源为 `https://github.com/cursor/plugins/tree/main/pstack`，引入版本 0.15.51。`.agents` 的 629 个原版文件与本机已安装包直接比较一致，包含 60 个原名技能。原文与配套内容未改写，`verify-flowmate` 单独作为项目验收技能保留。

引入文件不证明所有模型、工具、脚本已在当前宿主可用。实际执行仍遵守用户级分支、实现、授权和安全边界，不修改原版技能来绕过规则。

2026-12-14 已有本地证据：

| 检查 | 结果 | 边界 |
|---|---|---|
| Node.js 24.23.0 / Bun 1.4.5 下类型检查 | 退出码 0 | 文档和 CI 指定 Bun 1.4.4，完整环境基线未完成 |
| 桌面构建 | 退出码 0 | 不证明新 Web 产品或全部用户路径可用 |
| 指定聊天、草稿与历史恢复 E2E | 1 项通过 | 隔离数据与受控 Provider；截图在 test-results/verify-flowmate-20261214/ |
| 原版 pstack 引入 | 629 文件直接比较一致 | 未执行全部辅助脚本 |
| 当前 Windows CI 草稿 | YAML、PowerShell 解析通过 | 尚未推送，远端未运行；B/C Web 的检查须随实现补齐 |

2026-12-14 的工作是发布任务和更新计划。2026-12-15 执行 Wave 0，并修复工程验证发现的问题，详见第二节。新增 B/C 产品代码尚未实施。云端、外部操作、真手机、真实模型与发行的完整验收仍按各 Issue 执行。

## 九、开发历程

| 日期 | 工作 | 实际状态 |
|---|---|---|
| 2026-12-14 | 建立规则、任务模板、验收入口与 Windows CI 草稿 | 本地未提交，只有上述部分验证结果 |
| 2026-12-14 | 纠正为直接引入原版 pstack | 原版 629 文件一致，删除自写通用替代技能 |
| 2026-12-14 | 发布 #1–#5，准备完整能力范围 | 首批任务 Open |
| 2026-12-14 | 用户明确 B/C 财务用户与产品形态 | B/C & Mobile 业务体验与桌面双入口已明确；Web 工程组织以后续修订为准 |
| 2026-12-14 | 补齐 #6–#30 并更新本任务图 | 30 项均已发布且 Open；新产品实现尚未开始 |
| 2026-12-14 | 用户纠正 C 端范围 | C 端 & Mobile 同时覆盖电脑浏览器与手机浏览器；同步修订相关 Issue 和验收 |
| 2026-12-14 | 补齐 Serial-Gate 与 Parallel Lanes | 新增 #31–#33，重排 Wave 0–8，形成 5/5/3 并行窗口；只更新计划，未启动并行实现 |
| 2026-12-15 | 执行 Wave 0，修复工程基线并维护三份验证地图 | 本地分阶段结果及定向复验已记录；未提交、未推送，完整 CI 待执行 |

产品范围修订：按用户纠正，将 Electron 桌面体验与统一 Web 中的 B/C 业务区域分开。同步修订 #1、#6、#21–#26、#29、#32、#33；Web 在 #24 重新设计，现有 Wave、泳道和依赖保持不变。

Web 工程编排修订：按用户要求采用点评的单一 Web 工程。B 与 C/Mobile 在同一应用内按路由和组件分泳道，共享设施交协调员，统一构建与部署。Electron 保持独立。原有 33 个任务、46 条依赖和 5/5/3 并行安排保留。

## 十、查证入口

- [产品范围](docs/public/PRD.zh-CN.md)、[架构](docs/public/architecture.zh-CN.md)、[开发指南](docs/public/development.zh-CN.md)
- [Agent Runtime](docs/public/agent-runtime.zh-CN.md)、[资源与扩展](docs/public/skills-and-extensions.zh-CN.md)、[Subagent](docs/public/subagents.zh-CN.md)
- [业务流程](docs/public/workflows.zh-CN.md)、[Personal Agent](docs/public/personal-agent.zh-CN.md)
- [UI 系统](docs/public/UI-SYSTEM.zh-CN.md)、[评测](docs/public/EVALUATION.zh-CN.md)、[打包与恢复](docs/public/packaging-and-recovery.zh-CN.md)、[云端部署](deploy/cloud/README.zh-CN.md)

这些公开文档描述当前实现；本文件和关联 Issue 描述本轮目标。新行为在对应实现交付时再同步到公开文档。
