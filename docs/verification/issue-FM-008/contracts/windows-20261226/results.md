# FM-008 身份接入与撤权

[Issue #43](https://github.com/ChaoDiDiaoAA/Flowmate/issues/43) · [实施计划](../../../../plans/v2.2/FM-008-PLAN.md) · 基线 58b93d0 · Windows、Bun 1.4.5、Chrome 159 · 2026-12-26

## 联调边界

入口使用 FM-004 的同进程方案。FM-009 注册 createIdentityHandler 时必须传入可信 origin、脱敏审计和经授权的 IdentitySource。正式提供方负责一次性授权、过期、成员资格、原子轮换和吊销。回调开始时由提供方绑定 __Host-flowmate-state，客户端只在内存中传递授权。未配置来源时受限请求返回 503。没有创建账号平台、使用 OA 凭据或决定企业组织政策。

本轮只在测试中使用两组独立的合成身份，测试授权 30 秒，会话 60 秒。真实 Chrome 与回环 HTTP 服务验证产品投影、Cookie 行为、权限拒绝和界面。未配置企业登录源，不将受控测试当作企业 SSO 或生产 HTTPS 验收。对照 [OWASP 会话管理](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) 和[跨站请求防护](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)核对轮换、来源和防伪凭据。

## 实测与交接

- U01 · TC-01、02、08、11、12、21。先运行现有契约单测。新增入口只从 Cookie 和服务端记录解析主体，不读取页面提交的用户或角色。两个不同主体进入同一组织时保持独立。显示名不参与判断。非回环明文地址在配置阶段被拒绝。
- U02 · TC-03、13 至 20、22。登录成功只返回有效期。过期授权、回调状态替换、重放和注入主体字段被拒绝。可选组织按当前用户分页。超界、重复 limit 和越权组织不能通过。组织切换并发双请求得到 200 和 401，旧会话不可用。注销两次均清理 Cookie 并返回 204，旧请求无法再读取成员。审计只接收操作、状态和追踪编号。
- U03 · TC-04 至 06、09、10、23。两个独立浏览器上下文分别打开 B 端和手机入口，财务账号另开一页。更换组织后两页同时拒绝旧地址，可回 C 端。撤销手机成员后重新查询，原设置清空。成员列表查询期间撤权返回 401，不输出组织字段。注销后另一标签页也退出，后退不恢复团队页面。打开会话、切换和注销均未执行财务写入。
- 初次试验浏览器拒绝注入状态 Cookie，改为由临时回调入口下发 Secure、HttpOnly Cookie。对话框与同名触发按钮分开定位。多页验证使用显式浏览器上下文。已有网页入口只接收控制组件和会话变更通知。

## TC-07 计时

测量本机回环授权兑换与跨组织切换，从发出 HTTP 请求到读完响应体。三次新建测试源、一次预热及 20 次热操作，单位毫秒。每次切换都复查旧会话，24 次均拒绝，泄露主体字段 0。无既有企业入口对照，不外推生产耗时。

| 操作 | 热中位数 | p95 | 原始数据 |
| --- | --- | --- | --- |
| 授权兑换 | 0.1180 | 0.215 | 3.639 0.157 0.22 0.202 0.242 0.169 0.132 0.133 0.11 0.097 0.091 0.098 0.101 0.081 0.126 0.097 0.209 0.215 0.189 0.123 0.108 0.106 0.135 0.113 |
| 组织切换 | 0.1165 | 0.288 | 0.534 0.299 0.28 0.204 0.288 0.201 0.164 0.119 0.169 0.102 0.111 0.108 0.104 0.104 0.116 0.164 0.319 0.198 0.105 0.117 0.183 0.107 0.116 0.097 |

## 复现

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/authenticated-membership.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/contracts.unit.test.ts ./tests/web/web-navigation.integration.test.ts
bun --no-env-file run typecheck
bun --no-env-file run --cwd apps/web build
```

专项 5 项、57 条断言通过。既有契约和导航回归 6 项、27 条断言通过。仅保留脱敏结果。测试回环服务、临时构建、浏览器和合成会话随测试清理。远程 CI 未执行。Figma 动态对照未验。
