# FM-112 · U02 · FM-112-TC-01

Windows，Chrome 159.0.8154.113，正式 Web 构建。reviewServer 以回环地址提供受控响应。GET /api/v1/me 决定角色和工作区。GET /api/v2/workspaces/{workspaceId}/oa/claims 的 X-Flowmate-View 在企业端为 finance，在个人和移动端为 personal。逐行核对申请号、状态和中文标签。非本人入口不向经办人提供核验操作。未发出变更请求。

[路由和回执](surface-checks.json)记录本次候选使用的主线基线。原占位共 26 条，含 B 端 13 条、C 端 5 条、移动端 8 条。三端各另核对 9 种审批状态。首屏见 [B 端](b-states.png)、[C 端](c-states.png)、[移动端](mobile-states.png)。首屏以下按控件断言核实。

## 原型与运行交互

Figma 官方插件读取四端 106 个主画框的交互定义。另取 8 个关键画框的图层、变量与截图。独立预览环境未登录。随后在本机已登录的 Chrome 逐个打开下列原型，仅读取合成数据。

| Figma 起点 | 网页实际操作与结果 | 对应正式路径 |
|---|---|---|
| [桌面 31:109](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109) | 由工作台打开 S98，关闭后回到台账 | Electron 中栏 OA 与历史回查 |
| [B 端 24:127](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127) | 打开核验原单 24:143，取消后保留 FM-231 | /b/oa 的核验确认和焦点恢复 |
| [C 端 25:59](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59) | S98 返回 FM-231 v1，仍显示 FS-831 | /c/oa 的本人申请及原会话 |
| [移动端 24:64](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64) | 打开原始记录，返回同一申请和 S98 | /mobile/oa 的单列详情与返回 |

网页实点仅覆盖表中路径。其余连线未逐条播放。原型固定示例与授权数据分别判断，运行界面不预装示例账目。B 端正式弹窗确认区与原型在宽度和按钮排列上仍有差异。

## Chrome 设备模拟专项

复用正式构建和项目隔离服务，端口 55172。Pixel 7 预设使用 Android 14 移动 UA，Chrome 引擎以实装版本为准。DPR 2、触摸点 1、减少动态效果、中文。320×568、390×844、412×915、768×1024 均旋转 90° 后转回。390 档用暗色，其余为亮色。由待办打开全部功能，搜索 OA，旋转后仍保留搜索词。选择 FM-240 v2，核对并填写补件。旋转后原文仍在，滚动到保存按钮，按钮高 44 CSS px，中心无遮挡。回列表焦点回到 FM-240，后退、前进并重载后仍可区分 FM-231 v1。80 次断言通过。没有点击保存或发出写请求。监听已释放。

第一次只更新浏览器设备参数，截图时测试工具恢复了旧视口，首档失败。同步视口与设备参数后重新跑完四档。横屏实测见 [568×320](320-landscape.png)、[844×390](390-landscape.png)、[915×412](412-landscape.png)、[1024×768](768-landscape.png)。未验证真实软键盘、安全区、相机、系统权限和系统后台调度。
