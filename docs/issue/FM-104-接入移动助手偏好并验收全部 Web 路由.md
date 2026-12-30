# [Wave-14][Serial-Gate][FM-104] 接入移动助手偏好并验收全部 Web 路由

## 依赖与并行编排
- **前置依赖**：[FM-099](./FM-099-交付企业模型评测资源与个人偏好入口.md) [#241](https://github.com/ChaoDiDiaoAA/Flowmate/issues/241)、[FM-103](./FM-103-完成手机本人审批与弱网回执恢复.md) [#245](https://github.com/ChaoDiDiaoAA/Flowmate/issues/245)（前置已交付，主线已复验）
- **可并行兄弟 Issue**：⚡ 可与 [FM-091](./FM-091-接入桌面工作台快捷指令与非登录设置.md) [#233](https://github.com/ChaoDiDiaoAA/Flowmate/issues/233)、[FM-092](./FM-092-在桌面恢复会话分支历史依据与活动记录.md) [#234](https://github.com/ChaoDiDiaoAA/Flowmate/issues/234)、[FM-093](./FM-093-在桌面恢复原位置的持续事项和设备许可.md) [#235](https://github.com/ChaoDiDiaoAA/Flowmate/issues/235)、[FM-094](./FM-094-串联桌面发票原件历史与财务审批核验.md) [#236](https://github.com/ChaoDiDiaoAA/Flowmate/issues/236)、[FM-095](./FM-095-核对桌面研究计划与授权记忆的来源.md) [#237](https://github.com/ChaoDiDiaoAA/Flowmate/issues/237)、[FM-096](./FM-096-接入桌面配置与评测并验收十四个入口.md) [#238](https://github.com/ChaoDiDiaoAA/Flowmate/issues/238) 在各自前置满足时并行。桌面与 Web 分开。B 和个人端目录分开，C 与移动端同泳道串行。
- **后续解锁**：[FM-105](./FM-105-验证四端会话连续性与私有目录撤权.md) [#247](https://github.com/ChaoDiDiaoAA/Flowmate/issues/247)、[FM-106](./FM-106-验证两票指派补料与交付金额的一致性.md) [#248](https://github.com/ChaoDiDiaoAA/Flowmate/issues/248)、[FM-107](./FM-107-贯通原票交接送审与平台回写的四端证据.md) [#249](https://github.com/ChaoDiDiaoAA/Flowmate/issues/249)。交接本项范围、已核对断言和未完成项。
- **独占修改边界**：个人端负责人和集成协调员分段主责。业务文件限 `apps/web/src/routes/mobile/workspace/`（拟新增）、`apps/web/src/skills/`、`apps/web/src/account/`、`apps/web/src/assistant/`、`apps/web/src/navigation/entries.ts`、`apps/web/src/layout/`、`apps/web/src/folders/`、`apps/web/src/session-directory/`、`apps/web/src/sessions/`、`apps/web/src/preferences/`、`apps/web/src/folder-removal/`、`apps/web-api/src/oa/history.ts`、`apps/web-api/src/access/visible.ts`、`apps/web-api/src/entry.ts`。测试限 `tests/web/web-navigation.integration.test.ts`。
- **泳道与交接**：Web 出口。FM-081 结束写入后向 FM-104 移交 `apps/web-api/src/entry.ts`。FM-082 结束写入后向 FM-104 移交 `tests/web/web-navigation.integration.test.ts`。FM-087 结束写入后向 FM-104 移交 `apps/web/src/navigation/entries.ts`。个人端先交付页面，B 与个人端停止写入后，协调员唯一修改共享外壳、路由和服务端投影。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- **入口与出口**：先核对本项批准、独立 PLAN、前置证据和隔离资源。收口 G21。三端三十九个主入口与三个合并路由核验，个人和团队隔离。记录 Source Wave、Live Pass、Triage 的 clean / changed / blocked 与后续承接，不改写原版 pstack。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-104 · Flowmate v2.2.8 · M4 / W14 · Serial-Gate · 统一 Web 交付** · [GitHub #246](https://github.com/ChaoDiDiaoAA/Flowmate/issues/246)

统一 Web 当前有 26 条占位，窄屏 C 可能导航至未注册的 assistant。双角色的个人端数据隔离还要由服务端验证。

1. **目标行为（FM-104-AC-01）**：个人泳道完成 M-08 至 M-15。B 和个人两泳道停写后由协调员按三个区域统一挂载页面，处理窄屏会话返回和双角色投影。未确认的团队功能只保留有依据的入口。
2. **失败与恢复（FM-104-AC-02）**：同一主体兼具 finance 与 applicant 时，C、手机的列表、详情、事件、数量及原件均不得泄露 S10235。回退缓存不恢复失权资料。G21 要求所有已确认入口有实际内容。

**设计依据**　[四端方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map) · [节点目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) · [架构基线](../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md) · [OA 专项](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-OA-Feishu-DingTalk-v2.2.8.md)。本项承担 M-08、M-09、M-10、M-11、M-12、M-13、M-14、M-15。静态站只用于视觉与交互对照，业务能力以源码、实测和已确认需求为准。

**关键画框**　[M-08 工作区 · 移动端 · 24:163](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-163)、[M-14 助手 · 移动端 · 24:239](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239)、[M-09 深度研究 · 移动端 · 24:194](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-194)、[M-10 运行透视 · 移动端 · 24:207](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-207)、[M-11 结果 · 移动端 · 24:212](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-212)、[M-13 技能 · 移动端 · 24:230](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-230)、[M-12 长期记忆 · 移动端 · 24:215](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-215)、[M-15 我的 · 移动端 · 24:242](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242)、[B-04 事项指派 · 24:110](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-110)、[C-01 当前访问权限已失效 · 25:51](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-51)。

<details>
<summary>独占场景的业务画框（45 组，点击节点号）</summary>

| 端与主功能 | 子分区与状态 | Figma 节点 |
|---|---|---|
| 移动 · 15 我的 | 业务流程 · 我的 / 我的 · 移动端 | [浅 24:242](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-242) / [深 24:243](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-243) |
| 移动 · 15 我的 | 业务流程 · 我的 / 个人偏好 | [浅 24:244](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-244) / [深 24:245](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-245) |
| 移动 · 15 我的 | 业务流程 · 我的 / 已开启精简回答 | [浅 24:246](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-246) / [深 24:247](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-247) |
| 移动 · 15 我的 | 业务流程 · 我的 / 仅本次有效 | [浅 24:248](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-248) / [深 24:249](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-249) |
| 移动 · 15 我的 | 业务流程 · 我的 / 工作区访问权限 | [浅 24:250](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-250) / [深 24:251](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-251) |
| 移动 · 15 我的 | 业务流程 · 我的 / 正在检查访问范围 | [浅 24:252](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-252) / [深 24:253](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-253) |
| 移动 · 15 我的 | 业务流程 · 我的 / 设备尚未获授权 | [浅 24:254](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-254) / [深 24:255](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-255) |
| 移动 · 15 我的 | 业务流程 · 我的 / 当前访问权限已失效 | [浅 24:256](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-256) / [深 24:257](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-257) |
| 移动 · 15 我的 | 业务流程 · 我的 / 无法连接工作区 | [浅 24:258](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-258) / [深 24:259](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-259) |
| 移动 · 14 助手 | 业务流程 · 助手 / 助手 · 移动端 | [浅 24:239](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239) / [深 24:240](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-240) |
| 移动 · 13 技能 | 业务流程 · 技能 / 技能 · 移动端 | [浅 24:230](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-230) / [深 24:231](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-231) |
| 移动 · 13 技能 | 业务流程 · 技能 / 试用发票金额核对 | [浅 24:232](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-232) / [深 24:233](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-233) |
| 移动 · 13 技能 | 业务流程 · 技能 / 金额核对通过 | [浅 24:234](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-234) / [深 24:235](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-235) |
| 移动 · 13 技能 | 业务流程 · 技能 / 技能访问范围 | [浅 24:236](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-236) / [深 24:237](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-237) |
| 移动 · 12 长期记忆 | 业务流程 · 长期记忆 / 长期记忆 · 移动端 | [浅 24:215](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-215) / [深 24:216](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-216) |
| 移动 · 12 长期记忆 | 业务流程 · 长期记忆 / 已授权的偏好 | [浅 24:217](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-217) / [深 24:218](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-218) |
| 移动 · 12 长期记忆 | 业务流程 · 长期记忆 / 召回已暂停 | [浅 24:219](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-219) / [深 24:220](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-220) |
| 移动 · 12 长期记忆 | 业务流程 · 长期记忆 / 保存事项偏好？ | [浅 24:221](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-221) / [深 24:222](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-222) |
| 移动 · 12 长期记忆 | 业务流程 · 长期记忆 / 事项偏好已保存 | [浅 24:223](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-223) / [深 24:224](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-224) |
| 移动 · 12 长期记忆 | 业务流程 · 长期记忆 / 遗忘这项偏好？ | [浅 24:225](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-225) / [深 24:226](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-226) |
| 移动 · 12 长期记忆 | 业务流程 · 长期记忆 / 已移除偏好 | [浅 24:227](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-227) / [深 24:228](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-228) |
| 移动 · 11 结果 | 业务流程 · 结果 / 结果 · 移动端 | [浅 24:212](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-212) / [深 24:213](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-213) |
| 移动 · 10 运行透视 | 业务流程 · 运行透视 / 运行透视 · 移动端 | [浅 24:207](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-207) / [深 24:208](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-208) |
| 移动 · 10 运行透视 | 业务流程 · 运行透视 / 活动记录 | [浅 24:209](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-209) / [深 24:210](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-210) |
| 移动 · 09 深度研究 | 业务流程 · 深度研究 / 深度研究 · 移动端 | [浅 24:194](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-194) / [深 24:195](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-195) |
| 移动 · 09 深度研究 | 业务流程 · 深度研究 / 确认研究计划 | [浅 24:196](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-196) / [深 24:197](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-197) |
| 移动 · 09 深度研究 | 业务流程 · 深度研究 / 计划已有新版本 | [浅 24:198](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-198) / [深 24:199](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-199) |
| 移动 · 09 深度研究 | 业务流程 · 深度研究 / 正在核对来源 | [浅 24:200](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-200) / [深 24:201](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-201) |
| 移动 · 09 深度研究 | 业务流程 · 深度研究 / 采集已停止 | [浅 24:202](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-202) / [深 24:203](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-203) |
| 移动 · 09 深度研究 | 业务流程 · 深度研究 / 研究报告 · 第 1 版 | [浅 24:204](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-204) / [深 24:205](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-205) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 工作区 · 移动端 | [浅 24:163](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-163) / [深 24:164](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-164) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 管理私人目录 | [浅 24:165](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-165) / [深 24:166](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-166) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 重命名目录 | [浅 24:167](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-167) / [深 24:168](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-168) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 名称已更新 | [浅 24:169](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-169) / [深 24:170](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-170) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 删除此目录？ | [浅 24:171](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-171) / [深 24:172](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-172) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 目录已失效 | [浅 24:173](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-173) / [深 24:174](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-174) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 目录清理已完成 | [浅 24:175](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-175) / [深 24:176](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-176) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 新建对话 | [浅 24:177](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-177) / [深 24:178](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-178) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 采购发票复核 | [浅 24:179](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-179) / [深 24:180](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-180) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 原始回答与来源 | [浅 24:181](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-181) / [深 24:182](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-182) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 从这条消息创建分支？ | [浅 24:183](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-183) / [深 24:184](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-184) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 已创建会话分支 | [浅 24:185](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-185) / [深 24:186](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-186) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 来源已不可用 | [浅 24:187](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-187) / [深 24:188](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-188) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 核对本次差旅金额 | [浅 24:189](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-189) / [深 24:190](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-190) |
| 移动 · 08 工作区 | 业务流程 · 工作区 / 继续接收回答 | [浅 24:191](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-191) / [深 24:192](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-192) |

</details>

### 🚫 明确不做（Non-Goals）
- 不从查询串或设备宽度授予权限。可信访问范围不可判定时停在受限态。
- 不新增登录设置，不取消授权校验。不触发真实企业送审、支付、入账或远程 CI。发布本项不代表已获编码或上线许可。

---

## 二、具体技术方案（Technical Solution）
1. **入口与调用**：从 [`apps/web/src/layout/workspace.tsx`](../../apps/web/src/layout/workspace.tsx)、[`apps/web-api/src/oa/history.ts`](../../apps/web-api/src/oa/history.ts) 核对现状。沿用项目 TypeScript 契约与现有组件。技术选型有争议时先用同输入的小原型比较实测数据，再给出推荐。
2. **接口与数据**：resolveEntry(surface,roles,route) 只决定布局。GET O/claims 和 O/claims/{id}/events 在受信访问上下文中复验组织、成员、本人范围。GET /api/v1/me/results 和会话路径按原用户过滤。
3. **权限与状态**：`W` 为 `/api/v2/workspaces/{workspaceId}`，`O` 为其 `/oa` 子路径。业务写入校验同源、CSRF、主体和原幂等键。版本写入带加双引号的 `If-Match`，有正文修订时两者一致。 失败时保留原对象和未决操作，回退到上个可用视图，不自动重放。

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与集成验证**：
   - [ ] 在仓库根目录使用本机默认 Bun。运行 `bun --no-env-file run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/web/web-navigation.integration.test.ts`。目标用例非零，关键断言不跳过，失败保留原始记录。
   - [x] **FM-104-TC-01**　用一个 Vite 构建核对 39 个主入口和 3 个合并路由，支持深链、刷新和返回。M-08 打开 M-14 再回原会话，C 窄屏不跳无效地址。
2. **实机服务联调举证（Chrome 与实体手机，证据存 `docs/verification/issue-FM-104/web-integration/`）**：
   - [ ] Inner Loop 依次执行 launch → doctor → drive → evidence → cleanup。协调员运行 `bun --no-env-file run --cwd apps/web build`，以受控同源入口提供构建产物。使用 FM-104 专属数据根、随机回环端口和隔离身份，记录版本、实际端口与窗口。
   - [x] **FM-104-TC-02**　在上述环境重走正常路径，再执行第一节第 2 项反例。对照动作前后截图、脱敏日志和原对象状态及副作用次数。关闭本轮资源，复查无遗留服务。
   - [ ] **环境标注**：自检、模拟、正式产物、真实服务与实体设备分别记录。本项执行 Outer Loop 并交接缺口。产品缺陷单独提项，不以本次模拟代替实测。

**完成记录**　[PR #289](https://github.com/ChaoDiDiaoAA/Flowmate/pull/289) 已合并，主线 de2369c 复验 12 项、404 个断言通过，#246 已关闭。G21 已通过。[分项证据](../verification/issue-FM-104/web-integration/windows-20261229-104/results.md)。外环 changed，远程 CI 未执行。
