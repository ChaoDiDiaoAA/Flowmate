# FM-055 按控制代次领取派发并对账原生提交

[#90](https://github.com/ChaoDiDiaoAA/Flowmate/issues/90) · [计划](../../../../plans/v2.2/FM-055-PLAN.md) · 91ba364 上的候选 · Windows · Bun 1.4.5

## 派发与原生提交

- U01、TC-01/02/05/08/14/15。原路由基线通过 7 项、34 条断言。隔离 PostgreSQL 按控制行、事项、票与派发记录的顺序加锁。初始 OFF、未选择、旧 epoch、无预算、过期唤醒均未领取。两名 Worker 竞争相同版本时仅 1 名成功。后继领取后，原持有者交付被拒。不同实例、工作区由原角色和行级策略限制。
- U02、TC-03/09–12/16。W41、票 1、尝试 3、阶段 P17。受控 Pi 接收 S81 后丢失响应。空查询保持 uncertain，新提交增量 0。回查原提交只补关联，重复关联不生效。原请求已耗尽预算时仍能关联，未放宽新发送条件。另验工具提交后反馈丢失、模型消费未确认及原唤醒失效。实际 Native Runtime 在合成端点只请求 1 次，SQLite 关闭并重开后补关联不再请求模型。未提交 OA 请求。
- U03、TC-04/06/13/17。Windows Docker desktop-linux，Bun 1.4.5。专用安装目录 `D:\docker\flowmate-pa` 的三服务保持退出，未改原卷与控制许可。在独立子目录使用合成 Pi SQLite，专库和受限角色仅供本轮。四个临时 Linux 容器顺序使用相同实例、工作区、原请求和持久化数据。启动均先读 OFF，仅选择 W41。前两次退出后等待超过 15 秒租约，再重新启用和选择。下列编号由真机产生，与受控 S81 样例分开记录。

| 进程 | 中断位置 | epoch / claimVersion | 结果 |
|---|---|---|---|
| 1 | 派发事务提交后 | 2 / 1 | 退出 71，未发 |
| 2 | 原生已提交、关联前 | 4 / 2 | 原提交 10，模型 1 次，退出 72 |
| 3 | PG 关联提交后 | 6 / 3 | 只关联原提交 10，模型 0 次，退出 73 |
| 4 | 重开原记录 | 已关联 | 新领取失败，未再派发，退出 0 |

## 并发测量

每组使用原 PostgreSQL 控制和许可。测量双 Worker 从申请到竞争结束的墙钟耗时，包含许可复核、连接和锁等待。未单独测数据库锁等待。原回执返回至 PG 关联确认单独计时。冷三轮，热路径预热一次后 20 次，单位 ms。24 次竞争均只有一名有效持有者，重复原生提交数为 0。原 SQLite 顺序原型不作并发性能基线。

| 过程 | 冷测 | 预热 | 热中位数 | p95 | 热样本 |
|---|---|---|---|---|---|
| 领取 | 17.91,19.77,17.22 | 20.12 | 11.99 | 13.5 | 13.32,13.48,13.26,8.47,13.08,9.52,9.71,11.72,8.59,13.06,9.54,10.47,13.5,11.31,12.31,8.95,12.48,8.51,12.26,33.28 |
| 关联 | 5.39,5.24,6.39 | 3.98 | 3.795 | 4.69 | 4.24,4.01,4.06,3.51,2.92,4.69,2.95,4.84,4.01,3.09,4.25,3.71,2.93,3.15,4.11,3.5,4.12,3.75,2.88,3.84 |

## 复验和运行边界

- `bun --no-env-file test --isolate --timeout 60000 ./tests/runtime-durable/cloud-router.integration.test.ts ./tests/runtime-durable/cloud-wake.integration.test.ts ./tests/runtime-durable/phase-observation.integration.test.ts ./tests/runtime-durable/tool-recovery.integration.test.ts ./tests/runtime-durable/model-recovery.integration.test.ts ./tests/runtime-durable/submission-stop.integration.test.ts` 通过 75 项、568 条断言。类型检查通过。另在受限临时 PG 库配置 FM_TEST_DB、FM_TEST_PASS、FM_TEST_MIGRATOR 后运行 `bun --no-env-file test --isolate ./tests/runtime-durable/pa-dispatch.integration.test.ts`。Windows 和 Linux 均通过 35 条断言。未设置专库时用例跳过，不算通过。
- 容器用 --rm，复核无测试容器。专库和角色已删除。保留合成重启样本，未动正式服务和共享数据库。未在正式库创建派发表。业务事务提供原派发，宿主提供预算和效果核验。路由通过原 Durable 端口查证，不新增公开协议。部署接线、外部实付模型及 OA 另验。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
