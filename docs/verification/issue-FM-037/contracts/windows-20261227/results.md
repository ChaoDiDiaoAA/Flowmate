# FM-037 按原版本审核报告并限制摘录与全文下载

[#72](https://github.com/ChaoDiDiaoAA/Flowmate/issues/72) · [计划](../../../../plans/v2.2/FM-037-PLAN.md) · 0b590b2 上的候选 · Windows · Bun 1.4.5

## U01 · 原始结论和引用

基线 14 项通过、107 个断言。使用现有语义审核和证据图，重新核对计划、保存调用、原版本、摘录权限和 UTF-16 引文。桌面取证前及导出前检查原发票可见性与解析制品 ID。缺失引文只留下仍可核对的结论。审核拒绝与部分结果分别显示。

## U02 · 审核与产物

审核动作只写一次，按机构、研究任务、报告、原计划和修订去重，原键改意图返回 409，新键旧版返回 412。只有可读全文且证据齐全的已审核报告才可下载。产物必须匹配研究、计划、报告和修订。测试更换计划后旧下载被拒绝。PDF 允许长引文换行。

## U03 · 验证范围

- `bun --no-env-file test --isolate --timeout 30000 ./tests/research/research-reports.integration.test.ts ./tests/core/research/reports.integration.test.ts ./tests/core/research/owner.integration.test.ts ./tests/core/research/semantic-review.unit.test.ts ./tests/core/research/evidence-ref.integration.test.ts ./tests/core/research/web.integration.test.ts ./tests/desktop/research-host.integration.test.ts ./tests/research/research-recovery.integration.test.ts` 共 77 项通过，477 个断言。专项补测计划错配后 3 项、28 个断言通过。修正测试文件的字节数组类型，类型检查通过。
- 桌面构建及 research.e2e.test.ts 4 项通过。真实 Electron 验证 PDF 页数至少 2、引用目标、已存在文件保护、历史重开不重放。Host 中断恢复和受控语义复核通过。
- Chrome 1440、1024、390 像素。使用 createWebApi、SQLite 审核回执、受控报告与原件。财务端核对 339 元和税额 39 元。模拟成功回包丢失后复用原键，版本只增至 2。个人摘录无第三条内部备注和下载入口。撤下第二条证据后显示部分结果，引用 1 仍可核对，退出授权后清空。两次引文定位用时分别为 30/32、31/30、10/29 毫秒。没有旧版对照，未确认性能改善。
- 关闭隔离实例。未验证正式 Web 产物库、生产接线、Figma 或实体手机。回退保留原证据与审核回执，只撤下相应适配与展示。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
