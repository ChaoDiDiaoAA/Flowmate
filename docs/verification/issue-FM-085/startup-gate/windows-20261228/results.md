# FM-085 · #227 · W11 四端启动与服务隔离

以 abf87ee 为基线，在 Windows 的真实 Electron 和 Chrome 上验证。API 使用产品的 Bun 监听、身份处理器及同源分派，注入隔离身份源和空业务集合。移动端为 Chrome 390×900 视口。验证范围是启动、访问和撤权，未执行真实企业业务或实体手机验收。

## 实机路径

| 终端 | 首屏 | 授权路径 | 失权后 |
|---|---|---|---|
| 桌面 | [本地工作区](U02/FM-085-TC-01/desktop-start.png) | [快捷指令 → OA 审批](U02/FM-085-TC-01/desktop-allowed.png) | [关闭台账并禁用入口](U02/FM-085-TC-01/desktop-revoked.png) |
| B | [工作台](U02/FM-085-TC-01/b-start.png) | [/b/oa](U02/FM-085-TC-01/b-allowed.png) | [工作区访问受限](U02/FM-085-TC-01/b-revoked.png) |
| C | [我的待办](U02/FM-085-TC-01/c-start.png) | [/c/todos](U02/FM-085-TC-01/c-allowed.png) | [工作区访问受限](U02/FM-085-TC-01/c-revoked.png) |
| 手机 | [我的待办](U02/FM-085-TC-01/mobile-start.png) | [/mobile/workspace](U02/FM-085-TC-01/mobile-allowed.png) | [工作区访问受限](U02/FM-085-TC-01/mobile-revoked.png) |

[身份判定](U01/FM-085-TC-01/doctor.md) · [错误响应](U02/FM-085-TC-02/faults.md) · [基线](U01/FM-085-TC-03/baseline.md) · [三轮实测](U02/FM-085-TC-03/performance.md) · [清理](U02/FM-085-TC-04/cleanup.md)

启动时检查桌面数据根、getState、readWorkspace 与 approvalQuery。通过原服务注销每个隔离会话。桌面刷新后拒绝旧 scope，Web 收到身份变化事件后清空正文并复查。四端无登录入口。未测试无通知时后台主动推送撤权。受控集成不代表四端页面已全部交付。

## 检查入口

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts
bun --no-env-file run typecheck
bun --no-env-file run build:desktop
node --import tsx scripts/verification/doctor.ts static
node --import tsx scripts/verification/doctor.ts desktop
bun --no-env-file run --cwd apps/web build
node node_modules/@playwright/test/cli.js test tests/journeys/authorized-startup.e2e.test.ts --workers=1 --reporter=list
bun --no-env-file run test
```

定向重跑使用独立 --output 目录。完整套件返回 0，覆盖本地 2 组单元、7 组集成和 2 组桌面冒烟所对应的用例。未另行触发远程 CI。

| 层 | 通过 | 条件跳过 | 失败 | 耗时 ms |
|---|---:|---:|---:|---:|
| 单元 | 1704 | 3 | 0 | 100639 |
| 集成 | 3227 | 84 | 0 | 2679670 |
| E2E | 182 | 7 | 0 | 1296570 |
| 总计 | 5113 | 94 | 0 | 4076879 |

Playwright 报告无不稳定重试。跳过项包括独立数据库批次交接、百票恢复、设备桥和安装路径。日志中的 controlled failure 是自检子进程的预期失败。原始日志在 %TEMP%/flowmate-w11-fm085-all.log 和 %TEMP%/flowmate-e2e-8QYQAV/report.json。

OCR 委托工作区预览共 81 项。规则选中 verification-environment.ts 一项，覆盖 1.23%。跳过 78 项前置资料与 2 个默认过滤的测试。另行逐项读取了两个测试、相关服务、启动脚本和验证入口。未发现未解决的阻断问题。
