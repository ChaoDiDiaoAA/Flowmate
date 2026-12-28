# FM-096 · [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238) · 桌面端十四个入口

Windows，Bun 1.4.5，基线 6dc4409。Electron 使用隔离用户目录和受控服务。原型采用 [Figma 桌面文件](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45) 的业务语义，布局对照静态包。正式产品保留本机模型、授权和空状态。没有引入演示账号、模拟审批按钮或登录设置。

| 验收 | 实测记录 |
|---|---|
| TC-01 | [配置与版本](U01/FM-096-TC-01/results.md) · [十四入口](U02/FM-096-TC-01/results.md) |
| TC-02 | [旧版本、撤权、停止和恢复](U02/FM-096-TC-02/results.md) |
| TC-03 | [主线](U01/FM-096-TC-03/results.md) · [候选](U02/FM-096-TC-03/results.md) |
| TC-04 | [Windows 集成、外环与复测](U02/FM-096-TC-04/results.md) |

门禁按分项复测记录判断。未执行远程 CI。未核实全部 Figma 网页原型点击、生产模型质量、付费连接和实体手机，不能据此宣称四端逐像素一致。
