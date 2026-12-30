# Flowmate 四端分开启动

在 `D:\code\Flowmate` 打开 PowerShell。每条命令单独占用一个终端。先启动 Web API，等到显示“Web API 已就绪”，再按需启动任意客户端。

| 终端 | 启动命令 | 启动内容 |
|---|---|---|
| Web API | `bun --no-env-file run dev:api` | 仅启动本机服务和临时数据库 |
| 桌面端 | `bun --no-env-file run dev:desktop` | Electron |
| B 端 | `bun --no-env-file run dev:b` | Chrome · `http://127.0.0.1:5173/b/` |
| C 端 | `bun --no-env-file run dev:c` | Chrome · `http://127.0.0.1:5174/c/` |
| 移动端 | `bun --no-env-file run dev:mobile` | Chrome 设备模拟 · `http://127.0.0.1:5175/mobile/` |

使用同一 Windows 账户和自动打开的窗口。客户端会取得联调会话，无需登录。需要已安装项目依赖、Chrome 和 Docker Desktop。

在对应终端按 `Ctrl+C` 可单独停止该端。最后停止 Web API，临时数据会随之清理。仅使用测试数据，不连接真实审批平台、模型或 OCR 服务。
