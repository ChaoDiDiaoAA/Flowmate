# FM-029 绑定私有目录中的会话并在创建获准后再切换

[#64](https://github.com/ChaoDiDiaoAA/Flowmate/issues/64) · [计划](../../../../plans/v2.2/FM-029-PLAN.md) · fc6227e 上的候选 · Windows · Bun 1.4.5

## U01 目录和原会话

- fc6227e 上 `bun --no-env-file test --isolate --timeout 30000 ./tests/core/sessions/management.integration.test.ts` 28 项、166 断言通过。新增测试确认缺少目录会话端口，此后在隔离副本运行迁移，使用真实 Pi 原生历史。分支只复制属于原会话且上下文完整的消息。授权过期或目录失效不改投其他目录。删除同步撤销来源，已交付票据沿用原仓储保留语义。
- 测试中失权后不能查详情或重放原创建，重复删除保持 204。偏好失效通过同事务回调验证，具体偏好读写由 #67 承接。目录归属仅使用已有隔离迁移，不修改用户数据库。

## U02 桌面

- 桌面构建通过。运行 history 和 desktop 两组定向 Electron 测试。首次 8 项中 6 项失败，定位到详情被标题动作取代及侧栏新草稿行为变化。恢复只读详情、拆分标题链接，侧栏仍可提前输入。复跑 8 项通过。一次超时的临时配置清理出现 EPERM，未改动正式用户目录。
- 在真实 Electron 进程打开目录，取消一次，受控 IPC 拒绝一次，再成功创建。失败后 S1 原草稿与绑定不变。成功后仅新增空会话，返回 S1 可见输入。受控 Provider 只收到原始准备请求一次。临时驱动和截图在本机 test-results/fm029 下。测试夹具入口需显式指定该目录。

## U03 浏览器

- `bun --no-env-file test --isolate --timeout 30000 ./tests/workspace/session-navigation.integration.test.ts ./tests/core/sessions/management.integration.test.ts ./tests/workspace/private-folders.integration.test.ts ./tests/core/storage/sessions.integration.test.ts ./tests/web/web-navigation.integration.test.ts` 58 项、627 个断言通过。另执行 typecheck 与桌面构建。财务及经办工作区通过 FolderPanel 复用列表和选择动作。Chrome 宽度 1440、980、390，触控、键盘、草稿、详情返回、撤权、丢回包原键重试和快速改词均复验。三次确认仅新增三条会话。独立 HTTP 测试装配合成主体，原生分支与联查使用真实 SQLite。未授权正式企业入口，未用实体手机。Figma 限额待补。
- 在同一组合成 97 条记录上，先测逐行查询版本与来源，再改为按目录读取。预热 1 次后各 20 次，接口搜索中位从 5.969 降至 0.642 ms，p95 从 7.107 降至 0.784 ms。没有同类主线接口，结果仅比较两个候选。浏览器独立核对迟到结果未覆盖最后的关键词。

原始值为微秒，第一项为预热。

- 逐行 `[6732,6265,6100,5834,5937,5919,6318,5988,5894,5839,5788,5950,5826,5849,5771,7328,6566,6037,7107,6689,6379]`
- 批量 `[889,784,681,642,626,642,839,644,651,627,662,619,614,635,656,661,653,616,594,605,584]`

## U04 交接

协调员同步桌面 app.tsx 及 Web FolderPanel 两个共享入口。历史浏览不更换当前选择。目录标题、创建、分支获准后才更新视图目标。消息和跨功能草稿绑定交 #65，常驻服务注册与正式身份源仍需联验。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
