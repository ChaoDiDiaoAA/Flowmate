# FM-038 隔离三类模型默认配置并核对原诊断结果

[#73](https://github.com/ChaoDiDiaoAA/Flowmate/issues/73) · [计划](../../../../plans/v2.2/FM-038-PLAN.md) · e986ebb 上的候选 · Windows · Bun 1.4.5

## 三类模型的运行和配置

- U01、TC-01/02/08/11–14/17–18/21/24。基线 `bun --no-env-file test --isolate --timeout 30000 ./tests/runtime-pi/provider-profiles.integration.test.ts` 通过 8 项、16 条断言。配置员只能使用宿主授权的别名。问答、执行、评分各连一次本机 HTTP 试验端点，实际 Pi Provider 发送不同的目标模型。隔离评分返回 401，其余成功。同键再次核对没有新请求。目录、回执及网页检查未出现测试认证内容、工作目录或端点明文。
- U02、TC-03/06/09/20/22/25。保存默认模型前需原用途和配置的有效诊断。保留提交时的模型配置，重新读取只影响新请求。旧事项从 SQLite 恢复时未读取最新模型文件或改用其他凭据。已保存的模型配置修订变更后解析被拒绝，不自动退到另一条配置。桌面增加原模型不可用提示。
- U03、TC-04/05/10/15/16/19/23/26。同键改意图返回 409，旧修订返回 412。模拟宿主接收后连接中断。原请求未查明时返回 503，新键被拦截。受控宿主确认原请求失败后才允许新诊断。模型诊断不会直接写入默认设置。真实 Chrome 延后一条响应再切用途，评分按钮未被旧响应启用。切回原用途核对后成功保存，撤权清除视图。

## 性能与费用边界

本机受控端点，独立进程三轮，预热一次，热路径 20 次。单位 ms。每个新键只有一次真实 HTTP 探测，重复核对没有新增探测，未发生误切换。下表区分完整诊断、其中的 Provider 时间和同键重放。没有外部费用或在线延迟结论。

| 路径 | 冷测 | 预热 | 热中位数 | p95 | 热样本 |
|---|---|---|---|---|---|
| 本机请求 | 133.27,108.26,101.19 | 133.19 | 40.33 | 50.24 | 49.16,39.81,40.01,53.34,44.95,40.65,41.08,37.55,45.93,39.74,39.86,38.47,30.47,45.86,42.46,31.34,35.85,50.24,45.53,36.91 |
| Provider | 121,95,92 | 121 | 31 | 39 | 37,31,32,39,31,30,33,27,36,31,31,29,23,36,32,25,24,40,36,27 |
| 原键回查 | 1.31,0.98,0.83 | 1 | 0.475 | 0.71 | 0.82,0.65,0.57,0.71,0.67,0.62,0.39,0.42,0.49,0.39,0.42,0.5,0.5,0.48,0.4,0.37,0.47,0.35,0.38,0.33 |

## 验证入口

- `bun --no-env-file test --isolate --timeout 60000 ./tests/resources/model-purposes.integration.test.ts ./tests/core/configuration/settings.unit.test.ts ./tests/core/configuration/evaluation-settings.unit.test.ts ./tests/runtime-durable/model-recovery.integration.test.ts ./tests/desktop/evaluation-models.unit.test.ts ./tests/desktop/evaluation-settings.unit.test.ts ./tests/runtime-pi/provider-profiles.integration.test.ts ./tests/core/application/personal-agent-config.integration.test.ts` 通过 75 项、448 条断言，无跳过。类型检查、桌面构建和 desktop doctor 通过。
- Playwright 运行 ui-workbench 和 personal-agent 的活动请求模型保持及已受理配置两项，通过。Chrome 对照静态企业复核页，在独立 B 端配置视图用键盘检查 1440×900、1280×800，三类模型共 12 条断言通过，无横向溢出。截图位于本机 test-results/fm038。
- 本轮使用合成身份和凭据，未调用商业计费接口。配置目录、探测及原记录恢复由宿主提供，未验证生产凭据、外部计费或 Figma 节点。B 端导航接线及评测场景由集成门禁复核。

已关闭本轮测试实例，保留隔离验证输出。未执行远程 CI。
