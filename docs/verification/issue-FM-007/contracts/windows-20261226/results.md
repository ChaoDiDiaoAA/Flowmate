# FM-007 桌面导航与连接切换

[Issue #42](https://github.com/ChaoDiDiaoAA/Flowmate/issues/42) · [计划](../../../../plans/v2.2/FM-007-PLAN.md) · Windows x64 · Bun 1.4.5 · 基线 bd454b4 · 2026-12-26

## U01 · TC-01、02、08、09、11、12、18

桌面真实构建在 FM-001 专属 userData 下运行。主窗口正常读取 getState 与 readWorkspace。另建隐藏且隔离的非主窗口，使用相同 Preload，两个只读请求均返回 ipc_forbidden。Renderer 取不到 Node require 和 process。未新增通道或设备权限。窗口关闭后销毁自有资源。

最初缺少 LocationPicker，专项测试导入失败。增加受控组件后，连接位置或宿主代次不匹配时旧选择返回 null。失联允许进入运行与后台及诊断。未授权的财务、经办、OA 与自托管入口保持禁用。页面切换不发送启用命令。

## U02 · TC-03、19

真实服务安装夹具覆盖离线、交接中、未安装和无效配置。离线重试不会新开本地 Host。已连接服务在关闭桌面再打开时仍只有原后台事项。断开连接后旧填表桥接请求不进入新会话。测试使用独立 Windows 后台服务，未把它当作 Docker。

## U03 · TC-04 至 07、10、13 至 17、20

- PanelFrame 共享宽度计算用于既有布局，窄屏展开保留桌面原有行为。实际拖拽、键盘、重启、主题及草稿保持由 panel-layout E2E 验证。
- Ctrl+K 打开快捷指令，Escape 返回，设置和诊断可达，侧栏只有一个工作区导航按钮。重验后读取工作区对象与原值相同。初次启动至真实宿主就绪和设置按钮可见，基线 1513、1203、1203 毫秒，候选 1482、1227、1244 毫秒。每组三次在独立应用目录启动，组内重用同一目录。
- 预热一次，工作台与运行设置交替 20 次的毫秒数为 35、40、24、26、24、23、23、27、23、22、24、21、25、22、26、24、24、21、24、22。窗口 keydown 监听器始终为 1。回收后堆从 14456588 到 15464376 字节。单轮变化不能证明泄漏或性能改善。快捷入口不注册 IPC 订阅，原 App 的订阅随窗口卸载清理。没有独立的进程内订阅总量计数。
- 打开 S82，对照本地与自托管的区别。按 PLAN 第 1 章使用离线和只读状态夹具。两端同名工作区均为 W41、S87，分别显示阶段 17 和 18。切换差旅与月末四次，位置切换 20 次。两次失联和恢复均保留 Docker 选择，失权后不显示旧内容，选回本地仍为第 17 阶段、剩余 77 秒。业务回调 0。连接代次变更关闭旧对话框。
- F16 的真实后台继续由 Windows 服务测试覆盖。W02、M04、M11 在本阶段验证只读展示和失联降级。正式 Docker 许可、容器启停、设备重连和逐项恢复由 FM-054、FM-056 承接。旧版远端业务页面仍由原模块管理。组织入口需要正式授权。未完成 Figma 动态对照。

## 复验命令

```powershell
bun --no-env-file run typecheck
bun --no-env-file run build:desktop
bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-navigation.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/panel-layout.unit.test.ts ./tests/desktop/workspace-state.unit.test.ts
node node_modules/@playwright/test/cli.js test tests/desktop/service-mode.e2e.test.ts tests/desktop/service-activation.e2e.test.ts tests/desktop/panel-layout.e2e.test.ts --workers=1 --reporter=line --output=test-results/fm007-service
```

类型检查和构建通过。桌面服务及布局 E2E 18/18，耗时 2.6 分钟。后续补充只读位置夹具与弹窗失效处理后，专项 3/3、46 条断言，面板与工作区回归 5/5、53 条断言，重跑真实 Electron 热切换与 IPC 来源核对。未重复完整 18 项。截图本机 test-results/fm007/latest.png，临时数据根已移除。未执行远程 CI。
