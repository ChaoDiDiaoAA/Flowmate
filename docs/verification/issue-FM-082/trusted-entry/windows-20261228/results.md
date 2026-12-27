# FM-082 · #224 · 可信主体与无登录入口

基线 a614074。Windows，Bun 1.4.5，Chrome 159.0.8154.113。正式 Vite 产物由 startWebServer 在 127.0.0.1:55429 提供。服务端使用隔离成员与审批适配器，无真实企业数据。桌面桥和四端汇合交给 #226、#227。

## 验收
- [U01 来源对照](../U01/FM-082-TC-01/observations.md)与 [U02 恢复时间](../U02/FM-082-TC-03/performance.md)。保留同源 me。过期、角色、组织与成员关系继续由服务端校验。
- [入口与偏好](../U02/FM-082-TC-01/observations.md)、[双标签撤权](../U02/FM-082-TC-02/observations.md)、[恢复](../U02/FM-082-TC-04/observations.md)。
- 本机运行 `bun --no-env-file run typecheck`、`bun --no-env-file run --cwd apps/web build` 和下列定向测试，退出码均为 0。17 项通过，222 个断言，无跳过。测试夹具的独立 Vite 构建有临时输出目录和包体提示，正式构建入口 450.17 kB。
```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts ./tests/web/route-coverage.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts ./tests/contracts/authenticated-membership.integration.test.ts ./tests/contracts/same-origin-api.integration.test.ts
```

OCR delegate 工作区 81 项，核对 2 项产品差异，排除 77 份在先文档和 2 项测试。另读两项测试、Workspace、身份处理器、成员解析和调用方。未发现遗留阻断问题。协调员串行迁移既有身份契约测试接缝，未改服务端契约。完整工程测试与外环归 G18，未运行远程 CI。
