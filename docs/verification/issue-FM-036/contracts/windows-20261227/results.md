# FM-036 限定研究外发并在停稳后继续原计划

[#71](https://github.com/ChaoDiDiaoAA/Flowmate/issues/71) · [计划](../../../../plans/v2.2/FM-036-PLAN.md) · f408df8 上的候选 · Windows · Bun 1.4.5

## U01 · 原始执行

基线 1 项通过、18 个断言。原 SDK、Executor 与 Recorder 读取本地材料，复核持久化文件、工具调用、研究计划和 UTF-16 证据定位。已完成步骤沿用原快照。复用、写入和报告落库时，发票必须仍可用且解析制品 ID 与原件一致。隐藏原发票后旧计划受理失败，新增模型请求 0。没有修改旧版快照。

## U02 · 预算与外发

公开查询使用计划中的步骤，保留原有超时、并发限制与取消控制。每次搜索或提取前复核原运行和当前 Web 授权。发现地址后撤权只发出一次搜索，不再提取。发票号、税号、凭据标记和带票号的 URL 四个负例零外发。仅使用受控 HTTP 与本地 SDK。标记检测不能证明任意自由文本已脱敏，仍需使用已批准的公开查询。

## U03 · 停止与恢复

- 在首条已完成、第二条受控中断时，真实应用取消并关闭原运行，重启后继续原计划。验证已采集步骤、重复及迟到调用、预算拒绝、显式不完整报告和原始引用。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/research/research-recovery.integration.test.ts ./tests/core/research/acquisition.integration.test.ts ./tests/core/research/workflow.integration.test.ts ./tests/core/research/web.integration.test.ts ./tests/core/research/web-access.integration.test.ts ./tests/core/research/evidence-ref.integration.test.ts ./tests/core/research/read-concurrency.unit.test.ts ./tests/research/research-confirmation.integration.test.ts`，46 项通过、336 个断言。类型检查通过。
- Electron 执行 `bun --no-env-file run build:desktop` 和 `node node_modules/@playwright/test/cli.js test tests/desktop/research.e2e.test.ts --workers=1`。4 项通过。重启没有自行开始，点击继续后才获取遗漏项。再次打开已导出报告不重放。
- Chrome 1440 与 1280 像素，按键停止后显示停止待确认，重载后保留快照 30。回执确认后才能继续，返回运行 502。停止与继续各受理一次。撤权后隐藏原列表。HTTP 端通过 createWebApi、SQLite 请求回执及受控事务受理端口验证。正式运行调度与共享导航仍需协调接入。旧版无同等进度 API，未证明性能提升。未做 Figma 动态联调。

关闭测试服务器、数据库与客户端。回退时保留原请求、任务与快照，停止新受理并恢复既有只读入口。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
