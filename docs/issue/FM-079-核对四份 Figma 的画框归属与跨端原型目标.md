# [Wave-10][Parallel-C][FM-079] 核对四份 Figma 的画框归属与跨端原型目标

## 依赖与并行编排
- **前置依赖**：[FM-049 #84](https://github.com/ChaoDiDiaoAA/Flowmate/issues/84)（已关闭。读取 W9 外环结果，保留实体设备及专机补测）
- **可并行兄弟 Issue**：⚡ 可与 [FM-077](./FM-077-固定四端静态站的菜单与样例回放基线.md) [#219](https://github.com/ChaoDiDiaoAA/Flowmate/issues/219)、[FM-078](./FM-078-逐条确认四十二条%20Web%20路由与桌面入口的实际能力.md) [#220](https://github.com/ChaoDiDiaoAA/Flowmate/issues/220) 在各自前置满足时并行。各自使用下列独占文件和测试目录。
- **后续解锁**：[FM-080](./FM-080-核准四端场景与处理器的双向映射.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222)。交接本项范围、已核对断言和未完成项。
- **独占修改边界**：设计核对负责人主责。只修改专项验证。测试限 `tests/verification/prototype-coverage.integration.test.ts`（拟新增）。
- **泳道与交接**：W10-C。未列明的公共契约、注册和依赖清单只向协调员交接。共享构建、真实窗口、环境变更和 Git 操作串行执行，不建额外 worktree。
- **入口与出口**：先核对本项批准、独立 PLAN、前置证据和隔离资源。由 [FM-080](./FM-080-核准四端场景与处理器的双向映射.md) [#222](https://github.com/ChaoDiDiaoAA/Flowmate/issues/222) 收口 G17，要求三份清单逐项可追溯，演示写入隔离，实际覆盖缺口有人承接。局部通过不替代集成。

---

## 一、本次只解决哪些问题（Scope & Non-Goals）
### ✅ 本次只解决
**FM-079 · Flowmate v2.2.8 · M0 / W10 · Parallel-C · 静态基线、入口及契约** · [GitHub #221](https://github.com/ChaoDiDiaoAA/Flowmate/issues/221)

仅比较标题会把不同文件的同号节点合并，也可能漏掉旧版回执跳错的问题。

1. **目标行为（FM-079-AC-01）**：按文件和节点联合定位，读取原型起点、主分区、子分区及目标动作。用只读插件核对图层，网页点验已授权的分支，记录未点验项。
2. **失败与恢复（FM-079-AC-02）**：在隔离副本数据里替换一个目标、断开返回边或将管理员入口接入普通流程。逐项报出来源与错误目标。无网页权限时只标结构核对。

**设计依据**　[四端方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#surface-map) · [节点目录](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Four-Surface-Design-v2.2.8.md#frame-catalogue) · [架构基线](../architecture/ARCHITECTURE_AND_PLAN.md#surface-baseline) · [总方案](../Flowmate-Cloudflare-Pages-v2.2.8/Flowmate-Master-Plan-v2.2.8.md)。静态站只用于视觉与交互对照，业务能力以源码、实测和已确认需求为准。

**关键画框**　[DT-03 核验原单 · 31:125](https://www.figma.com/design/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-125)、[B-05 等待另一名财务复核 · 24:153](https://www.figma.com/design/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-153)、[C-03 补充说明不能为空 · 25:79](https://www.figma.com/design/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-79)、[M-05 修订申请已送达 · 24:94](https://www.figma.com/design/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-94)。

<details>
<summary>四端原型起点及访问范围</summary>

- 桌面　[01  01 桌面端 · 免登录工作台](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=4-220&page-id=0%3A1&starting-point-node-id=4%3A220&scaling=scale-down) · [02  合成票据 · 复核至回执](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=12-1900&page-id=0%3A1&starting-point-node-id=12%3A1900&scaling=scale-down) · [03  桌面端 · 按角色办理](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-45&page-id=0%3A1&starting-point-node-id=31%3A45&scaling=scale-down) · [04  OA 审批 · 财务核验](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=31-109&page-id=0%3A1&starting-point-node-id=31%3A109&scaling=scale-down) · [05  连接管理员 · 授权与停写](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-572&page-id=0%3A1&starting-point-node-id=34%3A572&scaling=scale-down) · [06  访问受限与恢复](https://www.figma.com/proto/I0aEQqt9iP4GguDhPQSEhW/Flowmate?node-id=34-515&page-id=0%3A1&starting-point-node-id=34%3A515&scaling=scale-down)
- B　[01  02 B 端企业工作台 · 免登录工作台](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=1-35&page-id=0%3A1&starting-point-node-id=1%3A35&scaling=scale-down) · [02  合成票据 · 复核至回执](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=5-1900&page-id=0%3A1&starting-point-node-id=5%3A1900&scaling=scale-down) · [03  企业工作台 · 按角色办理](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-45&page-id=0%3A1&starting-point-node-id=24%3A45&scaling=scale-down) · [04  OA 审批 · 财务核验](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=24-127&page-id=0%3A1&starting-point-node-id=24%3A127&scaling=scale-down) · [05  连接管理员 · 授权与停写](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-516&page-id=0%3A1&starting-point-node-id=27%3A516&scaling=scale-down) · [06  访问受限与恢复](https://www.figma.com/proto/EvXldtFdiXMDDzQD4T1WkB/Flowmate?node-id=27-459&page-id=0%3A1&starting-point-node-id=27%3A459&scaling=scale-down)
- C　[01  03 C 端个人工作台 · 免登录工作台](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=1-35&page-id=0%3A1&starting-point-node-id=1%3A35&scaling=scale-down) · [02  合成票据 · 复核至回执](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=6-1739&page-id=0%3A1&starting-point-node-id=6%3A1739&scaling=scale-down) · [03  个人工作台 · 按角色办理](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-37&page-id=0%3A1&starting-point-node-id=25%3A37&scaling=scale-down) · [04  OA 审批 · 本人申请](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=25-59&page-id=0%3A1&starting-point-node-id=25%3A59&scaling=scale-down) · [06  访问受限与恢复](https://www.figma.com/proto/W3mHI4t48rKn5o4AT23qw0/Flowmate?node-id=29-353&page-id=0%3A1&starting-point-node-id=29%3A353&scaling=scale-down)
- 移动　[01  04 移动端 · 免登录工作台](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=1-35&page-id=0%3A1&starting-point-node-id=1%3A35&scaling=scale-down) · [02  合成票据 · 复核至回执](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=5-647&page-id=0%3A1&starting-point-node-id=5%3A647&scaling=scale-down) · [03  移动端 · 按角色办理](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-48&page-id=0%3A1&starting-point-node-id=24%3A48&scaling=scale-down) · [04  OA 审批 · 本人申请](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=24-64&page-id=0%3A1&starting-point-node-id=24%3A64&scaling=scale-down) · [06  访问受限与恢复](https://www.figma.com/proto/kCbYqKO8ZR1PgwUPIE1OaZ/Flowmate?node-id=28-388&page-id=0%3A1&starting-point-node-id=28%3A388&scaling=scale-down)

</details>

### 🚫 明确不做（Non-Goals）
- 不编辑设计稿、移动文件、申请席位或用截图替代组件。
- 不新增登录设置，不取消授权校验。不触发真实企业送审、支付、入账或远程 CI。发布本项不代表已获编码或上线许可。

---

## 二、具体技术方案（Technical Solution）
1. **入口与调用**：从 [`tests/journeys/release-coverage.e2e.test.ts`](../../tests/journeys/release-coverage.e2e.test.ts) 核对现状。只读取现有实现和批准材料。不得在调查中改动产品。
2. **接口与数据**：读取 fileKey、nodeId、parent、theme、trigger、action、destinationId。跨文件 Open link 校验目标文件及起点，浮层区分打开、替换、关闭。只读快照不保存令牌。
3. **权限与状态**：以当前版本、角色和唯一业务对象定位。读取不得引发写入，重复操作不得产生第二次业务效果。 保留基线与失败记录，不能靠删断言放行。

---

## 三、具体验收方法与实机举证标准（Verification & pstack Proof）
1. **单测与集成验证**：
   - [x] 在仓库根目录使用本机默认 Bun。先补齐上列拟新增测试。运行 `bun --no-env-file run typecheck` 和 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/prototype-coverage.integration.test.ts ./tests/verification/isolation-doctor.integration.test.ts`。目标用例非零，关键断言不跳过，失败保留原始记录。
   - [x] **FM-079-TC-01**　检查 244 个参考与 950 个业务画框、22 个起点。重走财务核验、申请人修订和移动端返回新版列表，确认 v2 仍归 S102。
2. **实机服务联调举证（Chrome 与设计原型，证据存 `docs/verification/issue-FM-079/prototype-coverage/`）**：
   - [x] Inner Loop 依次执行 launch → doctor → drive → evidence → cleanup。协调员运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts`。使用 FM-079 专属数据根、随机回环端口和隔离身份，记录版本、实际端口与窗口。
   - [x] **FM-079-TC-02**　在上述环境重走正常路径，再执行第一节第 2 项反例。对照动作前后截图、脱敏日志和差异明细。关闭本轮资源，复查无遗留服务。
   - [x] **环境标注**：自检、模拟、正式产物、真实服务与实体设备分别记录。交给出口执行 Outer Loop 的 Source Wave → Live Pass → Triage。产品缺陷单独提项，不以本次模拟代替实测。

**完成记录**　[PR #257](https://github.com/ChaoDiDiaoAA/Flowmate/pull/257) · 86a045d · 主线 7 项通过，四端原型已点验，画布首次可操作时间仅记录上界。#221 已关闭，未执行远程 CI。 [证据](../verification/issue-FM-079/prototype-coverage/windows-20261228/results.md)
