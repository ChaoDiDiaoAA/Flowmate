# FM-031 按原版本回放回答并复验历史引用

[#66](https://github.com/ChaoDiDiaoAA/Flowmate/issues/66) · [计划](../../../../plans/v2.2/FM-031-PLAN.md) · edda687 上的候选 · Windows · Bun 1.4.5

## U01 · 公开回答

主线历史基线 40 项通过，926 个断言。历史树预览剔除 thinking。原生历史和内部字节游标协议保持兼容，桌面详情沿用正文白名单。Web 仅传公开消息、表格、步骤、脱敏工具名和获准引用，工具输入输出为空。当前版本与原件标识、页号或范围不符时不能打开。旧回答缺少逐格来源时隐藏混合正文，保留其他有效来源的独立入口。

## U02 · 读取与撤权

Chrome 通过 createWebApi 与只读 SQLite 隔离副本联调。测试在副本中保存 420 条消息和当前显示配置，改名并将当前模型从 model-a 改成 model-b，关闭后再以只读方式重开。浏览器看到原表格 226.00、原模型 model-a、56 Token、0 毫秒。首次展开得到原件 101、v1、第 1 页、区间 2–14。撤销授权后重开，列表清空。刷新后失效引用和正文不可用。多来源试验将可读区间缩至 13，引用 1 被拒绝，截止于 12 的引用 2 可读。不同用户和角色变化后的旧游标被拒绝。三个视口各读 21 页，展开、撤权重试和刷新各一次，合计 72 次读取，没有模型入口或写请求。

## U03 · 桌面与回归

- Windows Electron 实际构建，执行 `node node_modules/@playwright/test/cli.js test tests/desktop/history.e2e.test.ts tests/desktop/compaction.e2e.test.ts --workers=1`。18 项通过。包括真实 SDK 手动整理、阈值整理、溢出、取消、会话切换、分支提交、Host 退出恢复和 UTF-8 分页。原运行元数据按选中会话与运行核对，父会话通过原来源入口追溯。
- `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/message-replay.integration.test.ts ./tests/core/memory/history.integration.test.ts ./tests/core/memory/fork.integration.test.ts ./tests/runtime-pi/messages.unit.test.ts ./tests/desktop/history-state.unit.test.ts ./tests/core/context/selection.unit.test.ts ./tests/workspace/bound-assistant.integration.test.ts` 初轮 126 项通过。多来源夹具的数组推断为 never，改成具名保存副本后重跑专项与类型检查。专项 2 项、34 个断言通过。仅使用合成身份与测试消息存储，未创建产品表。关闭浏览器、服务器和测试数据库。正式历史数据提供方及共享导航由协调者注册。未部署生产、未使用实体手机或 Figma 动态联调。

## 分页耗时

原型按整份历史读取，最终端口仅请求当前页加一行或指定消息。每个视口在第一页就绪后连续翻页 20 次。从按键到目标记录进入 DOM，单位毫秒。仅记录候选分布，旧版缺少等价端点，性能对照待核验。

| 宽度 | 样本 | 中位数 | p95 |
|---|---|---|---|
| 1440 | 94, 82, 82, 8, 8, 10, 30, 29, 30, 10, 8, 30, 31, 10, 30, 11, 31, 12, 32, 32 | 30 | 82 |
| 1024 | 30, 29, 30, 8, 9, 30, 13, 30, 30, 10, 30, 33, 30, 33, 29, 32, 31, 11, 32, 10 | 30 | 33 |
| 390 | 29, 28, 28, 9, 8, 9, 9, 30, 29, 30, 29, 29, 31, 9, 30, 30, 31, 33, 31, 29 | 29 | 31 |

回滚时移除读取适配与展示，保留原消息、原件和既有会话分支。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
