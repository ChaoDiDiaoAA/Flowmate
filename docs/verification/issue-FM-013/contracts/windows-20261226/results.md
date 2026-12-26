# FM-013 · 接收票据与绑定版本

[Issue #48](https://github.com/ChaoDiDiaoAA/Flowmate/issues/48) · [计划](../../../../plans/v2.2/FM-013-PLAN.md) · 1b4ad95 · 2026-12-26

## U01、U02 · TC-01 至 03、06 至 09、22 至 27、31、32、34

- 原 documents 和 cloud-material-upload 共 44 项通过。信用边界沿用 FM-012，原件与解析器输入单独复制，比较原字节、文档 ID、版本、文件名、页数和顺序。异源结果标记失败。未解析时读取已绑定页返回空。仅重试原解析任务，重试不增加原件。原 importPrepared 仍只收上游预先配对的可信输入。
- 原续传测试记录偏移 0、262144、0。接收端已确认原件 262144 字节及全部解析件，仍收到重复的前缀。修正后仅发送偏移 262144 的剩余 1 字节。已确认部分重传 0 字节。不具备原件检查能力的传输来源不能跳过前缀。真实 SQLite 和受控失联传输回归验证回执丢失、错位及重开无重复登记。
- 两个同名版本分别可查，错误版本与跨组织读取返回 404，同键换件返回 409。拒绝跨主体、跨搜索条件复用游标。移出台账后列表减少一项，原文件字节及版本查询保留。解析页读取重新验证当前授权。

## U03、U04 · TC-04、05、10 至 21、28 至 30、33

Windows Bun 1.4.5。隔离入口挂接 createWebApi、受控会话源、材料处理器及真实 SQLite。Chrome 上传合成 PDF，由本机 PyMuPDF 解析三页。有效和损坏文件在同批分别成功、失败。B 端搜索并移除成功项，C 和手机携带本人待办 71，未带待办的经办提交被拒绝。两个触控视口均先清空文件选择，新增 POST 为 0。四个宽度的横向溢出均为 0。

Electron 使用原生主进程、Preload、Host 和测试数据根。文件对话框返回受控选择。取消时为零项，再次导入同一来源后，桌面适配器查回相同版本。另跑 manual-review 和 workspace-source-race 两条端到端回归，均通过。

| 窗口 | 导入前 | 导入后 |
|---|---|---|
| desktop | [前](desktop-before.png) | [后](desktop-after.png) |
| b-1440 | [前](b-1440-before.png) | [后](b-1440-after.png) |
| c-1280 | [前](c-1280-before.png) | [后](c-1280-after.png) |
| mobile-390 | [前](mobile-390-before.png) | [后](mobile-390-after.png) |
| mobile-360 | [前](mobile-360-before.png) | [后](mobile-360-after.png) |

## 性能与限制

- 同一 Chrome 进程用 24 份同名 Markdown 测接收至登记回执，毫秒。前三次 4.7、3.1、3.2，预热 3.8。热样本 3.5、3.9、3.5、3.1、3、3.1、2.9、2.9、3.7、3.6、3、3、3.2、3.2、3.8、3.6、4.2、3.6、4.1、4.4。中位 3.5，p95 为 4.2。浏览器采样 JS 堆最大 3,904,290 字节，未计入外部解析进程。没有同构旧 Web 入口，未推断生产性能。
- 已对照[静态站](https://flowmate.yycai.top/b/)资料库、经办待办和手机版。Figma MCP 返回 Starter 调用额度限制，设计节点对照待验。手机使用 Chrome 触控视口，未调用真机摄像头。Electron 仍保留原桌面布局。
- 本项按独占范围交付组件、适配器和授权资料清单。实测入口通过隔离装配连接，正式路由、共享迁移、生产解析提供方和账号接入由集成门禁负责。没有变更共享注册入口。清理临时根及测试服务，未执行远程 CI。

## 复验

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/data/documents.integration.test.ts ./tests/core/application/cloud-material-upload.integration.test.ts ./tests/data/documents-owner.integration.test.ts ./tests/data/prepare-invoice-input.integration.test.ts ./tests/experiments/material-intake.integration.test.ts ./tests/finance/invoice-registration.integration.test.ts
bun --no-env-file run typecheck
bun --no-env-file run build:desktop
node node_modules/@playwright/test/cli.js test tests/desktop/invoice-form.e2e.test.ts --grep 'manual-review|workspace-source-race' --workers=1 --reporter=line --output=test-results/fm013-window
```

最终六文件 57 项通过，572 条断言。类型与构建通过。
