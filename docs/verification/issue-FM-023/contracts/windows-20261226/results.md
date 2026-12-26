# FM-023 按原尝试确认停止并保护显式继续

[#58](https://github.com/ChaoDiDiaoAA/Flowmate/issues/58) · [计划](../../../../plans/v2.2/FM-023-PLAN.md) · 9e289ee 上的候选 · Windows · Bun 1.4.5

## 停止申请、停止确认与显式继续

- U01、TC-01/02/24/27。基线 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-attempts.integration.test.ts` 通过 15 项。SQLite 保留原请求。真实 Durable 根任务传播停止到子执行，持有工具期间停止时间为空，名额仍被占用。释放后核对原阶段和 Run 清理。Electron 的原服务页实测区分排队、活跃子执行、已观察结果和无法确认的停止，重连未新增调度。
- U02、TC-03/06/08/22/23/28。两票隔离库丢弃停止回包。提前继续返回 409，缺原尝试字段返回 422。条件未满足时未授权。放行后并发同键两次得到相同回执，库内仅原尝试与一个后继。旧尝试不能覆盖后继。取消保留历史，再继续返回 409。审批、预算和材料沿用原执行资格检查，隔离自托管试验注入受控准入与停稳事件。
- U03、TC-04/05/09–18/26/29。Chrome 触控 W45 从待查到已停稳。旧响应跨尝试无效，双击仅一次 POST，退出超过一个轮询间隔未新增 GET。停止、继续、取消同键原结果可读，改意图 409，新键旧版本 412。初测继续改参误报 412，修正后回归通过。撤权后查询 404。拒绝路径不触发内部恢复。
- TC-19–21。Windows Electron 通过实际页面和预加载桥保存补件、停止、明确继续、二次确认取消。受控模型请求数由 2 保持到显式继续，再增至 3。另验外来回执拒绝和连接失效。未替换生产身份源。
- TC-25。两次隔离 Bun 进程分别在 SQLite 和 PostgreSQL 完成 SUP-07、STOP 提交后直接以 78 退出，未向用户返回停止结果。新进程打开原库，SQLite 三条断言、PostgreSQL 两条断言通过。各保留一条补件，原停止仍待确认。浏览器另经 createWebApi、合成登录和实际 PostgreSQL 路由验证。桌面 Chrome 拦截已提交的 202，关闭页面。390 × 844 触控窗口重连后拒绝提前继续，提交受控停稳事实后由本人点击继续。仅一条停止记录、一次准入、一个后继。只确认排队，未声称新尝试已执行完成。

## 停稳耗时

同机同一 Durable 工具在 30 ms 后释放。每轮先直调服务，再经 HTTP 适配。取发出请求至查询到停止时间的间隔，单位 ms。三轮新进程后各预热一次，热样本各 20 次。每次核实已取消且清理标记为真。此处不含公网时延。无独立性能上限，不据此宣称提速。

| 入口 | 三轮 | 预热 | 热中位数 | p95 | 热样本 |
|---|---|---|---|---|---|
| 服务 | 51.4,56.9,53.8 | 56.4 | 46.95 | 50 | 47.8,47,42.7,45.2,50,47.1,48.2,47.7,43.6,45.5,50.6,46.9,47.4,46,46.3,44.8,47.1,47.4,46.6,44.6 |
| 适配 | 46.3,49,53.4 | 44.2 | 47.05 | 50.5 | 46,50.2,50.5,47.8,46.8,45.7,47.4,48.2,47.3,45.5,47.6,45.9,46,52.1,48.6,45.6,46.1,45.2,45,48.9 |

## 复验和边界

- `bun --no-env-file run typecheck`、`bun --no-env-file run build:desktop` 和 desktop doctor 通过。Playwright 运行 `tests/desktop/personal-agent.e2e.test.ts`，筛选 `original service UI|Personal Agent saves a stopped`，2 项通过。
- `bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/invoice-work-attempts.integration.test.ts ./tests/core/application/personal-tasks.integration.test.ts ./tests/desktop/personal-state.unit.test.ts ./tests/core/application/personal-subagents.integration.test.ts ./tests/desktop/cloud-personal-bridge.unit.test.ts ./tests/desktop/personal-agent-host.integration.test.ts` 通过 47 项、595 条断言。Windows 按平台跳过 Linux 文件桥分片回执 1 项。
- `bun --no-env-file test --isolate --timeout 30000 ./tests/finance/attempt-recovery.integration.test.ts` 在隔离 PostgreSQL 及一次性角色下通过 3 项、52 条断言。未设置测试库时自托管用例会跳过。测试库和角色已移除。
- Web 通过独立挂载实际组件及同源 API 验证，主导航和跨端批次由 #62 集成，恢复中心交 #91。手机为 Chrome 触控视口。未使用物理手机或生产财务数据。未验证生产运行时接线、外部模型和 Figma 联调。自托管授权函数仅在隔离库执行，未变更现有部署。

对照静态站企业复核页面，正式业务断言取自本地运行结果。Chrome 1440×900、1280×800 以键盘确认，390×844、360×800 以触控进入取消确认再返回。四组均无横向溢出，各停止一次、回查一次，没有继续请求。操作前、确认框和待查截图保留在本机 `test-results/fm023/`。无输入框，不涉及软键盘。

OCR 复查已统一请求解析、移除未使用的测试身份并严格校验停止时间。已关闭本轮测试实例，保留隔离验证输出。系统策略拒绝递归清理异常退出样本，本机临时目录保留 5 个合成文件，共 958948 字节。未执行远程 CI。
