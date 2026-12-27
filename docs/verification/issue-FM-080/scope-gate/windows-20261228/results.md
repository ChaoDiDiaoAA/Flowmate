# FM-080 · 四端入口与契约核对

[GitHub #222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222) · W10 · 候选基线 86a045d 加本项测试。2026-12-28 在 Windows 使用本机 Bun 1.4.5、Node 24、Chrome 与隔离 Electron。此次只验入口和映射，不把已有组件或模拟回执记成正式业务验收。

## U01 · AC-01 / TC-01

[核对表](contracts.json)由四端设计方案 §4.2～4.5、§4.10、已确认 Issue 和现有接口表生成。用 scene 对应入口，按 file 与 frames 联合查找浅深业务稿、浅深参考稿。source 是实现依据，owner 和 proof 指向后续主责与验收号。对每项 API 核对 method、path、actor、handler 与 assert。primary 表示主责场景，scenes 是适用入口，不给其他调用方额外权限。

| 依据 | 本轮核对与承接 |
|---|---|
| [静态样例](../../../issue-FM-077/reference-catalogue/windows-20261228/results.md) | 14 / 14 / 10 / 15 个菜单。四端 S98 和 S102 同额分单。真实代批、回放和演示身份切换不注册为业务请求。 |
| [正式入口](../../../issue-FM-078/entry-coverage/windows-20261228/results.md) | 桌面由 FM-091～096 分工。Web 的 39 个主入口和 3 条合并路径对应 42 条路由。当前 16 条挂载、26 条占位。FM-097～104 接手。团队管理只承接已授权指派。 |
| [画框与原型](../../../issue-FM-079/prototype-coverage/windows-20261228/results.md) | 53 个主场景逐一核对两套双主题节点、分区和非空的权限及恢复断言。全部 1194 个画框的结构回归与逐条网页操作分开。 |
| HTTP | 132 项中 GET 64 项，其余 68 项。v1 的身份操作归 identity，FM-082 保留可信主体检查并移除登录及切换入口，不把三项旧身份写入变成可见按钮。FM-081 负责同源分派。其余每项动作都有主责场景和处理器依据。 |
| IPC | 核对 68 个历史通道及单列的 approvalQuery。区分直接注册与按命令生成的名称。桥接授权由 FM-084 负责。 |
| 本机偏好 | M-15 与 /b/account、/c/account 使用浏览器偏好，按主体重载。无服务端写入。共享路由交给 FM-104。 |

## U02 · AC-02 / TC-02～04

- `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/surface-contracts.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts` 共三轮，各 8 项通过。注入演示审批写入、删除审批桥、遗漏撤权和重复提交意图主责，四类反例均命中。还原后无缺失或重复主责。
- 实测 createWebApi 对 22 个 v2 动作和两个 v1 读取的路由选择，逐项检查撤权后 401、写入缺可信 CSRF 时 403、未新增调用。下游为受控替身，204 只证明已到指定处理器。没有向企业平台发单。业务对象级授权与持久化仍由后续 PLAN 验证。
- TC-03 整表用时 8.84、8.91、9.38 ms，中位 8.91，最慢 9.38。错误注入与恢复为 9.47、10.09、11.36 ms，中位 10.09，最慢 11.36。主线没有旧整表探针，不报告性能提升。
- 启动诊断 `node --import tsx scripts/verification/doctor.ts desktop` 与 `static` 分别在回环端口 61203 和 49377 运行。隔离 Electron 返回就绪，四端静态入口可达，两次均 clean。复查端口无监听。
- 原件通过桌面接受与导出及个人端 S36 打开原票再返回。待办与偏好通过正式构建及受控同源 HTTP 验证清单、失权和重载。审批覆盖旧团队回执移除、原型修订与静态分单。现有 26 个占位有责任归属，G17 只判断是否具备接入依据。

## 本地工程检查

`bun --no-env-file run test` 退出码 0。类型检查、Web 和桌面构建通过。仅对实际执行的用例计通过。

| 检查 | 通过 | 跳过 | 失败 |
|---|---:|---:|---:|
| 单元 | 1704 | 3 | 0 |
| 集成 | 3221 | 84 | 0 |
| E2E | 181 | 7 | 0 |
| 合计 | 5106 | 94 | 0 |

跳过范围包含历史样本、独立 PostgreSQL、专用设备桥、安装包及受限环境。批次完整交接和百票重启没有在这次套件中执行。未将这些结果用于正式端放行。验证子进程中的 controlled failure 是故意注入，父测试验证失败退出后通过。E2E 无不稳定重试。四端新增回放实际 10 项、34 张截图。W10 新增测试均执行。

本机日志位于 `%TEMP%/flowmate-w10-fm080-all.log` 和 `%TEMP%/flowmate-e2e-ZAnDmH/report.json`，不上传原始日志。OCR 委托入口按默认路径过滤测试，未给出正式代码审查结论。另行检查了测试和输入表。未运行远程 CI。主线复验及外环见本项交付记录。
