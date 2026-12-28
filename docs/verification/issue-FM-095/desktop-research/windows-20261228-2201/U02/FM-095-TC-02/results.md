# 异常路径

- 首次研究长流程停在空态断言。新操作使用图标与可访问名称。同步空态文案和按钮定位后，导出、重开以及原请求计数均通过。
- 首次在第二次读取完成后停止，点击继续时请求数保持 7，未达到预期 9。两份来源已保存，第三步待处理。原因是 SDK 在等待模型时留下空错误终态，旧逻辑只认可零工具调用。增加已完成、已观察成功结果的本地研究读取分支。继续要求原计划、终态、历史、会话、清理及提交位置有效。
- `tests/research/research-recovery.integration.test.ts` 核对撤权后不再采集。报告授权变化时，未授权正文和下载能力不会保留。
- `tests/workspace/folder-preferences.integration.test.ts` 与 `tests/workspace/memory-provider-scope.integration.test.ts` 覆盖手工确认、遗忘、重复请求、停用召回和 OpenViking 离线。离线时未注入其他记忆服务的偏好。
