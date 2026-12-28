# FM-088 · #230 · 原目录、会话和历史来源

Windows，Bun 1.4.5，Chrome 159。正式构建由产品 Web 服务提供，同源业务适配器提供同名目录和可控的断流。开关目录与草稿不会发起推理。只读核对 Figma DT-08 31:236、B-07 24:197、C-06 25:180 和 M-08 24:191。当前交付共享状态隔离、查回及权限分支。各业务页的完整视觉接线仍由分端 Issue 承接。

- [同名目录与事件](U01/FM-088-TC-01/results.md)
- [撤权、延迟回包与分支](U02/FM-088-TC-02/results.md)
- [主线样本](U01/FM-088-TC-03/baseline.md)及[候选复测](U02/FM-088-TC-03/performance.md)
- [恢复与清理](U02/FM-088-TC-04/results.md)

```powershell
bun --no-env-file run typecheck
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/session-view.integration.test.ts ./tests/workspace/bound-assistant.integration.test.ts ./tests/workspace/private-folders.integration.test.ts ./tests/workspace/session-navigation.integration.test.ts ./tests/workspace/message-replay.integration.test.ts ./tests/workspace/folder-removal.integration.test.ts ./tests/workspace/folder-preferences.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts
bun --no-env-file run --cwd apps/web build
```

三步退出码均为 0。21 项通过，437 个断言，无跳过。OCR delegate 共 86 项，审查 6 项产品变更，排除 79 份在先文档和 1 项默认过滤的测试，覆盖 6.98%。另行核对测试、授权与调用路径。偏好失权时仍有来源标识的问题已修复并增量复验。完整工程检查由 G19 汇合，未执行远程 CI。
