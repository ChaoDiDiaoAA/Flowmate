# 停止、继续与偏好

在 Windows 使用独立 Electron 数据目录和只监听回环地址的受控服务。运行 `node node_modules/@playwright/test/cli.js test tests/desktop/research.e2e.test.ts --workers=1 --grep "a revised plan"`。第二版计划绑定三个本地资料。生成两份来源后让模型响应等待，点击停止。停止确认前不派发下一次请求。继续后来源共三份，前两份保留原编号，第三份只出现一次。复验退出 0。

[DT-14](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-318) 的[已授权偏好](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-320)展示授权来源。运行 `node node_modules/@playwright/test/cli.js test tests/desktop/openviking-setup.e2e.test.ts --workers=1 --grep "searches an authorized"`。关闭弹窗未改变暂停状态。恢复后再暂停，读取设置得到 recallEnabled=false、captureMode=explicit，正文已清除。只发生一次检索。

同名目录在 `tests/workspace/memory-provider-scope.integration.test.ts` 由隔离数据库和 SDK 验证。另一主体目录中的偏好没有进入模型输入。桌面普通入口只提供已绑定的会话或事项。正式私有目录授权尚需在 G20 联调，不从工作目录名称反推授权。
