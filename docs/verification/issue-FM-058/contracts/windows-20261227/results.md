# FM-058 按原资源版本和服务端确认偏移续传

[#93](https://github.com/ChaoDiDiaoAA/Flowmate/issues/93) · [计划](../../../../plans/v2.2/FM-058-PLAN.md) · 7f535ae 上的候选 · Windows · Bun 1.4.5

## 断开位置和写入结果

- U01、TC-01/02/07/10–14。相邻材料上传基线通过 1 项、39 条断言。合成 Prompt 和 Skill 使用固定工作区、上传 ID、资源 ID、版本与原清单。错误偏移、路径越界、清单外文件、相同位置不同内容、跨工作区、切换原版本和授权失效均被拒。未收到最后一段时不产生发布文件。完成后的文件若被改写，原操作不能补写或覆盖。
- U02、TC-03–05/08/09/15。经桌面桥丢弃第一个大分块和最终发布的响应。修复前第一次续传重复发送 25 字节正文和 262144 字节附件。服务端去重避免了重复落库，但没有减少网络传输。协调者在共享桌面发送入口接入按文件确认位置，自第 262144 字节继续附件，只补 1 字节。原终态丢失后再次恢复，追加字节数为 0。结束操作返回原版本回执。
- 独立 Electron 窗口连接实际上传器、受控桥和隔离存储。回车续传前显示 262169 / 262170。丢失结束响应后禁止直接续写。点击核对后按原上传号确认完成，隐藏续传按钮。5 条断言通过，截图留在本机 test-results/fm058/published.png。

## 传输对照

同一合成样本两处丢包，旧版入口取自主线 7f535ae，新旧各 3 次冷测、预热 1 次和热测 20 次。原正文与附件合计 262170 字节。对照整个恢复过程，额外正文和附件字节从每次 524339 降为 0。重放结束不重写分块。内存取分块处理期间观测到的 Bun 进程 RSS 最大值，含测试进程和共享运行时，不等于单文件堆占用。

| 入口 | 冷测 MiB | 预热 | 热中位数 | p95 | 热样本 MiB |
|---|---|---|---|---|---|
| 从头发送 | 197.8,196.6,199.7 | 199.4 | 213.8 | 229.1 | 206.3,205.9,209.2,205.8,212.8,213.3,213.2,214.3,218.2,222.4,223.4,223.5,225.4,229,228.3,229.1,235.7,189.7,183,180.8 |
| 按确认位置发送 | 192.7,196.2,195.3 | 181 | 184.35 | 190.1 | 179,182.2,179.4,177,178.6,176.6,179,178,182.3,185.7,188.7,184.4,184.8,184.3,187.6,190,189.4,193.4,190.1,187.5 |

## 验证与边界

- `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/cloud-material-upload.integration.test.ts ./tests/core/application/cloud-resource-upload.integration.test.ts ./tests/core/resources/flat-prompt.integration.test.ts ./tests/core/application/personal-admission.integration.test.ts` 通过 70 项、537 条断言。Windows 跳过的 6 条 Unix 套接字测试单独在断网 Linux 容器补验，6 项、30 条断言通过。类型检查通过。
- 隔离 PG 角色使用 FM_TEST_DB、FM_TEST_PASS、FM_TEST_MIGRATOR。运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/pa-resource-transfer.integration.test.ts`，Windows 和 Linux 分别通过 2 项、51 条断言。Docker 基于本机 desktop-linux 和 Bun 1.4.5，容器用 --rm，测试库和角色已删除。未给正式库执行迁移。
- 桌面原协议与 PostgreSQL 适配分别验证。宿主需绑定授权目录、依赖检查和工作区。未将独立窗口视作正式导航联调，未验证生产远程主机、真实企业资源或 Figma 节点。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
