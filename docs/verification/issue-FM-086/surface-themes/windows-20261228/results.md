# FM-086 · #228 · 主次操作与主题

Windows，Bun 1.4.5，Chrome 159 与 Electron 44。以 2d4846f 为基线。组件范围内保持原有 ConfirmAction 导出，沿用系统主题，也可显式传入 theme 和 surface。主次操作分别覆盖两种主题与五种状态。没有新增 UI 依赖。

| 终端 | Figma 主操作 / 次操作 | 运行时截图 |
|---|---|---|
| desktop | [30:65](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=30-65) / [30:86](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=30-86) | [浅色](U02/FM-086-TC-01/desktop-light.png) · [深色](U02/FM-086-TC-01/desktop-dark.png) |
| b | [23:65](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=23-65) / [23:86](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=23-86) | [浅色](U02/FM-086-TC-01/b-light.png) · [深色](U02/FM-086-TC-01/b-dark.png) |
| c | [24:57](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=24-57) / [24:78](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=24-78) | [浅色](U02/FM-086-TC-01/c-light.png) · [深色](U02/FM-086-TC-01/c-dark.png) |
| mobile | [23:68](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=23-68) / [23:89](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=23-89) | [浅色](U02/FM-086-TC-01/mobile-light.png) · [深色](U02/FM-086-TC-01/mobile-dark.png) |

只读取得八个组件集的设计上下文和参考截图。Figma 网页端核对桌面主操作节点，其他节点经官方插件核对。每端 2 组 × 10 变体，合计 80 个状态。每组顺序为默认、悬停位置、选中、禁用、加载。鼠标一次只能悬停一个按钮，主次分别断言，截图停在主按钮。

[主题取值](U01/FM-086-TC-01/results.md) · [主线基线](U01/FM-086-TC-03/results.md) · [重复输入](U02/FM-086-TC-02/results.md) · [候选性能](U02/FM-086-TC-03/results.md) · [恢复和限制](U02/FM-086-TC-04/results.md)

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/verification/theme-controls.integration.test.ts ./tests/contracts/shared-layout.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts
bun --no-env-file run build:desktop
bun --no-env-file run --cwd apps/web build
```

类型、构建、原有共享布局与本次定向检查通过。最终 12 项、400 个断言、无跳过。OCR delegate 工作区 82 项，审查 2 个产品文件，跳过 79 项在先文档和 1 项默认排除的测试，覆盖 2.44%。另读测试、调用方和导出。加载态问题已修复并增量复审。未执行远程 CI。G19 集成和外环由 #232 承接。
