# FM-102 · 回归和清理

运行 bun --no-env-file run typecheck 及 bun --no-env-file run --cwd apps/web build。隔离副本只导入本项源码和测试，mobile-intake、work-handoff 共 3 项、62 个断言通过。另用临时 PostgreSQL 17 执行 source 集成，3 项、63 个断言通过。浏览器、回环服务和临时容器已关闭。首次夹具未使用单栏布局，另遇关闭预览后未卸载、重复标题及首页参数遗漏。修复后重跑，双主题共 60 组未见横向溢出、占位页或脚本错误。

## 从系统选文件界面返回

在 Chrome 中打开资料库，选择待办和文件，再模拟页面隐藏、恢复。修复前，恢复时重新加载身份和待办会卸载对话框，导致文件丢失。修复后，核对期间隐藏内容，只有身份、工作区、权限、待办和原件版本都通过复核才恢复选择。切换成员、修改待办修订号或原件版本都会清空选择。联合构建复测同一身份、原件改版和成员变化，三组均未触发上传或业务写入。

- 独立导出首次复测加载了磁盘上原有导航，且导出目录缺少 Vite。修正测试入口，断言仅替换导航外壳，补齐导出环境的既有依赖后，mobile-intake、work-handoff、web-navigation 共 5 项通过，96 个断言，类型检查通过。
- 工作区联合构建还含 #246 待合入的导航。运行 bun --no-env-file run typecheck 和 bun --no-env-file test --isolate --timeout 90000 ./tests/web/mobile-intake.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/web/route-coverage.integration.test.ts ./tests/web/workspace-views.integration.test.ts ./tests/web/work-handoff.integration.test.ts，9 项通过，238 个断言。
- Chrome 触控模拟使用受控接口。Vite 开发模式下待办、台账、资料库共 12 组，构建后 15 个入口共 60 组。两种宽度、明暗主题均无横向溢出或脚本错误。24 条待办返回前后滚动位置相同，390 宽为 1435 像素，360 宽为 1479 像素。
- OCR 增量检查 5 份 TypeScript 源码和 1 份样式，另核对 1 份测试。检查了授权撤销、取消请求、版本变化和卸载清理。未发现需继续修复的问题。
- 页面可见性事件来自模拟。实体手机相机、系统文件选择器、软键盘和实际切后台仍待验证。
