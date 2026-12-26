# FM-032 按本人目录确认、召回与遗忘偏好

[#67](https://github.com/ChaoDiDiaoAA/Flowmate/issues/67) · [计划](../../../../plans/v2.2/FM-032-PLAN.md) · 36c54dd 上的候选 · Windows · Bun 1.4.5

## U01 · 确认与来源

基线记忆契约 13 项、325 个断言通过。还原独立 SQLite 副本，先建立两名用户和同名目录，再显式安装偏好表。未改产品迁移序号。手动来源不能附带消息，消息来源要求会话 1 和消息 71 同属本人目录并保留原修订。未确认写入返回 422。确认后仅保存偏好和定位信息，不复制源对话。请求回执无正文。原键同意图只返回原回执，改参数 409。

## U02 · 授权与遗忘

会话 3 首次输入为零条。确认后得到一条，暂停为零，恢复为一。修改来源修订后搜索与模型输入均为空。异主和其他会话被拒绝。7 条手动偏好可分两页取回，来源会话为空。模型输入另按既有 MemoryRecallResultSchema 限制。删除请求先清空正文并返回清理号，重放同号，新键旧版本返回 412。清理进度由 #69 接入。

## U03 · 界面与回归

- `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/folder-preferences.integration.test.ts ./tests/contracts/memory.unit.test.ts ./tests/desktop/openviking-host.integration.test.ts ./tests/core/application/openviking-agentsession.integration.test.ts ./tests/core/memory/openviking-repository.integration.test.ts ./tests/workspace/private-folders.integration.test.ts` 共 71 项通过、671 个断言。类型检查通过。覆盖本机 Host、当前 AgentSession 的受控模型请求与历史、旧 OpenViking 身份与原操作恢复。
- 构建桌面后执行 `node node_modules/@playwright/test/cli.js test tests/desktop/openviking-setup.e2e.test.ts --grep "original chat input" --workers=1`。真实 Electron 按原聊天输入查询授权记录，1 项通过。
- Chrome 经 createWebApi 使用测试登录和 CSRF。初次选择器同时匹配提示和按钮，改按按钮角色定位。1440、1024、390 像素下从确认到可召回耗时分别为 56、23、35 毫秒。首个样本含受控丢回包和核对原键。三次均只有一条记录，暂停后为零，恢复后为一，遗忘后为零。旧版没有同端口，未声称性能提升。
- 新的 Native 输入在注入前的快照处断言。策略切换使用测试回调，正式策略和实际模型接入由 #68 联验。桌面偏好端口需宿主提供，未将既有 OpenViking 测试计作 Native 全链路。手机为触控视口，未验实体手机和 Figma。浏览器、服务器和副本均已关闭。

回退时撤下组件与路由，保留旧绑定与待查操作。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
