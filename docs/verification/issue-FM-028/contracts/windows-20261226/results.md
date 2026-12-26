# FM-028 · 私有目录归属与改名

[Issue #63](https://github.com/ChaoDiDiaoAA/Flowmate/issues/63) · [计划](../../../../plans/v2.2/FM-028-PLAN.md) · b567371 · 2026-12-26

## U01 · TC-01、02、05 至 08、17、22、24

先核对 FM-011 的迁移职责和 FM-009 的共享路由边界。由协调者在原迁移演练内补入目录展示 ID、名称、修订和本人请求回执。沿用复合外键。没有另占迁移序号或改正式清单。原副本的未命名绑定不推断名称，保留原会话与原归属。新建时 NFKC 规范化并去首尾空白，同组织同用户重复返回 409，空白及 33 字返回 422。异主同名独立成功。改名 ID 不变，旧修订 412。按新修订能找到原内部目录键，旧版及他人读取均为空。

## U02 · TC-03、09 至 16、18 至 20、23

初测 POST 返回 404。原身份路由接管所有 me 子路径。协调者只将 folders 分发给业务路由，保留原 Cookie、同源、防伪、成员资格核对。对两个组织和两位用户交叉创建同名目录，测试身份均有财务权限，跨主体改名仍为 404。给本人目录绑定测试会话后计数为 1，另一人仍为 0。不可读记忆计数未返回。撤销资格后接口返回 401。浏览器清除测试会话并恢复页面，原目录卡片与未提交名称均已清空。

## U03 · TC-04、21

真实 Web 构建、受控身份源、本机 HTTP 与 SQLite 迁移副本。Electron 隔离窗口装配桌面组件，通过同一受控端口操作。五个窗口各切换 20 次，列表附加请求均为 0。旧草稿、原输入框焦点没有跟随目录。横向溢出 0。手机进入我的待办再返回，两种尺寸都恢复原目录。首轮定位误用“待办”，核实实际按钮为“我的待办”后复验。复用原团队账本，未写入团队业务表。

| 窗口 | 前 | 后 |
|---|---|---|
| desktop-1280 | [操作前](desktop-1280-before.png) | [操作后](desktop-1280-after.png) |
| b-1440 | [操作前](b-1440-before.png) | [操作后](b-1440-after.png) |
| c-1280 | [操作前](c-1280-before.png) | [操作后](c-1280-after.png) |
| mobile-390 | [操作前](mobile-390-before.png) | [操作后](mobile-390-after.png) |
| mobile-360 | [操作前](mobile-360-before.png) | [操作后](mobile-360-after.png) |

## 耗时与复验

列表请求含认证和 SQLite 计数。前三次、一次预热、20 次热读，单位毫秒。

0.198、0.192、0.212、0.218、0.164、0.247、0.273、0.189、0.187、0.17、0.161、0.184、0.195、0.18、0.219、0.197、0.235、0.222、0.217、0.2、0.19、0.163、0.144、0.152。

热读中位 0.1895，p95 为 0.247。无跨主体命中。原主线目录请求被身份路由拒绝，未作提速承诺。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/core/workspace/owner.integration.test.ts ./tests/contracts/historical-ownership.integration.test.ts ./tests/contracts/authenticated-membership.integration.test.ts ./tests/workspace/private-folders.integration.test.ts
bun --no-env-file run typecheck
bun --no-env-file run build:desktop
bun --no-env-file run --cwd apps/web build
```

基线 15 项通过。最终 16 项通过、208 条断言。类型、桌面和 Vite 构建通过。临时进程、数据库副本及编译目录已清理。未运行远程 CI。

已对照[静态站](https://flowmate.yycai.top/b/)的私有目录交互。Figma 节点因额度限制待验。手机为 Chrome 触控视口。桌面使用独立 Electron 窗口，正式主进程注入、正式用户库迁移和企业登录留在集成门禁。
