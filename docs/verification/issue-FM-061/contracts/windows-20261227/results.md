# FM-061 按原事项、阶段与实例核对获准记忆

[#96](https://github.com/ChaoDiDiaoAA/Flowmate/issues/96) · [计划](../../../../plans/v2.2/FM-061-PLAN.md) · 1349c16 上的候选 · Windows · Bun 1.4.5

## U01 · 归属

基线 7 项通过，2 项 Linux 套接字用例另在 #68 同源测试中通过。控制面只读核对 desktop-linux、本机 D 盘自托管目录、现有 Authority 和 Worker 专用卷。原组件处于退出状态，未开启执行许可。使用一次性 PG 17 和独立角色。未向现有业务卷导入、写入或清理数据。

本机和 Docker 分别使用受控数据。原 SQLite 处理阶段只能匹配原工作区、运行实例、事项、票项、阶段、原件和版本。错工作区、错原卷、换阶段及换版本均被拒绝。PG 通过 RLS 与 pa.works、pa.items、pa.source_files 复验授权。工作区内共享须显式选择 location，另一个实例与同名不同后端均不得继承。换默认服务后尝试向旧事项新增记忆被拒绝，没有第二次外发。

## U02 · 写入与撤权

使用真实 OpenViking SDK 和回环协议服务。PG 保留明确同意的文本用于核对服务端内容，遗忘先清空同意文本并撤销可见性。首轮丢回包后按原请求重查，重开仅核对原内容，累计写入一次。改变意图冲突，审批意见被拒绝。停用和撤权后无可见项。模拟外部索引仍存在，查询无命中。未确认的外部删除继续为待查。另一次显式共享写入后，同位置其他事项能查到，来源撤权后立即为空。

- Windows 临时授权 PG，60 个断言。Chrome 经 createWebApi 在 1440、1024 和 390 像素下核对空输入、暂停恢复和触控撤权。
- 断网 Docker，PG 17 与 Bun 1.4.5 共用隔离网络命名空间，仅使用回环。53 个断言。分别测量授权查询，单位微秒。第一条预热，后 20 条用最近秩。
- Windows 5554, 6189, 5266, 5718, 4947, 4585, 4894, 5054, 5113, 4768, 4661, 5223, 4803, 4756, 5118, 4866, 5193, 5879, 4542, 4978, 5085。中位数 5016，p95 5879。
- Docker 1207, 1790, 1429, 1051, 1264, 1713, 1433, 1434, 1541, 1406, 1587, 1254, 998, 1770, 1133, 1070, 1425, 1308, 1285, 1382, 1390。中位数 1398，p95 1770。
- 以上为两种测试环境样本，未与等价旧版对照，未推断生产性能。临时角色和数据库已清理，隔离 PG 容器退出。

## U03 · 双端回归

`bun --no-env-file test --isolate --timeout 60000 ./tests/core/application/pa-work-memory.integration.test.ts ./tests/core/application/cloud-openviking-authority.integration.test.ts ./tests/core/application/cloud-openviking-transfer.integration.test.ts ./tests/core/application/cloud-desktop-gateway.integration.test.ts ./tests/core/application/openviking-personal.integration.test.ts ./tests/core/memory/openviking-repository.integration.test.ts` 52 项通过，5 项按环境跳过，277 个断言。PG 独立执行，Linux 原阶段、直接与套接字回调和桌面网关共 4 项、20 个断言通过。首次回归暴露 #69 的 101 条同步输入遗漏，已由 [PR #177](https://github.com/ChaoDiDiaoAA/Flowmate/pull/177) 修复。类型检查、桌面构建及 Electron 授权来源查询通过。协调者将位置与事项提示接入现有记忆面板。未修改管理文件传输协议或自动采集整票。

实际原生阶段与 PG 范围分开验证。PG 测试注入受控授权结果，生产装配需绑定原卷 reader 和原服务。未验证常驻部署、外部物理擦除、实体手机或 Figma。回退时停止新写入，保留未决原操作，按原绑定核对。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
