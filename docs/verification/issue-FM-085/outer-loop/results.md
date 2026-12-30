# W11 · G18 外环

**Source Wave**　五份分区核对覆盖 b9806ea 到 abf87ee 与 #227 的工作区差异。聊天、研究和静态样例入口保持原有配方。Web 权限配方仍要求点击已删除的切换组织与注销入口。发票配方未区分跨端 API 交接和浏览器原键恢复。桌面审批新增确认、取消与断线状态。

**Live Pass**　[完整本地结果](../startup-gate/windows-20261228/results.md)覆盖真实桌面聊天重启、研究导出重开、发票接受导出、四端静态样例和正式服务启动。Playwright 报告 182 项通过、7 项条件跳过、0 项不稳定。独立数据库两票交接与百票恢复没有运行。三类查回以受控浏览器与隔离数据库的证据为准。产品 [PR #264](https://github.com/ChaoDiDiaoAA/Flowmate/pull/264) 合并到 9193ba1，复验 6 项隔离检查、两种 doctor 及四端 E2E 通过。

**Triage**　changed。文档漂移通过 [PR #265](https://github.com/ChaoDiDiaoAA/Flowmate/pull/265) 修订，主线 2d4846f 复跑新权限配方 16 项及产品启动 1 项，全部通过。运行号 flowmate-verify-oLlRHX，15 张截图保留在临时根外。确认监听 56713、56714、API PID 103260、桌面 PID 108308 及本次数据根均已释放。G18 通过。远程 CI 未执行。后续逐端页面接线仍按各自 Issue 验收。
