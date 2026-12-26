# FM-056 在桌面恢复中心按原尝试选择继续并核对停止结果

[#91](https://github.com/ChaoDiDiaoAA/Flowmate/issues/91) · [计划](../../../../plans/v2.2/FM-056-PLAN.md) · 4ca091b 上的候选 · Windows · Bun 1.4.5

## U01 只读打开与位置隔离

- 在本机执行 `bun --no-env-file run typecheck`、`bun --no-env-file run build:desktop` 和 `node --import tsx scripts/verification/doctor.ts desktop`。类型与构建通过，桌面和四端静态入口就绪，探针已退出。主导航集成另验。
- `bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/cloud-connection-state.unit.test.ts ./tests/desktop/personal-state.unit.test.ts ./tests/core/application/personal-tasks.integration.test.ts ./tests/core/application/personal-desktop-rebind.integration.test.ts ./tests/core/storage/invoice-work-attempts.integration.test.ts` 通过 34 项、230 个断言，包括原连接基线。独立 Electron 窗口运行 `node node_modules/@playwright/test/cli.js test tests/desktop/pa-recovery.e2e.test.ts --workers=1 --reporter=line --output=test-results/fm056-desktop`，1 项通过。刷新只执行 describe、status、reconcile。切换到本机后，同号 W41 已取消，只能另建关联事项。旧连接迟到的 describe 没有触发后续查询。OA 待查单列，不提供重送动作。
- 首次扩大场景时超出默认 30 秒。将单例上限调至 90 秒后通过，最终为 31.1 秒。超时遗留的临时 Electron 配置目录约 7.6 MB，清理被本机策略拦截，未纳入版本库。

## U02 明确授权才允许选择

- 在隔离的 Windows Electron 测试窗口用进程管道接入 Bun createPaControl，由受信端绑定测试实例和工作区。Docker Desktop 中的 PostgreSQL 17 使用临时数据库与独立角色。原生检查、派发和停止端口接合成工作数据与计数器。全程没有调用正式模型、审批或常驻服务。
- 初始 OFF，刷新无派发。开启后混选 W41 和 W43。控制器只允许 W41 进入派发回调一次，W42、W43、W45 均为零。W43 须另行确认。受控界面测试另验旧版本回查保留勾选、W46 无进展及身份冲突禁选、取消确认返回，未自动执行 C09。
- 本机留存 `test-results/fm056/{control.ts,trial.mjs,off.png,picked.png}`。窗口内容区实测 1440×932。初次截图超时，改用 Electron capturePage 后复验。Figma 配额受限，未确认设计稿逐项一致。

## U03 停止、重连与交接

- 三种操作分别提交。W45 停止受理后保留占位且不能重发。停止服务执行时丢弃回包，按原请求号查询 OFF，stop 与 drain 各一次，未触发取消。数据库与角色已回收。
- `invoice-work-coordination.integration.test.ts` 定向 6 项、42 断言通过。首票等补件时第二票推进，重复唤醒无新增请求，已结束的原生阶段仅补投一次。Docker Linux 禁网运行 cloud-desktop-bridge 和 cloud-desktop-gateway 两组集成测试，17 项、60 断言通过，断开桌面桥后原操作仍提交。TC-11、13 为分段证据，双票断开与三票同场的整链验证交 #62、#95。TC-14 至 19 复核合成状态与交互，未以回放代替真实平台送审或跨库恢复。
- 同一控制器下每次重新启动 Electron，100 条合成事项从启动至可操作。预热 838 ms，随后 749、655、655 ms，中位 655，最近秩 p95 为 749。刷新预热 182 ms，随后 163、158、160、161、161、162、159、175、177、176、175、175、183、180、178、177、174、174、177、180 ms，中位 175，p95 为 180。测量包含读回和 DOM 更新。未测整机冷启动。原主线无同类视图，未判定性能改善，TC-07 对照留待集成核验。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
