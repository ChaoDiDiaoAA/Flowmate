# FM-025 只读展示原设备审批并验证单次授权

[#60](https://github.com/ChaoDiDiaoAA/Flowmate/issues/60) · [计划](../../../../plans/v2.2/FM-025-PLAN.md) · 06323b2 上的候选 · Windows · Bun 1.4.5

## 单次审批与只读状态

- U01、TC-01/02/05/06/08/30。基线 `bun --no-env-file test --isolate --timeout 30000 ./tests/service/desktop-routing.unit.test.ts` 通过 2 项、10 条断言。仅原连接领取，其他设备应答失败。复用桌面窗口、网页标签及原尝试校验。旧目标、跨源、换连接和过期请求拒绝执行。以提案对应的原工具调用关联票、阶段与尝试，页面只返回动作编号、尝试编号、种类及审批状态。
- U02、TC-03/09/13–24/31。Windows Electron、KimiCU 和合成窗口实测。批准前金额为 0.00，明确同意后变为 113.00。隔离网页的实际 WebBridge 读取一次，网页内模拟指令没有触发桌面调用。拒绝、撤销、过期、重复领取和未知结果分别由存储及运行时回归核实。同键批准重放返回原决定，状态查询不会派发。
- U03、TC-04/10–12/32。真实 SQLite 提案经只读路由和独立组件在 Chrome 1440×900、1280×800、390×844、360×800 下显示。审批前仅刷新，桌面仓储确认后刷新显示已批准，撤权即清空。14 条断言通过，截图在本机 `test-results/fm025/`。另测键盘、触控翻页和恢复网络，12 次正常读取、0 次写入。非财务或 POST 返回 404，非法游标、越界数量返回 422。未返回窗口名、网址、输入文本、设备凭据。已批准仅表示审批结果，实际执行结果仍需在原桌面核对。
- TC-25–29。Electron 工作区重连和 IPC 身份实测使用受控服务。真实 Durable 尝试中，离线未派发，恢复连接后未自动派发，错误窗口重绑失败。确认原窗口后仍未派发，用户显式恢复后一次派发。Linux 实测桥进程退出后服务继续处理，错误命令和未授权连接被拒绝。分别覆盖连接、恢复和进程退出，未对在用的业务设备断电。

## 性能对照

复用同一 SQLite 工具夹具。测一次审批和同键重放，候选在前后各查一次状态。每组新进程三轮，随后预热一轮和热路径 20 次。单位 ms，不含人工等待或公网开销。重复派发为零。

| 入口 | 三轮 | 预热 | 热中位数 | p95 | 热样本 |
|---|---|---|---|---|---|
| 直接审批 | 4,3.13,5.23 | 2.71 | 2.24 | 2.86 | 2.33,2.04,2.86,2.74,3.19,2.56,2.27,2.35,2.13,1.77,2.14,2.13,2.04,2.21,1.74,1.83,1.78,2.28,2.32,2.44 |
| 另查状态 | 5.77,5.29,5.11 | 4.67 | 3.195 | 3.63 | 3.22,3.17,2.83,3.52,3.04,3.53,3.29,3.62,2.94,5.02,3.31,3.63,3.07,3.54,3.25,2.91,3.03,3.08,2.86,2.54 |

## 复验与限制

- `bun --no-env-file run typecheck` 通过。bun --no-env-file test --isolate --timeout 60000 ./tests/service/desktop-routing.unit.test.ts ./tests/core/application/personal-approval-wait.integration.test.ts ./tests/core/application/personal-browser-flow.integration.test.ts ./tests/core/application/personal-desktop-rebind.integration.test.ts ./tests/core/application/cloud-desktop-relay.integration.test.ts ./tests/core/application/cloud-desktop-bridge.integration.test.ts ./tests/core/application/cloud-desktop-gateway.integration.test.ts ./tests/core/application/cloud-desktop-review.integration.test.ts ./tests/core/storage/invoice-work-desktop.integration.test.ts ./tests/core/storage/invoice-work-browser.integration.test.ts ./tests/desktop/personal-browser-actions.unit.test.ts ./tests/desktop/personal-desktop-actions.unit.test.ts ./tests/desktop/cloud-desktop-controller.unit.test.ts ./tests/desktop/kimi-webbridge.unit.test.ts ./tests/finance/device-approvals.integration.test.ts 通过 98 项、934 条断言。Windows 跳过 4 项 Linux 套接字和进程测试。使用 Bun 1.4.5 构建两份桥接及网关测试与所需进程入口，在断网 Linux 容器中通过 17 项、60 条断言，含上述 4 项。
- desktop doctor 与 Playwright 串行运行 `tests/desktop/personal-agent.e2e.test.ts` 和 `tests/desktop/cloud-desktop.e2e.test.ts` 中关联的 6 条路径。初次缺少路径跳过两项，显式指定安装目录后，设备桥 2.0.32 未连接扩展导致两项失败。隔离目录的官方 WebBridge 2.0.45 和已有 2.0.45 扩展在独立 Edge 配置中通过启动和读取两项。另四项为 KimiCU 启动、受控输入、工作区重连和 IPC 身份。系统 Chrome 隔离配置没有加载扩展。合并后改用独立 Chrome for Testing 和匹配的扩展，两项通过，用时 14.8 秒。测试守护进程已退出。
- 手机为触控视口。财务状态接口和界面在独占边界内独立挂载，正式导航与跨端验收交公共入口协调者。未使用生产业务窗口。Figma 额度受限，未做动态节点对照。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
