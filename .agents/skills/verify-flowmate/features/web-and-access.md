# Web、桌面与组织权限

## Sub-features

W1 覆盖共享布局、登录会话、对象授权、操作回执、Electron 连接切换、原件与旧库验证。四端演示见[静态回放](showcase.md)。正式身份源、Docker 许可和企业审批需单独验收。

## How to get to it (user POV)

- 财务人员在 B 端进入团队管理，在另一标签打开同一地址。切换到只有经办权限的组织。两个页面都应拒绝原地址。注销后后退不显示旧页面。手机从「我的」切换主题，重载后仍生效，换账号不继承。
- 桌面用 Ctrl+K 打开快捷指令。切换工作台与运行设置，断开原服务并重连。验证原票不受旧回包影响，未出现第二个本地写入者。自托管的只读夹具不能代替真实许可。
- 按组织、主体和请求号查原操作。重复请求返回原结果，改变金额产生冲突。撤销指派后，下载、事件、搜索和后台写入均不得泄露原材料。禁止以账号角色推断审批权。

## Driving it with Playwright

从根目录先按[主技能](../SKILL.md)构建并检查隔离环境。使用独立临时目录。Windows 实验需要本机 Chrome、系统 OCR、Python 和 PyMuPDF。按行为选择下面的组，涉及同一浏览器和桌面运行资源的命令串行执行。

```powershell
bun --no-env-file run --cwd apps/web build
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/shared-layout.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/desktop/desktop-navigation.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/experiments/web-authority.integration.test.ts ./tests/contracts/authenticated-membership.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/contracts/command-receipts.integration.test.ts ./tests/contracts/object-permissions.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/experiments/material-intake.integration.test.ts ./tests/contracts/historical-ownership.integration.test.ts
node node_modules/@playwright/test/cli.js test tests/desktop/service-mode.e2e.test.ts tests/desktop/service-activation.e2e.test.ts tests/desktop/panel-layout.e2e.test.ts --workers=1 --reporter=line --output=test-results/verify-host
```

每条命令检查退出码、测试数量、失败和跳过原因。对照[开发总控](../../../../docs/architecture/DEVELOP.md)中每项证据。检查临时浏览器配置、桌面进程、数据库和监听是否释放。

## Gotchas

身份测试使用受控授权。跨组织授权不能替代研究资料、私有历史及每个业务写入点的独立核验。原件与解析不能靠同名配对。旧库归属只在专属副本中试迁移，不对当前产品库运行。正式部署未配置企业身份源时，不能把页面拒绝状态记成真实登录通过。
