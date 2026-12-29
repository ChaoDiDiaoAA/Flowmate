# FM-102 · 回归和清理

运行 bun --no-env-file run typecheck 及 bun --no-env-file run --cwd apps/web build。隔离副本只导入本项源码和测试，mobile-intake、work-handoff 共 3 项、62 个断言通过。另用临时 PostgreSQL 17 执行 source 集成，3 项、63 个断言通过。浏览器、回环服务和临时容器已关闭。首次夹具未使用单栏布局，另遇关闭预览后未卸载、重复标题及首页参数遗漏。修复后重跑，双主题共 60 组未见横向溢出、占位页或脚本错误。

## 从系统选文件界面返回

在 Chrome 中打开资料库，选择待办和文件，再模拟页面隐藏、恢复。修复前，恢复时重新加载身份和待办会卸载对话框，导致文件丢失。修复后，核对期间隐藏内容，只有身份、工作区、权限、待办和原件版本都通过复核才恢复选择。切换成员、修改待办修订号或原件版本都会清空选择。联合构建复测同一身份、原件改版和成员变化，三组均未触发上传或业务写入。

- 独立导出首次复测加载了磁盘上原有导航，且导出目录缺少 Vite。修正测试入口，断言仅替换导航外壳，补齐导出环境的既有依赖后，mobile-intake、work-handoff、web-navigation 共 5 项通过，96 个断言，类型检查通过。
- 工作区联合构建还含 #246 待合入的导航。运行 bun --no-env-file run typecheck 和 bun --no-env-file test --isolate --timeout 90000 ./tests/web/mobile-intake.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/web/route-coverage.integration.test.ts ./tests/web/workspace-views.integration.test.ts ./tests/web/work-handoff.integration.test.ts，9 项通过，238 个断言。
- Chrome 触控模拟使用受控接口。Vite 开发模式下待办、台账、资料库共 12 组，构建后 15 个入口共 60 组。两种宽度、明暗主题均无横向溢出或脚本错误。24 条待办返回前后滚动位置相同，390 宽为 1435 像素，360 宽为 1479 像素。
- OCR 增量检查 5 份 TypeScript 源码和 1 份样式，另核对 1 份测试。检查了授权撤销、取消请求、版本变化和卸载清理。未发现需继续修复的问题。
- 页面可见性事件来自模拟。实体手机相机、系统文件选择器、软键盘和实际切后台仍待验证。

## 资料库的两个入口

对照移动资料库 24:56、资料处理 82:1747 和绑定资料 82:1945，补回两条入口。开发模式和构建版均已在两种宽度和双主题下点验。已提交的待办禁止绑定。从资料处理选择一张票后，只显示该待办。返回资料库保留搜索条件。直接进入绑定资料可重新选票。

在独立导出中运行 mobile-intake、work-handoff、web-navigation，5 项通过，104 个断言。测试从待办 71 读取原件 1 的 v1，返回后勾选该版本，确认保存按钮可用。离开时未提交，未上传。类型检查和 Web 构建通过。联合构建复测 60 组，未见脚本错误和横向溢出。OCR 增量检查 AssignedQueue，另核对移动测试和原件读取、补件保存的调用路径。

首次点验时存在绑定对象差异。Figma 指向会话，当前入口使用本人待办的补件契约。进入工作区不会自动创建会话或附加原件。未验证会话绑定。

## 本人资料查询与预览

资料库首页按文件名查询本人可见材料。GET /api/v1/documents 使用个人视图和服务端分页。只有解析完成的材料可以打开。原件预览沿用原件编号、版本和当前页。待办筛选独立于文件搜索。

- 在 390×844 和 360×800 的 Chrome 触控模式下验证翻页、解析中禁用、查无结果、按版本打开 PDF、返回保留搜索词、403 清空结果和清除搜索后恢复。使用受控接口，未请求真实企业材料。
- 独立导出运行 mobile-intake、work-handoff、web-navigation，5 项通过，110 个断言。联合工作区构建和类型检查通过。Vite 开发模式复测 12 组，构建版复测 60 组，确认资料库显示两份测试文件。OCR 检查本次 3 份 TypeScript 源码和 1 份样式，另核对移动测试。
- 会话创建支持 referenceIds。本人材料列表提供 document.id 和 document.version，未提供两者到会话引用编号的映射。来源编号与原件编号可以不同，见 tests/workspace/message-replay.integration.test.ts。初测未代填编号。后续改用独立的原件版本关联，见下节。实体手机仍待验证。

## 会话绑定复验

对照 Figma 移动端 [绑定资料](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=82-1945)、[确认关联](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=94-661) 和 [新建对话](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-177)，读取画框内容和交互目标。Chrome 触控模式用 390×844 浅色、360×800 深色实点，未替代 Figma 网页原型实点。

1. 从资料库进入绑定资料，选原件 102，选择目录并创建对话。回读详情后打开助手，返回资料库，确认把原件 101 加到同一会话。两个视口分别建会话，SQLite 回查均只有原件 101、102。使用本地正式 Web 联合构建、隔离身份、本机 Pi 会话、资料和会话处理器。共享导航由 #246 交付。
2. 新建用 POST /api/v1/me/folders/{folderId}/sessions，已有会话用 PATCH /api/v1/me/folders/{folderId}/sessions/{sessionId}。document 携带 id 和 version。更新要求 If-Match，写入使用原请求键。GET 详情回读 documents 后显示成功。服务装配需给 allowedMaterial 传入资料服务的同一对象授权判断，缺少授权时拒绝关联。旧 referenceIds 保持原语义。
3. 运行 bun --no-env-file test --isolate --timeout 90000 ./tests/workspace/session-navigation.integration.test.ts ./tests/contracts/session-view.integration.test.ts ./tests/web/mobile-intake.integration.test.ts ./tests/web/work-handoff.integration.test.ts ./tests/web/web-navigation.integration.test.ts，10 项通过，325 个断言。覆盖用户隔离、版本错误、取消、断线原键重试、撤权、归档路径回归和删除清理。临时浏览器用例首轮导入路径不正确，修正后通过，1 项 4 个断言。浏览器、服务、会话和数据库均已关闭。
4. Web 构建、类型检查通过。OCR 检查实现、样式和外壳接线，另核对两份测试。改用按目录联查减少重复数据库访问，已增量复查。实体手机和生产服务部署未验。未执行远程 CI。
