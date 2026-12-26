# FM-043 按当前权限读取活动、原始调用与分项耗时

[#78](https://github.com/ChaoDiDiaoAA/Flowmate/issues/78) · [计划](../../../../plans/v2.2/FM-043-PLAN.md) · 1e8c001 上的候选 · Windows · Bun 1.4.5

## U01 · 原记录与读权限

主线基线 4 项、34 个断言。沿用工作时间线的原始排序和游标归属。新增 readInvoiceActivity 只读关联运行、发票任务、工具和请求事件。HTTP 接口由调用方注入当前已授权的数据快照。待办、经办人、工作和计时来自服务端，不能由查询字符串指定身份。网页的运行计时不由事件时间推算。工具耗时按原调用起止相减，未知及反向时间留空。事件以运行和序号区分，重试保留各自调用号。

## U02 · 读取、重连与撤权

构建桌面后执行 `node node_modules/@playwright/test/cli.js test tests/desktop/activity-refresh.e2e.test.ts tests/desktop/desktop.e2e.test.ts --grep "P6 " --workers=1`。4 项通过。覆盖请求与发票读取失败恢复、真实 Provider 请求数保持 1、事件缺口、迟到响应、切换目标、草稿、订阅失效和焦点恢复。通过原模型诊断按需读取模型与首字等待观测。工具展示只接受核验过的同一会话和运行。未增加轮询或订阅。

## U03 · 跨端核对

- 本机回环 HTTP 和 Chrome，使用 createWebApi 与合成登录身份。最初直接指定 HTTP 地址设置安全 Cookie 被 Chrome 拒绝。改用对应的 HTTPS Cookie 域，保留 Secure、HttpOnly 与原身份入口。100 条调用加反序重投，20 条一页。6 轮键盘分页，100 条不重复，重读恢复 20 条。390 像素触控翻页时撤权，两表共 0 行。财务可查待办 71、发票 9、发起人和调用 21。个人页面无团队人员和工具名。跨组织行、原始参数和推理内容未返回。
- 另取关闭后重开的 SQLite 实际候选，在三种视口通过同一 API 核对待办 71 的受控关联、发票 1 和原调用。随后关闭数据库，复制同一隔离库至新测试应用的数据路径，启动 Electron，使用原 Preload 查询。运行、会话、调用和候选均为 1。收到 tool_requested、tool_started、tool_succeeded，工具耗时 0 毫秒。个人端显示待复核。原观测时钟推进 8 天，观测从 1 条变成 0 条，保存回执仍在。未将保存计为接受。联验入口为本地 `test-results/fm043/replay.test.ts` 与 `probe.cjs`，由本次专项测试添加同库启动步骤构成。
- 类型检查通过。Windows 运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/resources/activity-timeline.integration.test.ts ./tests/core/storage/invoice-work-timeline.integration.test.ts ./tests/core/storage/invoice-work-timeline-size.integration.test.ts ./tests/core/application/activity-tool-owner.integration.test.ts ./tests/core/application/runtime-events.integration.test.ts ./tests/core/application/personal-history.integration.test.ts ./tests/desktop/event-state.unit.test.ts ./tests/contracts/personal-agent-commands.unit.test.ts ./tests/core/application/cloud-authority-composition.integration.test.ts ./tests/desktop/personal-agent-host.integration.test.ts`。39 项通过，920 个断言，0 失败。相邻 Linux 专属测试跳过 5 项。C22、C23、C25、C26、C27 覆盖 Host、原任务和子任务历史、字节分段与实际工作时间线。
- C44 在断网 Linux 容器使用 Bun 1.4.5 与受控模型。首轮缺 Runtime 子进程入口，后续移除不存在的独立桥入口，按原目录打包 Runtime 与 Authority。cloud-authority-composition 的 assembled Authority 1 项通过，53 个断言，包含错误会话、旧游标与真实长轮询。另跑 invoice-work-coordination 的本地和自托管独立复核、运行重启重投和子任务响应丢失，4 项通过，39 个断言。D15 使用上述分项证据。未把其余服务启动、凭据和桥接测试算作通过。

## 分页样本

按键到目标行可见的端到端时间，单位毫秒。首轮 4 页单列。后 20 次中位数和最近秩 p95 如下。

| 宽度 | 首轮 | 后 20 次 | 中位数 | p95 |
|---|---|---|---|---|
| 1440 | 43, 33, 82, 81 | 29, 29, 29, 9, 7, 8, 9, 8, 28, 17, 30, 46, 6, 29, 58, 30, 28, 30, 8, 9 | 28 | 46 |
| 1024 | 33, 29, 27, 9 | 27, 9, 6, 30, 28, 27, 28, 11, 28, 28, 28, 7, 27, 28, 7, 29, 27, 27, 29, 29 | 27.5 | 29 |
| 390 | 31, 27, 29, 9 | 28, 28, 8, 10, 28, 27, 7, 31, 28, 27, 8, 29, 28, 29, 7, 27, 28, 27, 28, 8 | 27.5 | 29 |

没有可比的旧 Web 时间线，性能对照待核验。未做实体手机、生产部署、正式账号或 Figma 动态联调。浏览器采用真实组件、测试挂载和有权数据源。全局入口注册、正式身份与工作绑定由协调者集成。服务重启或游标淘汰后须重新读取首页。回退时撤下时间线适配和界面改动，保留数据库与原回执。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
