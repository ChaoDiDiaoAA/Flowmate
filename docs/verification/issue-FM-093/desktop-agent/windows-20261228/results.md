# FM-093 · #235 · 原位置恢复与设备许可

基线 3af3752。Windows，Bun 1.4.5、Electron、Chrome、隔离 SQLite 和本机 PostgreSQL 17。核对 Figma 31:68、31:88、31:96、31:98、31:106。私有控制通道归主进程，渲染组件按原实例读取，不能直接操作 Docker。

| 用例 | 证据 |
|---|---|
| TC-01 | [本机与自托管](U01/FM-093-TC-01/results.md) · [补投及续传](U02/FM-093-TC-01/results.md) |
| TC-02 | [异常与恢复](U02/FM-093-TC-02/results.md) · [停用](normal-off.png) · [待查](uncertain-390.png) |
| TC-03 | [原版](U01/FM-093-TC-03/results.md) · [候选](U02/FM-093-TC-03/results.md) |
| TC-04 | [工程回归](U02/FM-093-TC-04/results.md) |

只读检查 D:\docker\flowmate-pa，原实例和工作区与六个原卷登记一致。正式服务为 control_off，三个容器原本已停止，未启动或修改。宿主重启在隔离进程、合成数据与 PostgreSQL 测试库中验证。未执行真实设备动作或远程 CI。

正式应用沿用 SSH 连接和原有的云端工作区标签，表示 Docker 自托管。配置通过 uploadResource 校验回执。恢复中心、分块进度和单项送达组件使用受控端口单独验证，App 总入口交 #238。当前公开桥不提供独立的 pa.control 或分块查询，不将组件样本计作生产接入。
