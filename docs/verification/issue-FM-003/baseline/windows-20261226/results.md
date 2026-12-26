# FM-003 发票技能可选工具回归

[GitHub #38](https://github.com/ChaoDiDiaoAA/Flowmate/issues/38) · [测试计划](../../../../plans/v2.2/FM-003-PLAN.md)

2026-12-26，在 Windows x64 使用 Node 24.23.0、系统 Bun 1.4.5。基线为 `0d124f3`。使用临时数据库、合成票面、真实应用组装和 Pi SDK，通过回环 HTTP 提供受控响应。没有访问外部模型。

## 复现与结论

1. U01 对应 TC-01、02、08、13。原有四例定向测试通过，完整文件 36 项通过。未复现历史失败，不改产品。既有模拟响应根据用例预选调用，单看回执不足以确定工具是否被实际发送。
2. U02 对应 TC-03、05、14。检查 invoice v2 清单的 optionalCapabilities、catalog 的注册集合和 freeze 对请求工具的交集。对照发送的 tools、SDK 提示、发现列表及已保存的 skillIndex。缺少表格工具时仍发现基础技能。新增断言直接统计请求中的声明和回执数量。
3. U03 对应 TC-04、06、09 至 12、15。真实 Electron 的资源界面 4 项通过，包括打开 invoice v2 的能力详情、资源版本切换、失效项处理及历史回查。四个表格分支通过应用与 SDK 的真实 HTTP 请求验证。Electron 配方使用受控的目录投影，未把桌面交互当作四种模型响应的唯一证据。

## TC-07 计时与次数

主线同步至 d6fc521 后加入基础工具 read_invoice_evidence 的显式断言，确认缺少表格工具时不会同时移除基础取证。完整资源文件通过 36 项、485 个断言。类型检查通过。

### Desktop 逐项复验

在隔离的 Electron 中，使用 listResources、updateResourceSelection 选择 invoice v2，导入合成的 000001，点击“处理发票”和“发送”。选择文件对话框由测试提供路径。模型只连接本机的受控 HTTP 端点。核对发送的系统提示、工具声明和收到的工具结果。每项完成后关闭应用、监听器和临时数据根。

| 输入 | Electron PID | HTTP 请求数 | 表格声明与回执 | 观察结果 |
| --- | ---: | ---: | --- | --- |
| 正常表格 | 33200 | 2 | 1 / 1 | Invoice totals |
| 空表 | 39288 | 2 | 1 / 1 | 返回空 tables 数组 |
| 不存在的第 2 页 | 40804 | 2 | 1 / 1 | 返回页不存在的错误 |
| 移除表格工具 | 13480 | 1 | 0 / 0 | 基础取证可用，表格工具不可用 |

前三项使用原应用。最后一项只在临时副本的 Host 组装处使用已有 toolDefinitions 参数过滤 list_invoice_tables，未修改仓库生产代码，未替换实际请求或核验结果。该项验证缺少注册工具时的行为，不表示生产授权配置已被修改。

从调用 listResources 前至测试 Provider 首次收到请求，包含票据导入、会话准备与提交。取三个独立测试进程的首次同名样本。另一个进程重复 21 轮，去掉预热轮。每次使用新数据目录。单位为毫秒。下表的中位数与 p95 只针对同进程的 20 个样本。

| 分支 | 独立进程 | 同进程样本 | 中位数 | p95 | 声明和回执 |
| --- | --- | --- | ---: | ---: | --- |
| optional-invoice-available | 874.31、1048.06、803.65 | 456.58、377.26、412.1、343.82、365.55、343.42、403.74、328.33、421.35、399.99、413.23、406.66、384.3、424.61、413.74、394.81、407.02、385.81、452.89、410.92 | 405.20 | 452.89 | 1 / 1 |
| optional-invoice-missing | 738.5、698.27、681.62 | 432.61、447.14、340.36、312.71、349.26、441.1、383.77、344.81、426.23、434.99、379.95、386.62、399.88、446.21、355.98、384.83、422.68、350.59、399.87、363.34 | 385.73 | 446.21 | 0 / 0 |
| optional-invoice-empty | 815.2、703.23、664 | 418.51、427.67、359.12、331.2、324.87、429.45、361.2、442.2、401.16、403.77、387.55、349.32、416.46、447.05、342.57、409.72、400.18、421.24、379.43、451.7 | 402.47 | 447.05 | 1 / 1 |
| optional-invoice-error | 726.07、692.32、615.17 | 401.89、436.53、333.33、362.53、342.8、398.17、365.54、422.4、403.86、439.57、352.77、336.76、415.72、395.73、374.09、329.75、403.5、374.9、440.41、393.15 | 394.44 | 439.57 | 1 / 1 |

正常页返回表格内容，空页返回空数组，不存在的页返回明确错误。三者均只声明并调用一次。未授权分支在第一个请求中没有声明表格工具，也没有工具回执。各轮均未发现重复调用。本次只有观测和断言变化，无产品性能优化主张。

## 复验命令

在 d6fc521 上运行类型检查通过。集成分片 2 与完整资源文件同时执行时，all-five 报 provider_transport_error。保留首次失败。停止并行执行该文件，保持代码不变，再运行 `bun --no-env-file run scripts/test.ts integration --pr 2`。501 项通过，26 项条件跳过，0 失败。未证实传输错误的根因。

```powershell
bun --no-env-file test --isolate --timeout 30000 -t optional-invoice- ./tests/core/resources/resources.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 --rerun-each 21 -t optional-invoice- ./tests/core/resources/resources.integration.test.ts
bun --no-env-file test --isolate --timeout 30000 ./tests/core/resources/resources.integration.test.ts
node node_modules/@playwright/test/cli.js test tests/desktop/resources.e2e.test.ts --workers=1 --reporter=line --output=test-results/fm003
```

每轮测试按 cleanupResources 关闭应用、回环服务与临时目录。未将请求正文、认证信息或私人材料写入公开证据。远程 CI 未执行。
