# FM-081 · 正式页面与同源 API

[#223](https://github.com/ChaoDiDiaoAA/Flowmate/issues/223) · W11 · b9806ea · Windows，Node 24.23.0，Bun 1.4.5。范围仅为页面分派、API 接线、开发代理和异常隔离。正式页面使用 Vite 构建产物。身份为隔离主体，下游业务响应由受控适配器提供。

## U01 · 启动方式和基线

在仓库根目录执行 `bun --no-env-file run --cwd apps/web build`，再运行 `bun --no-env-file run apps/web-api/src/server.ts`。打开进程打印的回环 URL。未注入可信服务时返回不可用状态，不发放身份。宿主从 [server.ts](../../../../../apps/web-api/src/server.ts) 调用 startWebServer，传入 source、audit、operations、business、workspace、approvals。默认仅在 127.0.0.1 分配端口，退出时调用 stop(true)。

开发时先指定前端的完整来源，如 `http://127.0.0.1:5173`。在宿主传 frontendOrigin，或将独立监听进程的 FLOWMATE_WEB_ORIGIN 设为该值。在 Vite 所在终端将 FLOWMATE_WEB_API_PORT 设为后端实际端口，随后运行 `bun --no-env-file run --cwd apps/web dev --host 127.0.0.1 --port 5173 --strictPort`。端口被占用时先选定另一组空闲端口，按相同顺序配置。只在进程内设置，不能把身份或密钥放进前端变量。独立监听只提供无授权基线，业务联调必须有宿主适配器。

原始导航回归 2 项通过。main 单独启动 Vite，三条页面路径及 /api/v1/me 均返回 200 HTML。候选未配置上游时页面仍为 HTML，身份请求九次均为 503 JSON。独立监听缺身份源时同样拒绝。错误端口返回 HTML、断线、恢复三种情况以真实 Node Vite 代理和回环服务复验。

## U02 · TC-01～04

正式构建通过实际 HTTP 监听与 Chrome 加载。按端新建独立浏览器上下文，注入仅本机测试使用的会话 Cookie，刷新三次后撤销 membership，再逐端复测三次。检查页面标题与业务空态、身份及业务 JSON 和实际处理器。每组毫秒值依次为三次原值（中位 / 最大）。基线测到身份响应，候选测到业务内容可见，两个终点不能直接比较性能收益。

| 页面与下游 | main 单独 Vite | 候选正式内容 | 身份请求耗时 | 失权至受限提示 |
|---|---|---|---|---|
| /b/oa → history 读工作区 claims | 1009/84/46（84/1009） | 887/825/822（825/887） | 2/1/1（1/2） | 39/38/35（38/39） |
| /c/todos → business 读 todos、works | 48/46/51（48/51） | 112/42/42（42/112） | 1/1/1（1/1） | 39/36/36（36/39） |
| /mobile/workspace → business 读 folders | 48/45/44（45/48） | 97/41/39（41/97） | 1/1/1（1/1） | 39/37/37（37/39） |

9 次授权响应均进入正确处理器。9 次失权均 401 JSON，下游调用为零。原件交接仍由 workspace 处理。缺少 OA 装配、未知核验地址、错误工作区均返回 404，跨域和错误 CSRF 为 403。正常请求只触发一条目标路由。通用操作与 OA 操作分别查回。未连接任何外部平台。

首次探查对 503 等待响应流关闭而挂起，已关闭自有浏览器并改用受限提示断言。首次添加测试 Cookie 的来源不符合浏览器要求，已在隔离上下文按 Secure 来源配置。首轮类型检查提示代理升级请求可能没有响应对象，已明确拒绝。复核时收窄了未知核验地址的分派并新增反例。最终类型与构建通过。

```powershell
bun --no-env-file run typecheck
bun --no-env-file run --cwd apps/web build
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/same-origin-api.integration.test.ts ./tests/contracts/command-receipts.integration.test.ts ./tests/contracts/authenticated-membership.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/web/work-handoff.integration.test.ts ./tests/verification/surface-contracts.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts
```

定向结果 27 项通过，346 次断言，0 失败。浏览器、临时站点、Vite 子进程均关闭，复查回环端口无残留。截图位于本机 %TEMP%/fm081-live-28596。OCR 委托审查覆盖三份产品文件，默认过滤测试，测试另查。未执行远程 CI。

公共 entry.ts 由 FM-104 接手。免登录外壳、查回与桌面桥仍由 FM-082～084 完成。G18 另验。
