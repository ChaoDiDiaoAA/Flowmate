# 服务反例

独立监听返回状态 200 的 HTML 时，正式身份探测拒绝内容类型。其他成员的合法 JSON 不得通过当前主体核对。关闭正式服务后对同一端口返回 unreachable，静态回放仍为 ready，formalService 为 false。

Chrome 依次验证三个独立上下文。权限撤销产生受限态，重载时再以 HTML 伪装 me，显示连接失败且不显示原正文。[B](b-html.png) · [C](c-html.png) · [移动](mobile-html.png)。

[同源断连与恢复](../../../../../issue-FM-081/same-origin-api/windows-20261228/results.md) · [迟到详情](../../../../../issue-FM-082/trusted-entry/windows-20261228/results.md) · [原键恢复](../../../../../issue-FM-083/receipt-recovery/windows-20261228/results.md) · [越权 IPC](../../../../../issue-FM-084/desktop-bridge/windows-20261228/results.md)
