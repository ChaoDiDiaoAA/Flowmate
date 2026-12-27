# 三类查询

Chrome 打开正式构建 /c/account，先核对 me 的 JSON、有效期、工作区。独立载入 Bun 编译的请求模块。真实同源服务使用隔离成员、内存 SQLite 和受控适配器。三类业务分别写入合成记录，在服务提交后用 Playwright route.fetch 获取响应、route.abort 断开浏览器请求。刷新后按主体、组织、工作区、操作和资源恢复。生产页面不显示测试用操作。

- 普通操作查询 /api/v1/operations/{requestId}，核对原 requestId、operationId、committed。
- 补料用 /api/v1/works/7/operations/{requestId}?operation=supplement。核对事项 7、票项 8、待办 9、修订 2、saved。少传 operation 时处理器会拒绝。
- OA 用 /api/v2/workspaces/ws/oa/operations/by-key?key={key}。有明确操作号后使用 /api/v2/workspaces/ws/oa/operations/{operationId}。QUEUED 只表示已排队。
