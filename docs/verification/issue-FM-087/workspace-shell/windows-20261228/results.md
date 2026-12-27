# FM-087 · #229 · 分栏与焦点

基线 a1b1814。Windows、Bun 1.4.5、Chrome 159、Electron 44。保留 fitPanels 宽度契约及桌面的已存栏宽。对照 Figma DT-08 31:218、B-04 24:94、C-01 25:37、M-01 24:50。阅读四个节点的设计数据与截图。只涉及共享布局、选中行为及已过滤的导航菜单。

[分栏](U01/FM-087-TC-01/results.md) · [主线重排](U01/FM-087-TC-03/results.md) · [候选重排](U02/FM-087-TC-03/results.md) · [键盘与遮罩](U02/FM-087-TC-02/results.md) · [清理](U02/FM-087-TC-04/results.md)

| 路径 | 1440×930 | 320×930 |
|---|---|---|
| b | [宽屏](U02/FM-087-TC-01/b1440.png) | [窄屏](U02/FM-087-TC-01/b320.png) |
| c | [宽屏](U02/FM-087-TC-01/c1440.png) | [窄屏](U02/FM-087-TC-01/c320.png) |
| mobile | [宽屏](U02/FM-087-TC-01/mobile1440.png) | [窄屏](U02/FM-087-TC-01/mobile320.png) |

以上为已构建的 Web，覆盖 /account → /oa → 后退。B、C 的宽屏使用 PanelFrame。正式 Web 当前在窄屏切至单独的移动外壳。新 EntryMenu 通过受控组件验收，交给 FM-104 统一注册。桌面 doctor 只验运行和静态站，未声称桌面业务页面或实体手机已交付。

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/workspace-shell.integration.test.ts ./tests/contracts/shared-layout.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts
bun --no-env-file run build:desktop
bun --no-env-file run --cwd apps/web build
node --import tsx scripts/verification/doctor.ts desktop
```

类型、构建、12 项测试及 135 个断言通过。OCR delegate 84 项，审查 4 项产品差异，跳过 79 份在先文档和默认排除的 1 项测试，覆盖 4.76%。另读测试、调用方与样式。已增量复核窄屏焦点和标签修订。完整工程检查归 G19，远程 CI 未执行。
