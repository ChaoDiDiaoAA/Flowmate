# FM-084 · #226 · 桌面审批桥

Windows，Electron 44.4.5，基线 733dded。真实桌面构建与隔离 Bun Host。OA 接口由回环服务提供合成财务成员、台账及核验回执。没有真实企业送审。正式平台可用性和后台服务安装不在本次结论内。

## U01 · TC-01、TC-03

使用 Playwright Electron 启动 out/main/index.js。只传系统路径、测试模式、随机数据根和回环 OA 地址。基线主窗口 1，端口 60511，进程 101760。基线三次读取 10、8、6 ms，中位 8、最慢 10。非法路径和非财务 3 次均为 403。旧作用域 3 次拒绝但无状态码。点击核验立即产生一笔请求，无法取消。

候选主窗口 1，进程 91100，端口 54261，临时根 fm084-gL6Dlc，宿主代次 2，连接代次 3。主窗口读 claims 三次均 5 ms。三组非法路径、旧作用域和非财务查询耗时 9、8、8 ms，中位 8、最慢 9，9 次均为 403。独立沙箱窗口通过真实 preload 调用被拒绝。替换成员、组织或工作区均被拒绝。拒绝送审、修改连接、文件地址、越界路径、重复过滤器、额外参数和缺失核验凭证，业务路由零调用。

## U02 · TC-02、TC-04

依次打开快捷指令、OA 审批、A71、原票 71，核对事项 41。每轮先取消，再确认一次，共 3 轮。取消后的新增写入 0、0、0，确认后的排队数 1、1、1。每笔只向 claims/A71/reconcile 发送 POST，核对原键存在、来源、CSRF、If-Match 与正文修订 1。仅返回 QUEUED。未返回平台审批结论。

[原票](invoice.png) · [确认](confirm.png) · [已排队](queued.png) · [断开](offline.png)

停止隔离 OA 监听后，3 次探测均为 503。再次打开快捷指令时审批禁用，诊断仍可用。按临时数据根匹配主进程持有的子进程句柄，断线前后都只有同一 Host 75896，无重启或第二写者。服务模式的断线和旧代次由渲染夹具覆盖，未操作生产服务。退出后两个 PID、监听和数据根均已回收。

首次取消时内层关闭事件误关台账，已限定事件来源。原 Chrome 空白页缺少安全上下文，无法生成操作号，改为受控 HTTPS 源并复跑 Escape、确认和代次切换。OCR 发现快捷菜单复用了上次探测，已改为每次打开重新核实，并通过同一实机路径复验。

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/desktop/desktop-navigation.integration.test.ts ./tests/desktop/entry-coverage.integration.test.ts ./tests/verification/surface-contracts.integration.test.ts
bun --no-env-file run build:desktop
bun --no-env-file run typecheck
```

退出码均为 0。8 项通过，181 个断言，无跳过。OCR delegate 工作区 83 项，审查 4 个产品文件，排除 78 份文档和 1 项测试。另读测试和调用方，复核增量，无遗留阻断项。G18 集成、完整本地套件及外环移交 #227，远程 CI 未执行。
