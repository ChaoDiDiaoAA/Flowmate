# [Wave-10][Parallel-B][FM-078] 逐条确认四十二条 Web 路由与桌面入口的实际能力

## 依赖与并行编排
- **前置依赖**：[FM-049 #84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84)（已关闭。读取 W9 外环结果，保留实体设备及专机补测）
- **可并行兄弟 Issue**：⚡ 可与 [FM-077](./FM-077-固定四端静态站的菜单与样例回放基线.md) [#219](https://github.com/ChaoDiDiaoAA/Flowmate/issues/219)、[FM-079](./FM-079-核对四份%20Figma%20的画框归属与跨端原型目标.md) [#221](https://github.com/ChaoDiDiaoAA/Flowmate/issues/221) 在各自前置满足时并行。各自使用下列独占文件和测试目录。
- **后续解锁**：[FM-080](./FM-080-核准四端场景与处理器的双向映射.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222)。交接本项范围、已核对断言和未完成项。
- **独占修改边界**：正式入口核对负责人主责。只修改专项验证。测试限 `tests/web/route-coverage.integration.test.ts`（拟新增）、`tests/desktop/entry-coverage.integration.test.ts`（拟新增）。
- **泳道与交接**：W10-B。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- **入口与出口**：先核对本项批准、独立 PLAN、前置证据和隔离资源。由 [FM-080](./FM-080-核准四端场景与处理器的双向映射.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222) 收口 G17，要求三份清单逐项可追溯，演示写入隔离，实际覆盖缺口有人承接。局部通过不替代集成。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-078 · Flowmate v2.2.8 · M0 / W10 · Parallel-B · 静态基线、入口及契约** · [GitHub #220](https://github.com/ChaoDiDiaoAA/Flowmate/issues/220)

注册菜单多于可办理页面，桌面原件和会话的路由名也不同。

1. **目标行为（FM-078-AC-01）**：从 resolveEntry 追到 Workspace、WorkHandoff 和 ApprovalWorkspace。另从 App 追到 LocationPicker 和 approvalQuery。标出注册、挂载、真实请求和可持久查回四种证据。
2. **失败与恢复（FM-078-AC-02）**：无角色访问 /b/team?role=finance、断开宿主再开旧快捷指令，均不得显示旧团队资料。基线发生变化要报告具体路由，不能把旧占位数量当作永久断言。

**设计依据**　[四端方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map) · [节点目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) · [架构基线](../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)。静态站只用于视觉与交互对照，业务能力以源码、实测和已确认需求为准。

**关键画框**　[DT-08 工作区 · 桌面端 · 31:218](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-218)、[B-04 事项指派 · 24:110](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-110)、[C-01 个人偏好 · 25:39](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-39)、[M-14 助手 · 移动端 · 24:239](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-239)。

### 🚫 明确不做（Non-Goals）
- 不在盘点阶段接入占位页。
- 不新增登录设置，不取消授权校验。不触发真实企业送审、支付、入账或远程 CI。发布本项不代表已获编码或上线许可。

---

## 二、具体技术方案（Technical Solution）
1. **入口与调用**：从 [`apps/web/src/navigation/entries.ts`](../../apps/web/src/navigation/entries.ts)、[`apps/web/src/layout/workspace.tsx`](../../apps/web/src/layout/workspace.tsx) 核对现状。只读取现有实现和批准材料。不得在调查中改动产品。
2. **接口与数据**：GET /api/v1/me → orgId、userId、roles[]、expiresAt。带获准工作区与 CSRF 响应头后，逐路由记录主标题、占位提示、实际处理器、调用次数。
3. **权限与状态**：服务端从可信上下文取主体，逐对象鉴权。写请求校验来源、CSRF 和原操作键，版本冲突先重读。切换主体时取消在途读取并清空旧数据。 保留基线与失败记录，不能靠删断言放行。

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与集成验证**：
   - [x] 在仓库根目录使用本机默认 Bun。先补齐上列拟新增测试。运行 `bun --no-env-file run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/web/route-coverage.integration.test.ts ./tests/web/web-navigation.integration.test.ts ./tests/desktop/entry-coverage.integration.test.ts`。目标用例非零，关键断言不跳过，失败保留原始记录。
   - [x] **FM-078-TC-01**　分别用 finance、applicant 在正式 Vite 产物直达全部 42 条路径。复核当前挂载 3/6/7 和占位 13/5/8。Electron 检查工作栏 7 项、配置栏 6 项及快捷指令。
2. **实机服务联调举证（隔离服务与相关终端，证据存 `docs/verification/issue-FM-078/entry-coverage/`）**：
   - [x] Inner Loop 依次执行 launch → doctor → drive → evidence → cleanup。协调员运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts`。使用 FM-078 专属数据根、随机回环端口和隔离身份，记录版本、实际端口与窗口。
   - [x] **FM-078-TC-02**　在上述环境重走正常路径，再执行第一节第 2 项反例。对照动作前后截图、脱敏日志和差异明细。关闭本轮资源，复查无遗留服务。
   - [x] **环境标注**：自检、模拟、正式产物、真实服务与实体设备分别记录。交给出口执行 Outer Loop 的 Source Wave → Live Pass → Triage。产品缺陷单独提项，不以本次模拟代替实测。

**完成记录**　[PR #256](https://github.com/ChaoDiDiaoAA/Flowmate/pull/256) · 124d552 · 主线 13 项及 Electron 窗口通过，#220 已关闭。Web 仅验受控 HTTP 接口。远程 CI 未执行。 [证据](../verification/issue-FM-078/entry-coverage/windows-20261228/results.md)
