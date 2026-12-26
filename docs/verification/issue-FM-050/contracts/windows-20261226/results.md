# FM-050 本地单写者与恢复

[Issue #85](https://github.com/ChaoDiDiaoAA/Flowmate/issues/85) · [计划](../../../../plans/v2.2/FM-050-PLAN.md) · d2e9144 · Windows · 本机 Bun 1.4.5 · 2026-12-26

## 实测

- U01 · TC-01、02、05、08、13、15。原有 30 项存储测试通过。新增反例暴露两处问题。关闭发生在归属查询期间时，原调用仍可能到达原生层。异步提交通知失败会产生未处理拒绝。现在在归属检查前后都核对关闭状态，重复关闭只调用一次原生层。同步抛错或异步拒绝只记录通用告警。事务内异常回滚，回滚通知为零，成功提交的记录可查，后续通知不丢失。重入和关闭后的新事务均被拒绝。
- U02 · TC-03、06、10 至 12、16。openLocal 只用于恢复已登记的本地安装，要求所有者、工作区和根目录一致。只读检查旧库后复用原 openDatabase 和独占写入协调器。原首次创建流程不变。新目录、错误目录、错误工作区、错误所有者和第二实例均未获得写权。Windows 后台服务断线、交接中或配置无效时，Host 未新建数据库。完整服务测试使用独立临时安装。
- U03 · TC-04、09、14、17。在两个隔离数据根使用本地 SQLite 实表建立 W07、W41 和各三条未决记忆绑定。恢复原根时首轮 3 条转为待核实，后续 23 轮新增修正为 0。另一个原根的 3 条仍处于原状态。测试进程移除 Docker 命令路径，Docker 和 PG 均指向不可用端口，再次打开原库、查回原生记录和受控模型回执通过。没有停止共享服务。本次修正计数只覆盖 bootstrap 可本地处理的设备及记忆记录。模型、原生停止和重试沿用既有单独对账逻辑，不凭状态重发。
- 真实 Electron 的窗口退出、后台继续、离线及错误安装场景 6/6 通过。隔离根的合成 W41 仅核验标识保留。实际后台持续运行由服务专项中的独立 Work 验证。未将两者当作同一个生产事项。

## TC-07 恢复耗时

从申请恢复到原库可读写，单位毫秒。3 次首开、1 次预热、20 次热重开。每次只保留原有一个写者。

7.448、5.445、5.431、5.78、5.772、5.447、5.648、5.77、5.943、5.473、5.139、5.136、5.206、5.221、6.436、5.2、5.175、5.104、5.09、5.138、5.048、5.134、5.262、5.551。

热操作中位 5.213，p95 为 5.943。每次完整关闭再恢复。首轮有待处理记录，其余轮次为空，不作产品提速结论。

## 复验

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-durable/storage.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/core/storage/database-coordination.integration.test.ts ./tests/core/storage/write-coordinator.integration.test.ts ./tests/runtime-durable/local-runtime-scope.integration.test.ts ./tests/core/storage/storage.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 -t 'cold recovery admits|restart after a confirmed' ./tests/core/application/invoice-work-coordination.integration.test.ts
bun --no-env-file run typecheck
bun --no-env-file run build:desktop
node node_modules/@playwright/test/cli.js test tests/desktop/service-mode.e2e.test.ts tests/desktop/close.e2e.test.ts --grep 'never falls back|connected desktop uses service credentials|window close exits with an idle Worker|without creating a local Host' --workers=1 --reporter=line --output=test-results/fm050-service
```

最终专项 33 项、329 条断言，协调与存储回归 22 项、212 条断言，冷启与恢复 2 项、8 条断言。类型检查和构建通过。测试使用临时根和受控 Provider，已清理自有资源。未运行远程 CI。
