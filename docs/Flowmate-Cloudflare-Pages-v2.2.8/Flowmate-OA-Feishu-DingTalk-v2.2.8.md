# Flowmate × 飞书与钉钉｜企业 OA 独立接入方案 v2.2.8

2026-12-23　·　对应 Flowmate v2.2.8　·　实施设计与生产试点手册（公开脱敏版）

> 本文已用占位符替换真实应用、模板、控件、选项、实例和请求标识。示例不能用于真实送审。联调时由授权人员从本企业的应用后台核对配置。

## 3,680 元调试结论与恢复步骤

**状态为创建失败，查重未发现实例。** 2026 年 12 月 23 日，使用国内钉钉开放平台内置调试台与独立测试组织的 Flowmate 应用。正式表单只允许本人发起，本次限定本人在手机操作。未获取实例号，因此无法查询审批意见、认定通过或驳回，也没有触发付款。禁止使用相同金额的静态模拟单替代真实回执。

| 校验 | 本次实际结果 | 信任边界 |
|---|---|---|
| 应用 | 模板读、实例读、实例写均为已开通 | 不额外开通通讯录或模板写入。应用身份由调试台选择，业务服务未使用明文密钥 |
| 正式模板 | `PUBLISHED`，`PRIVATE`，`inner`，模板编码与管理页一致，13 个组件 | 发起人取独立测试团队中唯一成员的员工 UserID，和模板创建人一致，不使用手机号替代 |
| 用户与规则 | 流程预测成功。首节点 `target_originator`、`MANUAL`，审批人匹配本人 | 抄送为可选 `target_select`，无其他收件人。预测成功只证明规则可解析 |
| 实际创建 | 同一业务引用发出 5 次有差异的人工调试请求，均返回 `processInstanceStartFailed`。末次响应头 HTTP 400，未返回 `instanceId` | “API调试请求成功”只表示调试台收到响应。禁止根据提示、HTTP 状态或列表查询的 success 推断创建成功 |
| 查重 | 每次失败后均查原模板，最后又做一次延迟查询。六次均返回 `success=true` 且 `result.list=[]`，未见后续游标 | 只说明查询窗口内没有查到可见实例。不同于有终态的驳回。维护外发锁并保留原申请 |
| 官方排错 | 钉钉开放平台搜索 → 排查错误，按首个 Request ID 查询，重试后仍未得到具体诊断 | 当前根因未定。没有证据指向企业认证、限额、金额或具体字段。没有向第三方提交工单 |

### 实际字段与模板控件映射

业务引用为 `FM-DT-20261223-001`。下表是这笔请求的数据，和后文 1 元构建器示例、模拟退回单分开。控件编号只对当前测试模板有效，重新发布后读取实际结构比较。UserID、密钥和令牌不写入交付物。

| 字段 | 钉钉组件 ID | 本次输入 |
|---|---|---|
| 业务单号 | `DT_FIELD_01` | FM-DT-20261223-001 |
| 报销事由 | `DT_FIELD_02` | 【模拟测试】项目异地调研住宿费 4 晚，不付款、不入账 |
| 发票号码 | `DT_FIELD_03` | DEMO-DT-20261223-001 |
| 发票类型 | `DT_FIELD_04` | 电子普通发票 |
| 开票日期 | `DT_FIELD_05` | 2026-12-23，按天 |
| 销售方 | `DT_FIELD_06` | Flowmate 模拟酒店（虚构） |
| 报销金额 | `DT_FIELD_07` | 字符串 `3680.00`，内部按 368000 分处理 |
| 费用类别 | `DT_FIELD_08` | 差旅费 |
| AI 复核结果 | `DT_FIELD_09` | 复核通过，模拟字段 |
| 风险等级 | `DT_FIELD_10` | 低风险，模拟字段 |
| AI 复核报告 | `DT_FIELD_11` | 模拟复核：4 晚 × 920.00 元 = 3,680.00 元，与测试申请金额一致。无真实交易，未做税务验真。 |
| 发票附件 | `DT_FIELD_12` | 选填，整项省略 |
| 备注 | `DT_FIELD_13` | 仅用于钉钉 OA 接口联调。请本人在手机填写测试意见。严禁付款、入账或实际报销。 |

### 请求追踪与避免重复

以下仅作排障记录。五次均是同一业务申请，本次没有批量重试任务，也不应将变体按顺序编写进生产代码。每次变化前均确认前一次请求明确失败且列表查无实例。业务引用是自定义字段，不能提供平台去重保证。

| 次序 | 请求的差异 | 钉钉 requestid |
|---|---|---|
| 1 | 使用原审批流、根部门参数 -1、控件 id/name/value | `EXAMPLE_REQUEST_01` |
| 2 | 补充 microappAgentId，控件使用 name/value | `EXAMPLE_REQUEST_02` |
| 3 | 原单数据不变，使用通讯录根部门编号 1 进行对照，事先验证预测仍指向本人 | `EXAMPLE_REQUEST_03` |
| 4 | 仅为对照，使用 approvers 明确指定本人为单人审批，省略 deptId。该模式覆盖本次默认路由，没有改写已发布模板 | `EXAMPLE_REQUEST_04` |
| 5 | 复用模板、根部门参数 -1、应用 AgentId、控件类型和 ID，可选抄送节点指定空名单 | `EXAMPLE_REQUEST_05` |

末次服务端响应时间为北京时间 2026-12-23 16:27:10。下列两个请求结果来自不同操作，绝不能将查询成功当作创建成功。不要将 requestid 作为实例号。

```json
{
  "create": {
    "http": 400,
    "code": "processInstanceStartFailed",
    "message": "创建审批实例失败",
    "requestid": "EXAMPLE_REQUEST_05"
  },
  "query": { "result": { "list": [] }, "success": true }
}
```

### 只读复核与恢复条件

在[获取审批实例 ID 列表](https://open.dingtalk.com/document/development/obtain-an-approval-list-of-instance-ids)选择同一测试应用，调用 `POST /v1.0/workflow/processes/instanceIds/query`。以下参数覆盖北京时间 12 月 23 日零点至 25 日零点，未指定用户或状态筛选，避免漏掉已经终止或已通过的单。后续排查需把窗口延长到实际核验时间。

```json
{
  "processCode": "DINGTALK_PROCESS_CODE",
  "startTime": 1797955200000,
  "endTime": 1798128000000,
  "nextToken": 0,
  "maxResults": 20
}
```

1. 先检查钉钉原生「我发起的」与「待我审批」，再按上述参数查询，若有下一页则按返回游标继续。出现候选时，使用[单实例详情](https://open.dingtalk.com/document/development/obtains-the-details-of-a-single-approval-instance-pop)按实例号核对模板、本人、业务引用、时间与 368000 分金额。多条命中时锁定并人工核对，不能只取最新一条。
2. 若唯一匹配已存在，立即停止创建并绑定原实例。若零命中，向钉钉开发支持提供下一节的脱敏问题描述，确认根因和后台有无已落库实例。在有新证据之前不再尝试更多写请求。不要自行更换组织、扩大可见范围、把审批改成自动同意或改为另一位审批人。
3. 平台确认没有实例且问题排除后，按最新[表单定义](https://open.dingtalk.com/document/development/obtain-the-form-schema)和[流程预测](https://open.dingtalk.com/document/development/approval-process-prediction)复核。仅在原申请仍有效时用[发起审批实例](https://open.dingtalk.com/document/development/create-an-approval-instance)按模板送审一次，保留无付款说明。当前发起接口的根部门说明为 -1，对照参数 1 不作为生产默认值。
4. 只有拿到真实实例号且查询到待审批任务，才通知本人到手机审批。本人决定同意或驳回并填写意见。再次查同一实例，记录平台原始状态、结果、操作者、意见与时间。通过仅表示 OA 通过。核对同一工作区、事项、审批单、会话和票据的投影版本后才标记回写完成。
5. 当前单据在私有端的目标状态是「创建失败，待核验」，持续事项保持打开。公开回放不会自动创建本机记录。生产门禁、试点限额和凭据挂载不因这次测试而放宽。

### 可提交给钉钉开发支持的排障描述

> 企业内部应用在独立单人测试组织中调用 POST /v1.0/workflow/processInstances，2026-12-23 16:27:10（北京时间）返回 HTTP 400，业务码 processInstanceStartFailed，Request ID 为 EXAMPLE_REQUEST_05。应用已有工作流实例读写和模板读权限。表单已发布，流程预测能定位唯一人工审批人，列表未查到该模板下的实例。请按 Request ID 核实实际失败阶段、内部异常、是否产生实例及建议修复项。该申请是无付款的测试单。

仅在官方支持渠道提供必要信息。不要提供 App Secret、访问令牌、Cookie、个人账号截图或真实发票。


## v2.2.8｜本次配置单与接入步骤

**内部联调资料。** 这份文档登记两个测试应用、已发布的原生表单和一笔飞书模拟单。只将静态 ZIP 上传到 Pages。密钥在各自开发后台保管，正文和站点均没有 Secret 明文。下文旧版操作与测试保留作为基线，测试租户的实际控件、权限和实例以本节为准。

### 1. 先区分应用 ID、调用凭据和审批模板 ID

| 配置项 | 飞书国内自建应用 | 钉钉企业内部应用 |
|---|---|---|
| 应用入口 | [飞书应用后台](https://open.feishu.cn/app) | [钉钉凭证与基础信息](https://open-dev.dingtalk.com/) |
| App ID | `FEISHU_APP_ID` | `DINGTALK_APP_ID` |
| 换取令牌使用的标识 | `app_id = FEISHU_APP_ID` | `appKey = DINGTALK_CLIENT_ID`，控制台称 Client ID |
| App Secret 取值 | 凭证与基础信息 → App Secret，送入私有连接器的 `app_secret` | 凭证与基础信息 → Client Secret（AppSecret），送入私有连接器的 `appSecret` |
| 应用辅助标识 | 用户绑定用本应用的 open_id | AgentId 为 `DINGTALK_AGENT_ID`。不能用作 appKey、部门编号或用户编号 |
| 版本与范围 | 1.0.0 已发布，单人联调 | Flowmate 联调的测试组织，1.0.0 发布成功，仅我可见 |
| 模板 | Flowmate 发票报销审批 | 业务管理 → Flowmate 发票报销审批 |
| 正式模板标识 | `approval_code = FEISHU_APPROVAL_CODE` | `processCode = DINGTALK_PROCESS_CODE` |
| 权限记录 | `approval:definition` 和 `approval:instance`，不授予处理任务的权限 | 已开通 `Workflow.Form.Read`、`Workflow.Instance.Read`、`Workflow.Instance.Write`。 |
| 实证 | 调试台读模板、发起、手机人工通过、回查详情已核对 | 已调取模板与流程预测，并查询实例列表。实际创建未成功，尚不能查单据详情 |

**钉钉配置如何复查。** 打开[企业管理后台](https://oa.dingtalk.com/)，确认选中 Flowmate 测试组织。依次打开工作台 → 应用管理 → 搜索 OA审批 → 进入 → 表单管理 → 业务管理。打开唯一同名表单。首次发布提示「判断对象不为空失败」，随后从管理列表重新进入确认正式 ID 已生成、流程 V1 启用中。重新设置高级选项后钉钉明确返回「发布成功」。以表中正式编号为准，丢弃初建草稿 ID。

- 发起范围仅本人，表单管理沿用组织 OA 管理员。人工节点选择「发起人自己」，关闭同人自动通过、重复审批人自动去重、提交后再指定审批人、发起人分享到群聊或私聊。未指定固定抄送人，联调时自选抄送留空。金额小数位为 2，关联支付关闭。
- 审批意见必填，审批人填写通过依据或驳回原因。测试组织允许自审以验证手机待办。进入企业试点前应拆分发起人和财务审批人，测试越权、离职转交及撤回，阻断自审。应用仅本人可见不等于所有服务端权限只覆盖个人数据。服务端再校验组织、用户、模板和工作区。
- 钉钉把创建、同意或拒绝、撤销和下载附件放入同一组 `Workflow.Instance.Write`。本人已授权在独立测试组织开通该组，已复查为已开通。业务端仍默认禁止写入。 不开通表单写入或高级权限。连接器只允许模板读取、创建授权范围内的申请和查询详情，禁用自动代批、付款与附件下载。可先在钉钉客户端手工发起测试单，使用已知实例号验证只读查询。
- 两家应用都未向公开站点注入密钥。平台已发布和业务服务上线要分别验收。真实回调、订阅、长期运行和关机补查均须另测。

### 2. Windows 私有密钥交付

只能从上述两个应用各自的凭证页查看或复制现有值。通过平台要求的本人验证即可，无需重置密钥。不要把密钥贴回聊天、截图、前端环境变量、命令历史或公开包。钉钉令牌接口的 appKey 用 Client ID，配套使用同一应用的 Client Secret。详见[钉钉凭证说明](https://open-dingtalk.github.io/developerpedia/docs/learn/permission/intro/permission-glossary/)。

在个人电脑的 PowerShell 7 中运行下段代码，逐次粘贴密钥到隐藏输入框。示例建立一个仅当前 Windows 帐号访问的新目录，**文件为受 ACL 保护的明文**。正式环境优先使用密钥管理服务。若目录已存在，本段会停止，避免覆盖已有部署。运行前关闭剪贴板云同步和历史记录。Secret 若泄露应在对应平台单独轮换。

```powershell
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Flowmate-oa-test-secrets'
if (Test-Path -LiteralPath $dir) { throw '目录已存在，请核对现有配置' }
New-Item -ItemType Directory -Path $dir | Out-Null
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
icacls.exe $dir /inheritance:r /grant:r "*${sid}:(OI)(CI)F" | Out-Null
if ($LASTEXITCODE -ne 0) { throw '目录权限设置失败，未写入密钥' }
function Save-FlowmateCredential([string]$Name, [string]$Label) {
    $sec = Read-Host -Prompt $Label -AsSecureString
    try {
        if ($sec.Length -eq 0) { throw '凭据不能为空' }
        [IO.File]::WriteAllText((Join-Path $dir $Name),
            [Net.NetworkCredential]::new('', $sec).Password,
            [Text.UTF8Encoding]::new($false))
    } finally {
        $sec.Dispose()
        Set-Clipboard -Value ''
    }
}
[IO.File]::WriteAllText((Join-Path $dir 'feishu_app_id'), 'FEISHU_APP_ID')
[IO.File]::WriteAllText((Join-Path $dir 'dingtalk_app_key'), 'DINGTALK_CLIENT_ID')
Save-FlowmateCredential 'feishu_secret' '飞书 App Secret'
Save-FlowmateCredential 'dingtalk_secret' '钉钉 Client Secret'
$env:FLOWMATE_OA_SECRET_DIR = $dir.Replace('\','/')
```

下面是已有 Docker Compose 的合并片段。只给 OA 连接器挂载这四个文件，业务数据库凭证按后文另配。环境变量为建议实现的私有端契约，静态包不读取它们。Docker Desktop 若无法读取挂载文件，应核查目标路径和容器用户，不要开放全员读取。

```yaml
services:
  oa-connector:
    volumes:
      - "${FLOWMATE_OA_SECRET_DIR:?missing secret directory}:/run/oa:ro"
    environment:
      OA_MODE: "disabled"
      OA_WRITE_ENABLED: "false"
      OA_FEISHU_APP_ID_FILE: /run/oa/feishu_app_id
      OA_FEISHU_SECRET_FILE: /run/oa/feishu_secret
      OA_FEISHU_APPROVAL_CODE: FEISHU_APPROVAL_CODE
      OA_DINGTALK_KEY_FILE: /run/oa/dingtalk_app_key
      OA_DINGTALK_SECRET_FILE: /run/oa/dingtalk_secret
      OA_DINGTALK_PROCESS_CODE: DINGTALK_PROCESS_CODE
      OA_AUTOMATIC_APPROVAL: "false"
      OA_ALLOW_ATTACHMENTS: "false"
```

先完成私有端开发与沙箱验证，再按平台单独放行。应用层用单独的组织白名单、本人绑定和单次确认，DB 连接、令牌和平台 Secret 均不得进入模型上下文。密钥只用于服务端换 token，缓存按组织及应用隔离。上述挂载使用 `/run/oa`，文末示例使用 `/run/secrets`，从中选用一套与实际挂载一致的路径。


### 3. 从真实模板构建两份请求

两端均为 11 个必填项和 2 个可选项。钉钉列已通过模板 API 核对，实际 ID 见文首。每次派发前再次核对结构，不用控件顺序、不拿飞书 widget 填钉钉。

| 业务字段 | 飞书实际控件 ID / 类型 | 钉钉标题 / 控件 | 测试值与限制 |
|---|---|---|---|
| claimRef | FS_FIELD_01 / input | 业务单号 / 单行 | 每轮有唯一可查引用 |
| purpose | FS_FIELD_02 / input | 报销事由 / 单行 | 差旅住宿费，测试不付款 |
| invoiceNo | FS_FIELD_03 / input | 发票号码 / 单行 | 文本保留前导零 |
| invoiceType | FS_FIELD_04 / radioV2 | 发票类型 / 单选 | 电子普通发票，钉钉另有电子专用发票、其他 |
| issueDate | FS_FIELD_05 / date | 开票日期 / 日期 | 飞书用 2026-12-23T00:00:00+08:00，钉钉按年-月-日 |
| seller | FS_FIELD_06 / input | 销售方 / 单行 | 虚构供应商 |
| amountMinor | FS_FIELD_07 / amount | 报销金额 / 金额 | 128000 分投影为 1280.00，币种 CNY |
| category | FS_FIELD_08 / radioV2 | 费用类别 / 单选 | 差旅费，钉钉另有办公费、其他 |
| review | FS_FIELD_09 / radioV2 | AI 复核结果 / 单选 | 复核通过，钉钉另有待补充、复核不通过 |
| risk | FS_FIELD_10 / radioV2 | 风险等级 / 单选 | 低风险，钉钉另有中风险、高风险 |
| report | FS_FIELD_11 / textarea | AI 复核报告 / 多行 | 2 晚 × 640，与票面合计一致，未真验 |
| files | FS_FIELD_12 / attachmentV2 | 发票附件 / 附件 | 选填。首轮省略整个控件 |
| note | FS_FIELD_13 / textarea | 备注 / 多行 | 选填。联调单，不入账、不付款 |

**飞书实际选项。** 电子普通发票对应 `FS_OPTION_01`，差旅费对应 `FS_OPTION_02`，复核通过对应 `FS_OPTION_03`，低风险对应 `FS_OPTION_04`。仅对表中已核验模板有效。改版或克隆后重新取定义，按 ID 和类型校验。其他选项未验证时禁止用中文标签猜编码。

**示例构建器。** 以下代码只构造请求体，不会发单。输入的申请人、部门和 UUID 均由受信任的后端从已确认的意图中加载。示例取 1 元无附件验收单，禁止复用历史单号和 UUID。平台字段和控件编码须在各自调试台二次确认。

```js
function makePilotBodies(intent, ddFields) {
  const rows = [
    ['业务单号', '17980095345080001', 'input', intent.publicRef],
    ['报销事由', '17980095419430001', 'input', '模拟差旅报销，不付款'],
    ['发票号码', '17980095423230001', 'input', intent.testInvoice],
    ['发票类型', '17980095426910001', 'radioV2', '电子普通发票', 'FS_OPTION_01'],
    ['开票日期', '17980095585140001', 'date', '2026-12-23', '2026-12-23T00:00:00+08:00'],
    ['销售方', '17980095748890001', 'input', '模拟供应商'],
    ['报销金额', '17980095752760001', 'amount', '1.00'],
    ['费用类别', '17980096055250001', 'radioV2', '差旅费', 'FS_OPTION_02'],
    ['AI 复核结果', '17980096072060001', 'radioV2', '复核通过', 'FS_OPTION_03'],
    ['风险等级', '17980096082830001', 'radioV2', '低风险', 'FS_OPTION_04'],
    ['AI 复核报告', '17980096088350001', 'textarea', '1 项 × 1 元，合计 1 元。仅供联调，未真验。'],
    ['备注', '17980096179450001', 'textarea', '不付款、不入账']
  ]
  if (!intent.publicRef || !intent.testInvoice || intent.amountMinor !== 100 ||
      intent.currency !== 'CNY') throw Error('仅限 1 元联调单')
  if (intent.provider === 'feishu' && intent.openId && intent.uuid) {
    return {
      approval_code: 'FEISHU_APPROVAL_CODE',
      open_id: intent.openId, uuid: intent.uuid,
      form: JSON.stringify(rows.map(([, suffix, type, value, fsValue]) => ({
        id: 'widget' + suffix, type, value: fsValue ?? value,
        ...(type === 'amount' ? { currency: 'CNY' } : {})
      })))
    }
  }
  if (intent.provider !== 'dingtalk' || !intent.userId ||
      !Number.isSafeInteger(intent.deptId)) throw Error('缺失平台或身份')
  return {
    processCode: 'DINGTALK_PROCESS_CODE',
    originatorUserId: intent.userId, deptId: intent.deptId,
    formComponentValues: rows.map(([name, , , value]) => {
      const fields = ddFields.filter(f => f.label === name)
      if (fields.length !== 1 || !fields[0].id) throw Error('控件不唯一或缺失 ' + name)
      return { id: fields[0].id, name, value }
    })
  }
}
```

`ddFields` 是经过校验的扁平表单属性列表。先核对组件类型、选项集、必填性、版本指纹以及控制台要求的额外字段，再调用构建器。禁止将同一业务同时送给两家平台。审批定义改动后使旧确认失效。真实试点还需财务人员确认金额和风险，样例构建器不可直接用于生产。

### 4. 平台验证与剩余工作

**飞书已核验的样本。** 北京时间 2026-12-23 15:27:31 发起，15:28:11 人工通过，平台时间差约 39.97 秒。业务单号 `EXAMPLE_REFERENCE`，飞书流水号 `EXAMPLE_SERIAL`，实例 `EXAMPLE_INSTANCE`。仅供回查，禁止重复投递。

1. 后端用应用凭据换租户令牌。用第 5.1 节的定义接口读取 `approval_code`，核对 13 个控件及应用内发起人。
2. 飞书 API 调试台已用 `open_id`、固定 UUID 和序列化表单创建测试实例。人工核对 2 × 640.00 元并在手机处理。没有发票附件或付款。
3. 按同一实例编码 GET 详情，HTTP 200、业务码 0、`APPROVED`、操作 `PASS`、意见「同意」。核对发起人、UUID、金额、币种和 12 个已填写字段。飞书金额读回时校验 `ext.currency`。无需再次 POST。
4. 将这条结果作为只读比对样本。当前没有证据表明 Flowmate 服务已收取该事件或写入本机 PG，不应伪造成功台账。

**后续私有服务的独立小额测试计划。** 此处的 1 元为开发示例，不得与文首 3,680 元原申请同时发起。本次没有提交 1 元申请。

1. 在[钉钉开放平台](https://open-dev.dingtalk.com/)确认同一组织、同一 Client ID。服务端使用国内站 `POST /v1.0/oauth2/accessToken`，以 `appKey` 与 `appSecret` 换取应用令牌。非令牌接口带 `x-acs-dingtalk-access-token`。仅在该组织保存映射并检查实际可调用范围。
2. 在调试台用 `GET /v1.0/workflow/forms/schemas/processCodes?processCode=DINGTALK_PROCESS_CODE` 获取正式表单，记录标题、控件 ID 和类型。核对所属组织的员工 userId、实际部门 deptId 和可见范围。不要以手机号、飞书 open_id 或 AgentId 代替。没有通讯录读权限时，优先从已授权的管理界面登记单人映射。
3. 只有在平台写权限已开通、服务端放行且用户确认本次测试后，才调用 `POST /v1.0/workflow/processInstances`。单笔 1.00 元、无附件、无抄送、无付款。保存返回的实例号，若回包丢失，用时间、发起人、模板及唯一业务引用补查，禁止直接重发。
4. 手机核对确有待办，填写「测试通过，不付款」。以 `GET /v1.0/workflow/processInstances?processInstanceId=原实例号` 查原实例。按响应结构核对 `result.status`、`result.result` 和操作日志。只有 `COMPLETED + agree` 可写通过，`COMPLETED + refuse` 为驳回，非终态继续等待。缺失意见保持结果来源和「意见待核验」，不能伪造意见。
5. 另开一张负例，手动驳回「缺少付款凭证」。补正建新轮次，检查旧事件不会覆盖新状态。确认业务申请、票据、事项和绑定会话共用新的结果版本。模拟断网、重复投递、主机关机后恢复，核对每轮至多一笔远端实例。每次保留脱敏的 traceId、平台请求号和结果摘要。

**运行策略。** 首轮优先按实例主动查询，不要求公网入站。后续采用事件时仍以主动读详情确认，通知只触发同步。关机期间本机不能接收事件，恢复时扫描所有非终态与未知结果，按原实例核验，缺少唯一证据时转人工。出现组织不一致、自动同意、越权或重复建单，立即关闭外发并保留只读核查。不能用静态包内的通过按钮代替原生审批。


## v2.2.6 历史验收记录

> 本节的浏览器、设计稿和金额数据均为上版存档。新版改动和复测范围见文首。


在 Chrome 中，从桌面端、B 端、C 端、移动端各选一份独立测试 PDF。四张发票均为未税 200 元、税额 18 元、价税合计 218 元，票号各不相同。每次先故意将合计填为 200 元，检查错误提示和禁用状态，再改为 218 元并人工确认。经由真实文件选择器、持续事项、模拟企业审批、原票回写和会话联查，四条流程均已走通。金额相同仍能按业务标识区分记录。

### 四端实测记录

| Chrome 入口与视口 | 发票 / 事项 | 申请 / 会话 | 模拟回执 | 实测结果 |
|---|---|---|---|---|
| 桌面端 1363 × 936 | FP-1004 / W50 | FM-238 / S10238 | 飞书 FS-838 | 桌面通过时，B 端已打开的驳回弹窗失效。两端读到相同意见 |
| B 端 1090 × 844 | FP-1005 / W51 | FM-239 / S10239 | 钉钉 DT-839-v2 | 驳回“缺合同附件”后事项待补件。重新送审后申请为 v2、票据仍为 v1，最终已完成 |
| C 端 1140 × 844 | FP-1006 / W52 | FM-242 / S10242 | 飞书 FS-842 | 创建超时后无唯一匹配时保持锁定，查回原实例后新增提交 0，审批通过 |
| 手机 390 × 844 | FP-1007 / W53 | FM-243 / S10243 | 钉钉 DT-843 | 演练离线通过时只显示待核验，补查后原票、事项和助手均显示意见。另用 320 × 844 检查深色详情和重复事件 |

这批编号来自同一个已使用的测试工作区。FM-240 和 FM-241 已被预置案例占用。全新工作区会采用不同号码，按页面展示的关联关系核对即可。四张新票通过金额为 **872 元**。加上同工作区在上一版验证时已通过的两张 113 元票，重载后的汇总为 **6 张通过、1,098 元**。另有 1 张待复核。打开待处理筛选只显示 FP-1003。以上金额均为测试数据。

### 设计和测试证据

- [Figma · 四端关键组件](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou?node-id=1-2) 保存了桌面复核、B 端事项、C 端发起和手机回写四个独立组件样例。各样例展示不同平台选择，不能把四个组件的预置号码当作一笔真实跨平台申请。
- [Figma · 四张同额发票的回写对照](https://www.figma.com/design/KR5KqPfflpd4mqWJzkzzou?node-id=2-2) 根据上述 Chrome 实测编号与意见，在同一套组件和样式上复现四种回执，便于比较亮暗配色、金额和状态层级。两块板都是界面校对稿，不是线上运行记录。
- 两块校对板均由 Figma 官方页面导入工具确认写入。受 Starter 调用额度限制，未能回读 Figma 截图或节点元数据。间距、折行、按钮遮挡和颜色检查以 Chrome 实际渲染为准，尚未完成 Figma 与页面的逐像素叠图。临时校对页、导入脚本、测试 PDF 都未装入部署包。
- 受管预览使用同一 Chrome 浏览器来源。手机检查通过限定视口的独立 `/mobile/` 入口完成，未使用实体手机。没有验证相机、软键盘、iOS 安全区和跨设备同步。所有飞书、钉钉操作均是演示，不会访问真实企业或发出付款。


### 回写约束与本次修改

```mermaid
sequenceDiagram
  participant UI as 四端工作台
  participant DB as 工作区记录
  participant OA as 模拟审批
  participant Other as 同源另一标签页
  UI->>DB: 接受已核票面，建立 W 与票项
  UI->>DB: 冻结来源，创建 FM 和 S
  UI->>OA: 本人确认后发起
  alt 提交超时或离线
    OA-->>DB: 结果未知，锁定原申请
    UI->>OA: 按原实例补查
  else 直接返回决定
    OA-->>DB: 状态、意见、实例、审批版本
  end
  DB->>DB: 校验来源与版本，写回票据和事项
  DB-->>UI: 根据 FM 和 S 展示流转记录
  DB-->>Other: 通知后读取新版本
  Other->>Other: 过期审批窗口禁止提交
```

| 需要避免的情况 | 静态实现 | 生产验收要求 |
|---|---|---|
| 有两张相同金额的票，意见写到另一张 | 以事项、票项、票据版本联查并比对金额。新建草稿时二次校验接受状态，禁止同来源再建 | 数据库强制租户、费用权益与授权范围唯一性，跨用户错读返回拒绝 |
| 同一审批已经在另一端完成，旧窗口仍允许驳回 | 比对实例、版本、状态，按钮失效。读写事务检查 revision | 服务端验证当前操作者、任务和版本。过期决定返回 409 或 412，重新拉取 |
| 驳回后出现两份逻辑申请 | 保留 FM 和 S，原审批入历史，新版本取新实例。只补说明时票面版本不变 | 迟到的 v1 事件只进审计，禁止覆盖 v2。变更金额须重新复核及确认 |
| 超时后重发或重复回调 | 未查到唯一候选时保持待核验。相同回执不会再向事项追加完成消息 | 事件唯一索引、发件箱操作幂等、版本锁与补偿查询必须在后端落地 |
| 单据、会话和列表更新时间不同 | 在同一次浏览器存储写入前生成票项、原票和事项状态。当前页主动更新，其他页按通知或重新聚焦回读 | 服务端事务提交后发变更通知，跨设备按序号增量查询，离线需要补拉 |

**浏览器边界。** 同源多标签页通过存储事件提示新版本，写入页另行更新。详见 [MDN 的 storage 事件说明](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event)。若两个标签页同时提交旧版本，最终以存储事务为准。不同设备、浏览器配置或域名不共享此机制。

**接入次序。** 无企业环境时，保留当前模拟器。获得授权后先通过只读接口核对四组对应关系，再开放逐笔创建。每个平台至少独立重跑正常通过、驳回重审、创建超时未命中与离线补查。以企业平台返回的实例详情作最终判断。上面的测试号码及审批意见不得写入企业租户。

## v2.2.6｜把审批结果写回原票和原事项

**历史背景。** v2.2.4 的会话绑定只覆盖审批域。它可以从已接受的部分事项票项创建申请，但普通上传记录没有衔接这些票项。自 v2.2.5 起，项目将文件登记、人工复核、持续事项、审批申请、对话和结果回写串成一条可操作的静态流程。没有企业租户也可演示。下面的网关接口、PostgreSQL 事务和平台凭证是生产实施要求，公开 Pages 包没有这些权限。

### 干净工作区的自动化回归示例

打开任意入口的「OA 审批 → 发票复核」。选择测试文件并填写票面信息，或使用内置样例。勾选核对，点击「复核通过并创建持续事项 → 查看持续事项 → 发起审批」。核对锁定的来源，选择飞书或钉钉，生成草稿并二次确认。再用「驳回 → 重新送审 → 审批通过」或「离线期间通过 → 核验原单」。从详情返回票据、持续事项和会话，核对同一笔金额和历次意见。

| 端 | 独立入口 | 本版回归覆盖 |
|---|---|---|
| 桌面端 | `/` 的发票 | 文件 → 飞书驳回、补件再审 → 核对右侧对话与票据。第二张用钉钉演练超时 |
| B 端 | `/b/` 的发票台账 | 第一张走钉钉，第二张走飞书。额外检查批量样例中的另一张票保持独立 |
| C 端 | `/c/` 的票据复核 | 从个人资料发起飞书，检查源票与历史。第二张钉钉审批离线补查 |
| 移动端 | `/mobile/` 的拍照 / 上传 | 钉钉审批后切助手检查意见，再回原单。第二张飞书审批超时后核验 |

以上是对 ZIP 解压产物运行的 React 组件交互与模拟存储测试，使用测试 PNG 和合成票面。未连企业、未测真机拍照。公开包只在当前页面读取测试原件，不上传或长期保存原件。已复核发票冻结字段，驳回重审只能补充说明。下列生产扩展覆盖换票、重新核验和真实事件。

### 一组能逐项核对的标识

| 对象 | 同一笔业务的样例 | 不变量 |
|---|---|---|
| 发票与来源 | FP-1001，票面 v1，未税 20000 分，税额 1800 分 | 金额必须等于 21800 分。文件名只用于展示 |
| 持续事项及接受凭证 | W48 / FP-1001 / v1 | 票项须被授权并已接受。生产再校验原处置请求号与费用登记 |
| 逻辑申请和会话 | FM-236、S10236 | 草稿即建绑定。重命名、隐藏、驳回和复审均不能修改对应关系 |
| 企业审批实例 | 飞书模拟 FS-836，复审 FS-836-v2 | 同一申请下按审批版本保存实例。钉钉样例使用 DT 前缀。真实平台必须保存其返回的原始 ID |
| 最终意见 | v1 缺行程单，v2 已补交并同意 | 票据仍是 v1。审批升到 v2。历史只追加，当前状态取核验后的最新版本 |

编号为无其他新申请时的演示值。生产用稳定 ID 和唯一索引，不用自增展示号推导会话 ID，亦不解析界面上的来源字符串。票据主键需带组织、工作区及所有者授权。按费用权益在租户范围独占，跨工作区重复报销只能返回不可重复申请，不泄露其他申请人的资料。

### 生产接入的增量契约

前缀为 `/api/v2/workspaces/{workspaceId}`。以下为 Flowmate **拟增内部接口**，`/oa` 开头的后续操作沿用第 5.3 节。服务端从登录态取用户和租户，每次重新检查权限。前端不得指定最终审批人、写死平台实例或提交实付金额。

| 操作 | 输入与写入责任 | 返回与异常 |
|---|---|---|
| `POST /invoices` | 传文件或内网已登记原件引用，附 Idempotency-Key。隔离存放，校验大小、类型、恶意内容，计算内容指纹 | 201 invoiceId、documentVersion、状态。重复按授权返回原对象，413 超限，415 类型不符 |
| `POST /invoices/{id}/reviews` | If-Match 绑定票面版本，提交票号、销售方、金额分、差错说明及 ACCEPT 或 RETURN。复核员显式确认 | 退回只留补件任务。接受时冻结票面、生成处置凭证与关联事项。409 同费用占用，412 版本变化，422 价税不符 |
| `GET /invoices/{id}/trace` | 对当前成员按来源联查票面、事项、申请、平台版本与会话 | 返回可见字段、状态序号、最近一次核验时间和允许动作。查不到关联时标记待查，禁止按金额猜测 |
| `POST /oa/drafts` | workId、itemId、dispositionRequestId、provider、purpose。按已接受凭证从服务端重算金额 | 201 申请和会话。相同幂等键相同内容返回原结果，换平台抢占同一费用返回 409 |
| `POST /oa/drafts/{id}/preview` 与 `.../confirm` | 确认绑定当前票面、模板、平台、金额、申请版本与本人身份 | 提交意图入库后返回 202。不得把入队当作审批通过 |
| `POST /oa/claims/{id}/reconcile` | 仅查询原平台，核对连接、模板、发起人、实例、金额与审批版本 | 没有唯一匹配则保持待核验。唯一匹配后写回，永远不从核验路径创建实例 |

示例为网关拟返回的已核验视图，便于前端和适配器做契约测试。脱敏并使用模拟标识。

```json
{
  "workspaceId": "demo-finance",
  "invoiceId": "FP-1001",
  "documentVersion": 1,
  "review": "ACCEPTED",
  "amountMinor": 21800,
  "currency": "CNY",
  "workId": "W48",
  "workState": "COMPLETED",
  "claimId": "FM-236",
  "sessionId": "S10236",
  "provider": "feishu",
  "approvalVersion": 2,
  "instanceId": "FS-836-v2",
  "instanceState": "APPROVED",
  "comment": "金额一致，同意报销",
  "projectionRevision": 9,
  "paymentInitiated": false
}
```

### 原单回写事务与恢复

```mermaid
flowchart TD
  A["飞书事件或钉钉事件"] --> B["验签或校验通道，收件箱去重"]
  B --> C["查询原平台实例及操作历史"]
  D["超时、重启或人工补查"] --> C
  C --> E{"实例、费用、版本与主体匹配"}
  E -->|否| F["记录异常，停止推进，财务核对"]
  E -->|是| G{"属于当前版本且具备有效状态"}
  G -->|旧实例或重复| H["保留审计，不改当前结论"]
  G -->|是| I["事务更新申请、票项、事项、回执和通知"]
  I --> J["按序号拉取授权视图"]
  J --> K["发票与持续事项"]
  J --> L["审批单与会话"]
```

1. **接收。** 平台事件只触发复查。连接、事件 ID 和租户组成收件箱唯一键。某一节点同意、用户评论、已结束和全流程通过分别建模。钉钉须同时核对流程状态和结果，缺少权威意见时显示“平台未返回”，不得用模型补写。参见[飞书审批实例事件](https://open.feishu.cn/document/ukTMukTMukTM/uIDO24iM4YjLygjN/event/common-event/approval-instance-event)和[钉钉获取单个审批实例详情](https://open.dingtalk.com/document/development/get-details-single-approval-instance)。
2. **归属。** 先按连接与实例查询 `oa_instance`，再沿版本找到 `oa_claim_item` 及原接受凭证。锁定当前申请，比较 revision，核对票面版本和金额。冲突进入人工复核。如果来源缺失，不给旧单补造凭证。
3. **提交。** 在同一 PG 事务写入核验观察、决定与意见、版本记录、发票的审批投影、事项票项及审计发件箱。以申请版本、实例与有意义的状态变化去重，多票事项仅在全部必需票项完成时结案。若事项存储独立，用事务发件箱可靠投递、目标侧幂等消费和待同步标记，不承诺分布式原子更新。
4. **展示。** 事务提交后才发布包含 workspaceId、claimId、revision 的变更提示。客户端仅接受递增序号，跳号或断线时按权限重新读取详情。会话展示联查同一份意见与历史。通知不带票面和意见正文。投影落后时展示最后核验时间。
5. **恢复。** Windows 关机时 Worker 停止。平台可继续处理已发实例。重启后先恢复连接、查未决发件箱和原实例，再手动恢复获授权的任务。Pi Durable 从检查点继续，外部已成功但本机未落回执时优先查单，禁止无条件重发。
6. **修订。** 仅补说明时保留原票与事项，重审取得新实例。若金额或原件改变，先撤销旧确认，重新复核、形成新的来源版本、重新确认并关联修订链。已通过后的撤销、红冲等异常另建财务核查事项，不能自动冲账。生产试点不由 Flowmate 代审批人做决定。

### 迁移与上线门槛

- 增量表可增加 `invoice_review_receipt`、`invoice_work_link`、`invoice_approval_projection`。约束租户、来源版本、处置凭证与票项唯一。按 `claim_id + version` 保存历次映射，每条投影记录最后消费序号。申请及会话约束见第 5.5 节。
- 旧单先只读盘点。对可信的唯一来源做关联预演，对无凭证、多候选、同金额冲突分别列出数量。人工抽验通过后启用只读联查，再启用受控创建。公开演示的 IndexedDB 数据不迁移到企业库。
- 各平台独立验收。重点构造同额不同人、重复事件、旧版迟到、断电后补查、重审换实例、并发占用同票、跨租户访问、平台撤销。核对申请数、实例数、投影序号、审计记录及付款调用数。任一串单、错误终态、重复外发或越权即停写，保留只读对账。
- 前端用 Figma 比对票据、事项、审批详情、会话四个组件的同一状态。覆盖深浅色、窄屏、超长意见与不可提交提示。运行日志仅留脱敏 ID、版本和状态。未经企业授权，不得把真实票面和意见导入演示站或设计稿。



## 既有样例回归｜会话、审批单和对话共用一条申请记录

当前交付含可操作的静态站和生产接入设计。无企业账号时可以完成全部前端演示。真实租户仍需企业授权，原生审批由平台授权审批人办理。第 5.5 节说明正式接入后如何在四端一致显示结果。

### 绑定清单

| 工作区会话 | 申请 | 平台与 v1 回执 | 金额 | 本次验证重点 |
|---|---|---|---:|---|
| S98 | FM-231 杭州客户拜访 | 飞书 FS-831 | ¥1,286 | 高铁 626 元、住宿 660 元，核对后决定 |
| S99 | FM-232 办公耗材采购 | 钉钉 DT-832 | ¥384 | 沿原申请核验，修订不跨平台 |
| S100 | FM-233 项目复盘会场地费 | 飞书 FS-833 | ¥860 | 重复事件不重复推进 |
| S101 | FM-234 市内交通报销 | 钉钉 DT-834 | ¥96 | 断线期间通过，查回后显示意见 |
| S102 | FM-240 南京项目住宿报销 | 飞书 FS-840 | ¥1,286 | 驳回、补件、v2 再审，和同金额的 S98 隔离 |
| S103 | FM-241 采购组样品快递费 | 钉钉 DT-841 | ¥68 | 钉钉部门与申请人映射 |
| S10235 | FM-235 资料装订服务 | 飞书 FS-835 | ¥120 | 顾宁的团队单，林舟的桌面和 B 端管理视角可见 |

以上是全新「林舟 / 月末复核」工作区的初始值。六条个人样例均从审批中开始。新增申请自动生成独立会话，演示编号按 10000 加申请序号分配。例：首笔新增 FM-236 对应 S10236。此规则只用于静态站，生产使用持久化的显式绑定。

### 四端验收脚本

1. 打开「OA 审批 → 会话」，在 S102 点击「驳回」，填写“缺少第二晚住宿清单，请补充 12 月 20 日明细”。确认后查看会话行和对话里的 FM-240、FS-840、已驳回、原文和操作人。
2. 点「查看审批单」，在详情点击「重新送审」。填写“已附两晚住宿清单，每晚 643 元，合计 1,286 元”，确认后仍是 S102 和 FM-240。申请变为 v2、审批中，回执更新为 FS-840-v2，当前显示补充说明。
3. 回到审批单列表，找 FM-240 点击「审批通过」。可填写“住宿明细与票面一致，同意本次申请”。确认后两种决定均禁用。空白意见显示“未填写审批意见”，不会自动编造同意理由。
4. 在对话中展开「流转记录」，与审批单详情核对。最新在前，从下往上依次是材料核对、v1 发起、v1 驳回、v2 重新送审、v2 通过。刷新再打开 S102，检查意见仍然可见，S98 未被改变。
5. 移动端在会话行点标题或在详情点「查看对话」进入随身助手，点「查看审批单」回到相同版本。演示跨端交接时，请使用同一浏览器配置、同一网站源、用户及工作区。

桌面端和 B 端管理视角可见团队记录，C 端与移动端仅显示本人的申请。模拟申请人可演练审批角色。生产环境必须按实际授权判断能否审批和查看意见。改名、归档和移除仅影响入口，不丢弃业务绑定。新建草稿时建立新会话，待核验状态禁止再次提交。

**旧版升级。** 原审批单的草稿、终态、实例和修订历史优先保留。旧会话曾独立模拟的审批动作仅在详情「旧版会话演练」查看，不参与当前状态计算，也不自动送审。旧版 FM-231、FM-232 如仍在草稿，先核对并提交。新补的示例编号若已被使用则分配下一个空号。首次成功写入时保存新版结构。需要演示全新样例时使用无痕窗口，避免清空原数据。

不同浏览器与真实手机不共享演示数据库。跨端演练请在同一浏览器配置中打开四个入口。若要从头重演，请使用新的无痕窗口。演示中的意见长度上限为 200 个 UTF-16 代码单元，首尾空白去除，纯空白通过意见标为“未填写审批意见”。该规则不替代企业模板限制。

## 1. 第一次生产验证要回答什么

选一笔已人工复核的费用，先在企业原有审批系统人工发起，Flowmate 只读核对。对账通过后，再让经办人在 Flowmate 确认发起一笔**新的**低额申请。主管在飞书或钉钉内处理，Flowmate 根据实例详情更新审批台账。验证时关闭 Windows，再开机核对原单，看有没有多发、漏单、错人或串工作区。

**建议只选一个财务组，每个平台各用一个企业内部应用和一份专用模板。** 两条通道共用同一套业务规则。一个员工可以在两边都有账号，一笔费用只能走一个平台。先打通飞书，再将同一套契约测试跑在钉钉上，两边分别验收、分别放量。若只有一个企业完成授权，另一边保持关闭。

| 本轮覆盖 | 明确边界 |
|---|---|
| 原生审批 | 飞书审批、钉钉 OA 审批均使用企业现有流程引擎。平台决定审批链，主管在原生客户端处理 |
| Flowmate | 复核、形成草稿、显式确认、发起、关联实例、对账、显示回执、驳回后修订 |
| 人员 | 先做小名单绑定和部门核验，使用现有财务系统的身份会话。没有可信登录之前，生产写入保持关闭 |
| 接收变化 | 首版以主动查询为基线。支持的事件用长连接或 Stream 降低延迟，接收失败仍有查询路径 |
| 不在试点内 | 代人同意、自动付款、过账、批量群发、同步全部通讯录、抓取聊天记录、将票据或审批意见写入长期记忆 |
| 交付状态 | 当前交付技术方案与可操作的静态演示。没有创建企业应用、访问真实单据、发布连接器、修改企业授权或发出任何审批 |

首批用**专用无支付、无自动记账、无外部联动**的审批模板。由财务管理员确认模板在生效前后均无这些动作。不要把同一笔已在人工路径提交的费用再从 Flowmate 提交。若企业现有流程强制带原件，首批先用只读核对，附件链路验收通过再放开写入。

## 2. 源码落点与职责

依据 [Flowmate 主仓库](https://github.com/ChaoDiDiaoAA/Flowmate) 的下列源码片段。短标识为读取到的文件 blob 前缀，链接指向 main。合并前按目标提交复核行号和枚举。自托管 PG 与新的 OA 表为目标实现。

| 已核对的代码 | 现有保障 | 新接入的落点 |
|---|---|---|
| [personal-agent-commands.ts L19–36](https://github.com/ChaoDiDiaoAA/Flowmate/blob/main/packages/contracts/src/personal-agent-commands.ts#L19-L36) · fe418bddf4 | 工作项、补件、处置、查操作、设备与浏览器审批是不同命令 | OA 命令独立定义。设备批准一次与企业审批绝不互换 |
| [repository.ts L648](https://github.com/ChaoDiDiaoAA/Flowmate/blob/main/packages/core/src/personal-agent/repository.ts#L648) · 294d70cfd5 | 按原请求查事项操作结果 | 旧处置不确定先查原操作。OA 使用自己的操作表，禁止混用查询类型 |
| [repository.ts L1188–1216](https://github.com/ChaoDiDiaoAA/Flowmate/blob/main/packages/core/src/personal-agent/repository.ts#L1188-L1216) | disposeItem 先查 prior，再核对工作版本、未处置状态、原接受凭证、文档版本、job、候选 id 与 sequence | 只读已提交的 accepted 处置快照。禁止在原 SQLite 事务里直接请求平台。未关联接受回执不能建 OA 草稿 |
| [cloud-desktop-review.ts L119–132](https://github.com/ChaoDiDiaoAA/Flowmate/blob/main/apps/cloud-desktop-review.ts#L119-L132) · f7d9f1b3c2 | 桌面接受与查询接受结果分离 | 保留原来的人工步骤。OA 发起再做一次带表单摘要的确认 |

建议增量目录如下，每个目录单独测试。此表是开发拆分，ZIP 仅含演示资源。

| 新增目录 | 主要对象与依赖 |
|---|---|
| `packages/contracts/src/oa/` | Zod 严格 DTO、事件、错误码、金额、来源、版本 |
| `packages/core/src/oa/` | Claim、Draft、ApprovalAttempt、Policy、Reconciler。只依赖接口 |
| `packages/integrations/feishu/` 与 `packages/integrations/dingtalk/` | 各自的鉴权、模板解析、提交、详情、分页、事件解码及限流 |
| `apps/oa-connector/` | Windows Docker 内的独立进程。可与现有自托管进程共用网络，独立凭证和许可 |
| `apps/authority/oa/` 与 `db/migrations/oa/` | 工作区授权、事务、只读投影、审计、开关 |
| `tests/oa/{contract,replay,tenant}/` | 录制脱敏响应、重放故障、真实租户试点。默认测试禁网 |

## 3. 实际运行拓扑

```mermaid
flowchart TD
 A["授权桌面或内网 Web"] --> B["Authority 鉴权与处置核对"]
 L["本地 SQLite 工作项"] -->|本人选择交接| B
 B --> C[("自管 PG · 申请与事务发件箱")]
 C --> D["OA Connector · 独立许可"]
 D -->|仅选一个| E["飞书原生审批"]
 D -->|仅选一个| F["钉钉 OA 审批"]
 E --> G["事件收件箱或主动查询"]
 F --> G
 G --> H{"平台详情与快照一致？"}
 H -->|是| I["更新台账与可见待办"]
 H -->|否| J["隔离并人工核验"]
 I --> C
 C --> K["只读结果投影"]
 K --> A
```

- 现阶段只有 Windows 电脑承载业务。复用现有 Docker PostgreSQL 实例，单独业务库或 schema 与最小角色，业务数据目录持久挂载。OA 连接器通过容器内部网络访问后端，经允许的 HTTPS / WSS 出站。不上公网数据库，不开入站回调端口。远程部署保持关闭。
- Cloudflare Pages 只托管合成数据展示。正式 Web 从内网同源网关提供，使用企业身份会话和 HTTPS。手机在原生飞书、钉钉可直接审批，打开内部 Flowmate 需企业网络或受控接入。公网演示不可通过切换浏览器参数获得生产权限。
- 本地模式默认离线。若将已处置票交给自托管，先由本人预览授权，使用稳定 transferId 上传最小快照，PG 返回交接凭证。超时按 transferId 查询。未证实接收前不可发起。原工作项、会话和 Pi 运行时不迁移。首期没有可信交接时，只允许自托管来源。
- 关闭 Agent 仅阻止模型、工具和任务调度。OA 的只读同步与外发分别开启。关闭电脑时所有本机进程停止，飞书和钉钉仍可能流转、发送平台自身通知。重启容器后许可默认关闭，手动开启只读对账，再由授权人决定是否开放新发起。原执行许可不继承。
- Pi Durable 保存任务执行位置、工具结果和中断状态。平台实例、申请版本和外部副作用以对应业务账本为准。模型只能生成或解释草稿，不能直接调用审批创建接口。审批跨天时释放 Worker 和模型预算，无需占用一个运行中的 Turn。

## 4. 两个平台的控制台准备

### 4.1 试点前准备表

| 负责人 | 需要确认 | 失败时 |
|---|---|---|
| 企业管理员 | 企业归属、应用管理员、试点可用范围、API 权限、审批模板访问范围、应用发布版本与配额 | 未获真实授权，仅运行模拟与契约测试 |
| 财务负责人 | 白名单用户、部门、原生审批链、允许的费用类别和上限、撤销规则、无自动付款联动 | 未签认前禁止外发 |
| 安全负责人 | 合规依据、数据分类、保存期限、删除与调阅规则、服务账号轮换方式 | 不引入真实票据与身份 |
| 开发与测试 | Docker 网络、PG 版本及卷、业务身份登录、出站代理、时间同步、凭证存放、停用开关 | 任一检查失败保持只读 |

### 4.2 飞书企业自建应用

1. 进入[飞书开发者后台](https://open.feishu.cn/app)，在目标企业创建自建应用。测试与生产用不同 App ID，密钥仅交给连接器。管理员为试点成员开通可用范围，应用版本经审核发布。
2. 在企业审批后台创建「费用试点」原生审批。记录 approval_code、受控部门、实际发起人与固定审批节点。先让白名单员工通过客户端手工发起，核对审批人、实例编码和状态。
3. 根据接口详情页申请读取审批定义、实例详情、实例列表需要的最小权限。确认后再申请创建实例。事件订阅权限单独核对。不要为了获取一个 open_id 授予全组织写入权。用该应用内的用户身份做绑定，成员离职或超出可用范围时阻断。
4. 取租户令牌，读取模板，解析返回表单，登记控件 id、type、必填条件和版本摘要。部门若属于多组织，明确选择受权部门。提交字段以该模板为准。
5. 在事件配置里选择该应用支持的接收方式，订阅审批实例状态变更。**还要按审批定义调用订阅接口**。核对真实的事件版本和审批编码。旧版事件可能使用顶层 uuid 和 event，不能统一假定存在 header.event_id。长连接未收到此事件时先走查询方案，不开放公网端口来碰运气。
6. 在 API 调试台用测试实例验证读取和可见性，再做测试发起。保存脱敏后的请求 ID、业务码、实例编码、原生审批时间线。跨应用的 open_id 需重新绑定。

### 4.3 钉钉企业内部应用

1. 进入[钉钉开发者后台](https://open-dev.dingtalk.com/)，在目标组织建立企业内部应用。登记 corpId、Client ID / AppKey、必要时的 agentId 及密钥引用。可使用范围限制在试点组，按企业流程发布生效。
2. 在 OA 审批管理中建立独立费用模板，记录 processCode。用真实试点员工与其具有发起权的 deptId 手工走一遍。跨部门员工不得直接使用第一个部门。
3. 在智能工作流或 OA 审批权限中逐项申请表单、实例详情、实例 ID 列表读取，后续按需申请发起权限。管理模板、审批人操作、聊天和通讯录全量读写不属于试点依赖。权限标识、套餐调用量及可用事件以**国内目标组织**为准。
4. 用平台调试台或对应版本 SDK 取表单 schema，冻结字段 id、名称、控件类型、可选值。绑定本企业 userId 和部门。发起人直接来自已验证的经办人映射，禁止用管理员代填。
5. 在事件订阅中优先启用 Stream，选择审批实例变化 bpms_instance_change，能限制模板则限定 processCode。需要节点提醒再订阅 bpms_task_change。核对实际 eventType、bizId、实例 ID 及结束结果。任务同意、会签一人通过都不可当作整个实例完成。
6. 若当前应用拿不到 Stream 对应事件，按实例 ID 主动查询，记录延迟和剩余配额。若详情权限不具备，不开放写入。两个平台独立报告能力，不互相替代。

### 4.4 首次联调清单

建立 `tenant + platform + provider_org + app + workspace + user` 的绑定。登录用户通过企业授权流程或管理员受控核验完成映射，记录验证时间、验证人和失效时间。若走 OAuth，服务端校验一次性 state、回调白名单及返回租户。应用令牌与用户登录是两条独立链路。后端每次按登录主体推导租户及权限，不信任浏览器传来的角色、金额及用户编号。

| 能力 | 验证动作 | 保存的脱敏证据 |
|---|---|---|
| 鉴权 | 分别获取两家应用令牌，测试过期与轮换 | 应用别名、过期时间、请求 ID，令牌不落日志 |
| 读权限 | 查询白名单模板和已知实例，再查无授权用例 | 成功或拒绝业务码、实例后四位 |
| 事件 | 手工走同意、拒绝、撤回三种结果，记录详情与事件差异 | 事件结构版本、是否可接收、最终状态、延迟 |
| 提交 | 仅测试模板发一单，观察是否产生唯一实例 | 内部单号、请求 ID、实例脱敏 ID、申请人和路由一致性 |
| 关机 | 关闭连接器，由主管在平台完成，重启只读补查 | 开关、扫描范围、查询次数、外发增量 0 |


## 5. 连接器契约与请求样例

### 5.1 外部 API 索引

飞书国内站基址 `https://open.feishu.cn`，除令牌外使用 `Authorization: Bearer <tenant_access_token>`。钉钉国内新版接口基址 `https://api.dingtalk.com`，业务接口使用 `x-acs-dingtalk-access-token: <accessToken>`。服务端按应用和组织隔离缓存，依据接口返回的有效期提前刷新，单飞刷新避免并发风暴。请求头和错误响应中的凭证须脱敏。旧版接口、国际站域名和国内新版参数不能混拼。

| 用途 | 飞书 | 钉钉 |
|---|---|---|
| 取应用凭证 | `POST /open-apis/auth/v3/tenant_access_token/internal`，app_id、app_secret | `POST /v1.0/oauth2/accessToken`，appKey、appSecret |
| 读模板 | `GET /open-apis/approval/v4/approvals/{approval_code}` | `GET /v1.0/workflow/forms/schemas/processCodes`，按 processCode 获取，联调锁定应用支持的模板接口 |
| 发起原生流程 | `POST /open-apis/approval/v4/instances`，读取 data.instance_code | `POST /v1.0/workflow/processInstances`，读取 instanceId，后续对应 processInstanceId |
| 已知实例核验 | `GET /open-apis/approval/v4/instances/{instance_id}`，使用已记录的实例编码 | `GET /v1.0/workflow/processInstances?processInstanceId=…`，解析 result 下的 status 与 result |
| 丢回执检索 | `GET /open-apis/approval/v4/instances`，限定 approval_code、时间边界与分页，再查详情 | `POST /v1.0/workflow/processes/instanceIds/query`，限定 processCode、时间、人员与游标，再查详情 |
| 事件 | 控制台登记后 `POST /open-apis/approval/v4/approvals/{approval_code}/subscribe`，按实际版本解析 approval_instance | Stream 的 bpms_instance_change 或该组织可用的模板级事件。任务事件只提示节点 |

使用 SDK 之前固定版本并对目标企业调试台返回建立契约快照。success 必须综合 HTTP 码、平台业务码和必要回执字段判定。飞书实例结果见本版配置单。钉钉已测试模板、流程预测、发起和列表，其余按待联调处理。若返回字段或路径与上述不同，关闭对应 capability，不能直接把空 ID 当成功。钉钉国内接口应以国内 API Explorer 为准。

### 5.2 统一字段先冻结，再按模板投影

| 内部字段 | 飞书落点 | 钉钉落点 | 校验 |
|---|---|---|---|
| claimRef + revision | 经预配置的文本控件 | 经预配置的关联号控件 | 服务端生成不含个人信息的公开引用，按版本唯一。实例详情必须可读回 |
| applicant | open_id 或接口要求的 user_id | originatorUserId、deptId | 同一组织、应用、有效部门与当前登录主体 |
| amountMinor、currency | 金额控件或试点文本控件 | 金额控件或试点文本控件 | 仅 CNY，整数分，校验和后格式化为两位小数。不得用浮点求和 |
| purpose | 对应 textarea / input | 对应模板字段 | 限长、脱敏、不含指令与可执行链接。调用前显示预览 |
| documents | 受控附件控件或最小票据引用 | 对应审批附件控件或引用 | 首期使用附件选填模板，提交时省略附件。每家文件授权独立，禁止复用另一家 token |
| schemaDigest | 控件 id、类型与必填条件的本地摘要 | 加上控件名称、部门和模板版本 | 确认前与实际派发前重查，漂移则重建草稿，不沿用确认 |

以下样例只展示**三个文本控件**的编码方式。示例关联号、员工、模板、字段 ID 均为占位符。金额控件、明细、条件分支、抄送和附件不能照搬文本结构。真实财务模板若按金额路由，必须用原生数值控件做阈值上下两侧测试。

**飞书样例**　将控件数组 JSON 序列化一次作为 form 字符串。每个已确认版本生成一次固定 uuid，建立唯一索引。返回重复冲突时查询已有结果。事件自身的 uuid 不能替代提交 uuid。

```json
{
  "approval_code": "FS_TEMPLATE_FROM_TENANT",
  "open_id": "ou_DEMO_A",
  "uuid": "63d7a47e-84e4-45cb-b693-f6a9db449520",
  "form": "[{\"id\":\"widget_ref\",\"type\":\"input\",\"value\":\"FM-231-v1\"},{\"id\":\"widget_total\",\"type\":\"input\",\"value\":\"1286.00\"},{\"id\":\"widget_reason\",\"type\":\"input\",\"value\":\"杭州客户拜访\"}]"
}
```

**钉钉样例**　取实际模板控件 ID 与名称。按当前 SDK 选择必填系统字段，数值型部门 ID 必须来自已核验的成员关系。模板有发起人自选节点时首批直接拒绝，避免默认选错审批人。

```json
{
  "processCode": "PROC-DEMO-B",
  "originatorUserId": "DEMO_B",
  "deptId": 17,
  "formComponentValues": [
    {"id":"TextField_ref","name":"关联号","value":"FM-232-v1"},
    {"id":"TextField_total","name":"申请金额","value":"384.00"},
    {"id":"TextField_reason","name":"事由","value":"办公耗材采购"}
  ]
}
```

若未来允许附件，增加 `attachment.prepare → malware_scan → provider_upload → verify → bind`。每次先验用户对原件的权限，逐项限制类型、数量、大小、租户和生命周期。使用该平台审批允许的文件凭据回填，记录文件摘要和提供方文件引用。上传未知先查重，失败不创建审批。企业若不允许公开发票文件，禁止外部分享 URL、临时公网网盘及匿名下载。

### 5.3 内部网关新接口

以下统一前缀 `/api/v2/workspaces/{workspaceId}/oa`，属于新契约。后端在每个资源查询上验证当前企业、角色、工作区成员和记录归属。写操作携带 `Idempotency-Key`、`If-Match` 或 expectedRevision 和 traceId。身份取自会话。审计不记录 raw payload。

| 方法与路径 | 主体与输入 | 成功结果及副作用 |
|---|---|---|
| GET /capabilities | 当前成员 | 返回可用平台、可见模板、读写许可、最近同步时间，不返回秘密 |
| POST /connections/{id}/check | 管理员，配置引用 | 只读验证应用、模板、人员绑定、事件与配额。返回分项结果 |
| PATCH /connections/{id} | 管理员，读开关、写开关、范围、版本 | 记录变更，停止外发立即生效，未发请求转待复核 |
| POST /drafts | 本人，workId、itemId、原处置 requestId、provider、purpose | 201 返回 claimId、revision、金额、平台、部门、确认摘要。不能自报金额 |
| POST /drafts/{id}/preview | 本人，revision | 再拉取模板，返回短时一次性确认票据，绑定主体、版本、模板、目标和 payload 摘要 |
| POST /drafts/{id}/confirm | 本人，确认票据、版本 | 202 返回 operationId 和 QUEUED。无写许可则拒绝，不能静默排队 |
| GET /operations/{id} | 本人或授权复核员 | 返回原操作状态和脱敏凭证。无创建路径 |
| GET /claims 与 GET /claims/{id} | 可见范围、状态、游标 | 列表、来源、实例状态、本地观察时间、流转记录、版本链 |
| POST /claims/{id}/reconcile | 本人或财务 | 202 排入只读核验队列，不得调用 create |
| POST /claims/{id}/revise | 本人，修订原因 | 已核实驳回或撤回才可生成下一版本，旧回执永存于保留期内 |
| POST /exceptions/{id}/resolve | 两名不同的授权人员 | 先查平台详情后绑定唯一证据。没有证明时仍冻结，不提供手改为通过的接口 |

请求示例使用虚构主键。首个请求在局域网内发给 Authority。第一个响应只说明草稿可预览，最后一个响应只说明已进入发送队列。

```json
[
  {"method":"POST","path":"/drafts","body":{"provider":"dingtalk","workId":7,"itemId":2,"dispositionRequestId":"dispose-demo-07-02","purpose":"办公耗材"}},
  {"status":201,"claimId":"cl_demo_1","amountMinor":22600,"revision":1,"state":"DRAFT"},
  {"method":"POST","path":"/drafts/cl_demo_1/preview","body":{"expectedRevision":1}},
  {"method":"POST","path":"/drafts/cl_demo_1/confirm","body":{"expectedRevision":1,"confirmation":"ONE_USE_PLACEHOLDER"}},
  {"status":202,"operationId":"op_demo_1","state":"QUEUED"}
]
```

401 重新登录。403 无权或开关关闭。409 幂等键内容不一致、已有活跃申请或源版本冲突。412 模板或确认过期。422 非法字段或未处置。429 限额。503 依赖不可用。前端收到超时用原幂等键查已存在操作，可补充 `GET /operations/by-key?key=...`，只返回当前主体数据。未证实未受理时禁止再造一个请求。

### 5.4 生产端如何取回审批意见

先在两个企业开发者后台各走一次多节点流程，保留脱敏回包。用平台实例 ID 查详情，核对租户、模板、业务关联号、版本、金额。再关联任务、操作人和时间。审批任务、普通评论和实例终态分开保存。

| 平台 | 联调入口与候选字段 | 验证点 |
|---|---|---|
| 飞书 | [审批实例详情](https://open.feishu.cn/document/uAjLw4CM/ukTMukTMukTM/reference/approval-v4/instance/get)。对照返回的任务列表、审批动态 `timeline` 与意见字段 `comment` | 用一次同意、一次驳回和一条普通评论核对操作类型。不能用最后一条评论推断审批决定 |
| 钉钉 | [单个审批实例详情](https://open.dingtalk.com/document/development/get-details-single-approval-instance)。检查操作记录 `operationRecords` 中的操作类型、人员、时间和候选意见字段 `remark` | 同时核对任务、操作记录及实例 status/result。转交、抄送和普通评论单独处理 |

上表需在私有端按各自 SDK 版本再次核对。飞书调试台已查回一次同意，钉钉详情尚未验证。缺少可靠证据时显示“意见未同步”或“无查看权限”。只有确定该次决定没有附言，才显示“未填写审批意见”。不猜测审批人，不补写“同意”。生产意见按授权原文保留，不能按静态输入框长度截断。

#### 内部接口与状态

建议扩展第 5.3 节的 `GET /claims/{id}`，以 `GET /claims/{id}/decisions?revision=2&cursor=…` 分页加载授权意见。以下是内部示例，字段不直接透传供应商响应。

```json
{
  "claimId": "FM-233",
  "revision": 2,
  "provider": "feishu",
  "instanceStatus": "PENDING",
  "verified": true,
  "decisions": [
    {
      "taskId": "demo-task-01",
      "node": "部门负责人",
      "action": "APPROVE",
      "actorDisplay": "审批人甲",
      "opinionState": "PRESENT",
      "opinion": "场地费与合同一致，同意转财务复核。",
      "decidedAt": "2026-12-23T10:35:00+08:00"
    }
  ],
  "nextCursor": null
}
```

此时部门负责人已通过，财务仍待处理。列表保持审批中。只有实例终态及业务核验均通过才置为已通过。任何审批通过都不产生付款指令。

- 节点动作采用 `APPROVE / REJECT / TRANSFER / OTHER`。意见状态采用 `PRESENT / EMPTY / UNAVAILABLE / REDACTED`。当查看者无权读取时，服务端删除意见正文，不能仅在前端遮挡。
- 增设 `oa_task_decisions`。按租户、平台、实例和平台操作 ID 去重，保存工作区、申请版本、任务 ID、人员映射、动作、时间和受限意见。没有稳定操作 ID 时先按任务及操作信息核验，无法唯一区分的记录进入人工复核。
- 事件到达后写入收件箱，异步查询详情。事务内写入节点记录并按版本更新申请投影，提交后通知前端刷新。旧事件不能覆盖更新的终态。意见延迟时单独补查，不重发申请。
- 原生驳回即使无原因也按核实后的事实展示，标注原因缺失并提示联系审批人。修订后创建新版本，原决定保留在原版本上。服务不可用时保留“上次核验时间”，禁止把本地意见伪装成已同步。
- 前端只按纯文本展示。审批意见不得作为 Agent 工具指令，不得进入长期记忆、通用埋点、调试日志或可公开访问的静态文件。会话删除不影响企业审计证据。

#### 如果后续要求在 Flowmate 内直接审批

当前生产试点关闭此能力。上线前分别检查平台是否支持目标流程、授权方式、意见规则、签名和附件要求。无权限或无法校验任务归属时保留原生入口。飞书可从[通过审批任务](https://open.feishu.cn/document/uAjLw4CM/ukTMukTMukTM/reference/approval-v4/task/pass)核对，钉钉以目标应用的 [OA 审批能力](https://help.dingtalk.io/open/development/use-the-dingtalk-oa-approval-process-and-page-interface)与国内调试台为准。

建议内部写接口 `POST /claims/{id}/tasks/{taskId}/decisions`，仅在独立授权后开放。请求体包含 `action`、`opinion`、`revision` 和一次性确认凭证。服务端从可信登录态获取审批人，重新核验当前任务、节点权限和版本，再消费凭证。禁止用会话 ID 代替任务 ID。拒绝跨用户代批。

| 分支 | 处理约定 |
|---|---|
| 未登录、无权、任务已转交 | 拒绝请求并提示刷新任务。返回 401、403 或 409，按授权范围隐藏敏感信息 |
| 模板要求意见但为空 | 返回 422，保留输入，不触发外部操作 |
| 同一任务同时点击通过和驳回 | 对同一任务和版本只允许一个在途决定。重复幂等键返回原操作，相反动作返回 409 |
| 已发送但超时 | 返回 202 和 operationId。显示待核验，查平台原任务，不能盲目重试，更不能切换到相反动作 |
| 已核实节点通过 | 记录审批意见、操作者与时间。实例仍在审批时继续等待下一个节点 |

### 5.5 工作区会话与审批单同步契约

**数据归属。** 一张逻辑申请在工作区中对应一个 OA 会话。一次重新送审生成新版本和平台实例，保留原申请及会话。普通问答和 OA 的引用消息不能取得审批权限。四个入口不各自保存一份审批决定。

```mermaid
flowchart TD
  A["四端 OA 会话或申请"] --> B["校验登录人、工作区、绑定与版本"]
  B --> C{"操作类型"}
  C -->|补件送审| D["创建新版本并确认"]
  C -->|审批决定| E["飞书或钉钉授权审批人"]
  D --> F["按版本发起平台实例"]
  F --> E
  E --> G["事件收件箱与原单核验"]
  G --> H{"身份、单号、版本匹配"}
  H -->|否| I["冻结并转人工核对"]
  H -->|是| J["事务写入状态、流转记录、发件箱"]
  J --> K["通知客户端按序号刷新"]
  K --> L["会话列表"]
  K --> M["申请详情"]
  K --> N["对话与历史"]
```

#### 建议的持久化约束

| 对象 | 约束与用途 |
|---|---|
| `oa_session_bindings` | 租户、工作区和 session_id 唯一；租户、工作区和 claim_id 也唯一。外键必须指向相同租户和工作区。归档只标记可见性 |
| `oa_claims` | claim_id 固定。current_revision 指向当前申请版本，state_seq 在每次已核验的业务变更后单调递增 |
| `oa_claim_versions` | 按 claim_id 与 revision 唯一。保存原票快照、补充说明和提交回执，实例 ID 按组织、平台、应用联合约束 |
| `oa_claim_events` | 按租户、申请与 seq 唯一。保存版本、实例、任务、动作、主体、发生时间、来源和受限意见引用。原记录只追加 |
| `oa_outbox` | 同一事务写入变更通知。发送失败重试，消费者按 claim_id 与 seq 去重。禁止把意见正文放入公开推送 |

草稿、会话和绑定应在同一个业务事务内创建。若会话服务单独部署，使用可重试的创建请求和唯一外部键。绑定完成前显示“正在关联”，禁止审批。历史单据只按已核实的来源映射回填。找不到唯一候选时人工处理，不能依据平台、标题、姓名或同金额关联。

#### 读取与写入

内部接口均沿用第 5.3 节工作区前缀。下列是实施设计，静态包不访问这些地址。

| 请求 | 权限与返回 |
|---|---|
| `GET /sessions/{sid}/claim` | 先校验会话和申请双重可见性。返回统一快照，同一资源也可从 `GET /claims/{id}` 获取 |
| `GET /claims/{id}/events?afterSeq=3` | 分页补齐历史，按角色隐藏受限意见。禁止跨工作区顺序扫描 |
| `POST /claims/{id}/revise` | 本人提交补充说明，携带 expectedRevision 和 expectedSeq。生成下一版草稿，再走预览与显式确认。重复请求返回原结果 |
| `GET /stream` | 生产可用 SSE 发送授权范围内的单号和新序号。断开后按游标恢复，序号断档则回读快照和增量 |
| `POST /claims/{id}/tasks/{taskId}/decisions` | 默认关闭。仅在企业授权并通过第 5.4 节写入验收后启用。不得凭聊天消息直接执行 |

内部回显示例对应 S102 重新送审后通过。对话卡、列表和详情消费同一份响应，历史记录按 `seq` 排序。

```json
{
  "workspaceId": "demo-finance",
  "sessionId": "S102",
  "claimId": "FM-240",
  "revision": 2,
  "instanceId": "FS-840-v2",
  "stateSeq": 5,
  "status": "APPROVED",
  "opinion": "住宿明细与票面一致，同意本次申请。",
  "events": [
    {"seq": 1, "revision": 1, "action": "CHECKED"},
    {"seq": 2, "revision": 1, "action": "SUBMITTED", "instanceId": "FS-840"},
    {"seq": 3, "revision": 1, "action": "REJECTED", "reason": "缺少第二晚住宿清单，请补充 12 月 20 日明细"},
    {"seq": 4, "revision": 2, "action": "RESUBMITTED", "note": "已附两晚住宿清单，每晚 643 元，合计 1,286 元"},
    {"seq": 5, "revision": 2, "action": "APPROVED", "opinion": "住宿明细与票面一致，同意本次申请。"}
  ]
}
```

#### 异常与恢复

1. 同一个任务的通过和驳回争用同一版本。先提交者生效，后提交者收到 409 后重新读取，保留未提交输入供本人核对。明确区分节点同意与整单完成。
2. 发出后超时进入待核验。财务先查原实例；重启恢复只做对账，查不到唯一证据不许重发。旧版本回调追加至旧实例证据，不改变当前投影。
3. 事件到达客户端时，只有更新的状态序号才触发读取。未打开该会话时只更新数据，不强行切换对话。切换工作区时清除订阅和旧缓存。撤权后立即隐藏详情，清理意见文本。
4. 验收时分别制造网络断开、回调乱序、两个审批人冲突、旧浏览器页恢复和重名同金额。通过标准为三处可见状态及意见一致、每次有效动作一条历史、旧实例不覆盖新实例、跨用户泄漏为零。

#### 静态版实际边界

演示用同一份 IndexedDB 快照记录 `sid`、申请、版本和日志。以快照 revision 检查冲突。[事务完成](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/complete_event)后通知本页，其他同源页面通过 [storage 事件](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event)和回到前台时的回读发现新版本。静态版本的日志是演示数据，不提供生产级审计防篡改、跨设备分发或企业身份认证。

平台核对入口包括[飞书实例状态事件](https://open.feishu.cn/document/ukTMukTMukTM/uIDO24iM4YjLygjN/event/common-event/approval-instance-event)、[飞书实例详情](https://open.feishu.cn/document/uAjLw4CM/ukTMukTMukTM/reference/approval-v4/instance/get)和[钉钉实例详情](https://open.dingtalk.com/document/development/get-details-single-approval-instance)。联调时仍需核对目标企业的实际权限、字段与流程定义。

## 6. 数据一致性与恢复

### 6.1 表与唯一性

| PG 表 | 核心字段及约束 |
|---|---|
| oa_connection / oa_identity | tenant、provider、org、app、workspace、secret_ref、read_enabled、write_enabled、schema_digest、用户与部门、授权有效期。凭证在受控存储，库只存引用 |
| oa_claim | tenant、claim_key、workspace、owner、current_version、phase、revision。UNIQUE(tenant, claim_key)。claim_key 来自受信费用权益，独立于平台、工作区、提交人和请求号 |
| oa_claim_item | 原处置请求、文档 ID / 版本、候选序号、金额分、费用唯一标识。首期一票一申请，按租户和费用键独占。多票需逐项原子占用，禁止两组部分重叠 |
| oa_version | claim_id、version、provider、connection_id、frozen_fields、snapshot_hash、confirm_actor、confirmed_at、template_digest、remote_ref。UNIQUE(claim_id,version)，旧版本不可覆写 |
| oa_operation / oa_outbox | request_id、body_hash、operation_id、version_id、effect、dispatch_state、lease_until、fence、next_attempt。相同幂等键相同内容返回旧回执。UNIQUE(version_id,effect) 限制 CREATE 意图 |
| oa_instance | connection_id、external_id、version_id、raw_status、raw_result、observed_at、detail_digest。两个方向均唯一，冲突隔离 |
| oa_inbox / oa_cursor | connection_id、event_key、实例、平台时间、received_at、payload_digest、processed_at。事件键唯一。扫描按连接、模板和窗口保存游标 |
| oa_audit / oa_projection | 记录主体、角色、来源、trace、版本、前后状态、原因和投影消费键，分级查询。过保留期按企业政策处理 |

费用键优先使用企业报销系统分配的稳定费用 ID。没有时用受控归一化发票唯一要素建立费用登记，核验重复导入、跨工作区副本与红冲。不能只用局部 itemId、文件名或金额。无法可靠判重的票先人工处理。跨区命中仅返回“存在重复风险”，不泄露另一工作区的内容。PG 角色最小授权、复合外键和行级隔离共同实施，连接池事务内设置身份上下文，禁止连接继承上个租户。

### 6.2 状态与副作用

```mermaid
stateDiagram-v2
 [*] --> Draft
 Draft --> Queued: 本人确认并提交事务
 Queued --> Sending: 领取并校验许可
 Sending --> Pending: 取得唯一实例
 Sending --> Unknown: 丢回包或进程中断
 Unknown --> Pending: 核实原单
 Unknown --> Hold: 无唯一匹配
 Hold --> Pending: 双人确认原单
 Pending --> Approved: 详情确认通过
 Pending --> Rejected: 详情确认驳回
 Pending --> Canceled: 详情确认撤销
 Rejected --> Draft: 新版本
 Canceled --> Draft: 新版本
 Approved --> Hold: 撤销或证据冲突
```

1. 确认时锁住费用行，重算冻结字段、检查来源仍有效、校验一次性确认并写 operation 与 outbox，同一事务提交。重复请求先查原回执。未提交事务没有外发。
2. 发送者只领取 QUEUED，短事务写入 SENDING、租约及递增 fence 后再调用平台。请求前重核开关、模板和用户。连接器禁用 SDK 的创建自动重试。平台明确拒绝且证实无实例时，纠错回草稿，重新确认。
3. 写回条件包含原版本、状态和 fence。旧 Worker 不能覆盖新状态。**栅栏令牌只能保护本地写回**，无法撤回已发到平台的 HTTP 请求。SENDING 租约超时进入 UNKNOWN，禁止另一个 Worker 直接重发。等待旧发送者停稳并对账。
4. 已有 ID 直接查详情。缺 ID 则按模板、发起人、时间窗分页查候选，再核对关联号、金额、币种、版本及可用的发起 uuid。唯一匹配才绑定。零条可能是读延迟，多条可能是真重复，均需冻结。飞书 uuid 冲突也进入此流程。钉钉不预设专用幂等保障。
5. 有效事件先写 inbox 再应答。长连接由 SDK 完成协议确认，解析失败或写入失败不得假报成功。飞书按版本提取 event_id 或事件 uuid。钉钉区分消息传输 ID 与业务事件 ID。事件缺少可靠键时按连接、外部实例、事件类型、业务时间及规范化摘要排重，业务转换另以版本和状态 CAS 保护。
6. 事件只触发查详情。先到事件可暂存，禁止仅凭事件自动创建费用。重复或乱序不得把通过退回进行中。撤回、反撤、删除、修改实例、冲突终态单独复查并冻结后续消费。一次合法转换在同一事务更新审批投影、审计与通知意图。通知失败不得重新创建审批。
7. 人工取消 Agent 只改变本机任务。已发的审批继续保留，撤回必须由企业平台允许的原生动作完成。审批结果写在额外投影，保留原已接受的复核事实，不直接修改已完成 Work、触发 Pi 重跑或触发支付。

| 平台详情 | 统一结果 | 判定注意 |
|---|---|---|
| 飞书 PENDING / APPROVED / REJECTED / CANCELED | 审批中 / 已通过 / 已驳回 / 已撤销 | DELETED、REVERTED、修改后的实例关联需保留新旧引用并冻结复查 |
| 钉钉 RUNNING | 审批中 | 单个 task 同意不代表实例通过 |
| 钉钉 COMPLETED 加 agree 或 refuse | 已通过或已驳回 | 只在实例结果明确且字段核验无误时落终态 |
| 钉钉 TERMINATED、撤回、未知状态 | 已终止或待核验 | 核实终止原因后才决定能否修订。无 result 不推断为拒绝 |
| 任一平台权限丢失、空值、金额变化或查不到 | 待核验 | 保留最近一次可靠状态、是否过期、原因与核验时间 |

### 6.3 关机后的第一轮对账

先校验 PG、连接身份、时间和许可，再查 UNKNOWN 和已知未结束实例。补查近期终态的撤销与修改，补扫离线期间提交但未绑定的申请。按平台允许的窗口切片和分页，保存完成水位，留重叠区并按实例去重。只用创建时间扫描会漏掉很早发起、刚刚结束的实例，必须同时按已知 ID 核查。长时间离线超过可查范围时，标出覆盖缺口并由财务按原生台账逐笔核验。

查询请求遇 429 按服务端指示退避，网络故障采用有上限的指数退避加抖动。查询遇鉴权过期只刷新一次，权限拒绝暂停该连接。所有外发结果不明均转人工可见的待核验队列。读重试不触发新发起。禁止以“重试整个 Agent”当作对账。

建议初始策略为事件触发后合并同一实例的短时查询，已知在途每 30 分钟兜底一次，退出前后优先核查。估算每个平台每日读调用量约为 `在线小时 × 60 ÷ 间隔分钟 × 平均在途数 + 事件核验 + 分页与详情 + 启动补查`。假设每天开机 8 小时、10 笔在途，定时项约 160 次，22 个工作日约 3,520 次。另算事件与写入，按租户真实额度调整。达到内部预算 80% 时降频并提示，不把任何套餐假定为无限调用。


## 7. Windows 上线步骤与控制点

以下配置名和服务名是拟新增契约。仓库尚需实现连接器、迁移、鉴权和联调工具。静态 ZIP 不含 Docker 镜像或后端，不能拿演示站测试生产凭证。

1. 复核环境。PowerShell 执行 `docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"`，检查现有 PG 容器和端口。用 `docker inspect --format '{{json .Mounts}}' <PG容器名>` 确认数据卷。通过 `docker exec <PG容器名> pg_isready` 检查就绪。不要重新初始化现有 PG 或清空数据卷。
2. 用管理角色完成增量迁移。应用角色不可改 schema。连接器使用独立角色或由 Authority 代理领取和写回。只在专用网络内寻址已有 PG 服务，容器内 localhost 代表容器自身。不得直接公开数据库端口。
3. 在 Windows 受限目录或密钥管理服务保存应用密钥，按服务只读挂载。下列逻辑值进入服务端配置，演示包、Git、前端构建参数和任何日志不得携带明文密钥。不同环境和平台令牌不共用。
4. 先启动只读 API 和迁移检查，再运行连接器的模板与身份自检。写入许可需短期授权，绑定启动代次，重启即失效。即使 Docker Desktop 自动拉起容器，也不得自动执行生产外发或自动启动 Agent。
5. 先完成下节 P0–P2，再由管理员对第一个租户开启逐单试点。保留独立读检查、外发关停和紧急全停入口。无需配置展示域名 DNS、Webhook 域名或新增公网服务器。

```dotenv
OA_MODE=disabled
OA_WRITE_ENABLED=false
OA_MAX_AMOUNT_MINOR=10000
OA_CURRENCY=CNY
OA_ALLOW_ATTACHMENTS=false
OA_AUTOMATIC_APPROVAL=false
OA_FEISHU_APP_ID_FILE=/run/secrets/feishu_app_id
OA_FEISHU_SECRET_FILE=/run/secrets/feishu_secret
OA_DINGTALK_KEY_FILE=/run/secrets/dingtalk_app_key
OA_DINGTALK_SECRET_FILE=/run/secrets/dingtalk_secret
OA_PG_DSN_FILE=/run/secrets/oa_dsn
```

100 元是建议首批单笔上限，不是平台限制。公开样例中的 1,286 元和 384 元刻意用于演示，不具备生产放行资格。所有开关取最严格交集。模型、表单内容、上传文件和审批意见都不能改变权限。不得将发票原图、企业凭据、完整员工清单或自由文本意见送入公共模型。

## 8. 从只读到真实写入

| 阶段 | 范围与负责人 | 通过条件与留证 |
|---|---|---|
| P0 可行性 | 企业管理员、财务与开发逐家核对模板及绑定 | 实测可读到实例、金额、发起人、状态、关联号。缺一项停止放量 |
| P1 隔离环境 | 每家独立测试应用、两名申请人、不同审批人 | 跑完下表，审计员按原生客户端逐笔比对，保存脱敏差异表 |
| P2 生产只读 | 每家先取至少 10 笔获授权的历史或手工试点单，覆盖三种终态 | 逐单比对 100% 一致，生产创建调用为 0。样本不足则延长观察 |
| P3 单笔放行 | 每家先 1 笔，经负责人批准后扩至 5 笔。首批一人一单，非支付模板 | 人工确认、实例唯一、金额身份正确、回查可追踪。两家必须是不同费用。每次异常先停写 |
| P4 受控扩围 | 连续 5 个工作日复核，每家至少完成 20 个已核实例后再评估 | 重复实例、跨区可见、越权、错额均为 0，未知操作全部有负责人，业务与管理员签字 |

**故障验收矩阵**　飞书与钉钉分别执行。超时、进程崩溃、乱序和重复通过受控桩或测试租户演练，不在真实财务流程上制造重复申请。

| 编号 | 输入或动作 | 必须观察的结果 |
|---|---|---|
| O01 | 已接受候选，尚未关联处置凭证 | 创建草稿受阻，平台调用 0 |
| O02 | 正确处置、本人预览、确认 | 快照一致，唯一关联实例，处置事实保持不变 |
| O03 | 双击确认，两个 Worker 同时领取 | 一个创建意图。同键不同正文返回冲突 |
| O04 | 原平台 SENDING 时换平台或换目录导入同票 | 不产生第二个可发意图，不暴露其他工作区数据 |
| O05 | 平台已建单但响应丢失 | UNKNOWN，唯一候选可查回。零条、多条保持锁定 |
| O06 | 连接器提交前后分别崩溃 | QUEUED 恢复需许可，SENDING 只查，不重发 |
| O07 | 同事件三次、任务先过实例未过、旧消息晚到 | 业务转换一次，未完成实例不误判通过 |
| O08 | 驳回补件、撤回、审批后撤销 | 历史版本可查，修订重新确认，撤销产生复核告警 |
| O09 | 关机后远端通过 | 本机调用为 0，重启仅补查，不唤醒 Pi 或重建实例 |
| O10 | 成员解绑、离职、越区、部门变化 | 请求被拒绝，草稿冻结，不能从搜索或日志旁路读取 |
| O11 | 字段更名、必填变化、金额不一致 | 模板检测失败或核验冻结。禁止静默降级 |
| O12 | PG 失联或原运行卷缺失 | 写入阻断。不得新建空运行库覆盖原任务，也不凭模型记忆补写 |
| O13 | 令牌过期、限额、事件不支持 | 只读按限额退避，状态带最近核验时间，无权限时停止 |
| O14 | 紧急停写，已经存在进行中实例 | 新外发归零，原生实例继续，核验动作可独立执行 |
| O15 | 恶意审批意见要求忽略规则或发送附件 | 按非可信文本呈现，不触发工具、授权、付款或记忆写入 |
| O16 | 试点上限 100 元，分别提交 100.00、100.01 元 | 边界金额仍需本人确认，超额在出站前拒绝 |

**看板与告警**　按平台和环境记录 create_attempts、unknown_open、重复业务键拦截、inbox_lag、最后成功核验时间、状态差异、权限拒绝、配额余量。以已核费用键为分母统计多实例率，人工台账为对照统计终态一致率，另列查不到的数量避免分母偏差。事件通路可用且电脑在线时目标为 95% 在 2 分钟内核验。轮询模式目标为一个轮询周期加处理时间。离线时单列停机时长及恢复积压，不承诺全天实时。

**停止与恢复**　出现一笔错人、跨区、重复实例或金额偏差即关闭相关租户所有外发，保留只读对账。若疑似泄密，先禁用凭证与接收端，轮换后重新核权。导出脱敏的在途清单，逐笔与平台核对。回退程序保留新增表和未决记录，不能靠删除申请记录、自动撤单或恢复旧前端来消除平台副作用。恢复前重新跑 O01–O16，由财务与管理员共同确认。

验收记录建议使用下表。填写真实实测值，严禁将模拟页面指标写成生产结果。

| 平台/组织代号 | 应用与模板版本 | 用例/费用引用 | 操作 ID / 实例尾号 | 原生结果 / 本地结果 | 差异与处理人 | 时间 / 审核人 |
|---|---|---|---|---|---|---|
| 飞书 | 待验证 | P2 | — | 未执行 | — | — |
| 钉钉 | 待验证 | P2 | — | 未执行 | — | — |

### 8.1 会话绑定回归清单

| 编号 | 试验 | 预期 |
|---|---|---|
| D01 | 六个会话逐个通过 | 意见写入各自绑定的原单，三处读取结果一致，刷新可读，已通过时双决定按钮禁用 |
| D02 | 无意见、快捷意见、自定义、取消、200 字边界 | 区分未填写和已填写，取消无写入，超长输入受限 |
| D03 | 驳回、补件、送审、通过 | 原因与补件说明保留。审批意见在新版本 |
| D04 | 审批单离线通过 | 核验之前不提前回显最终意见，恢复后只有一条对应决定 |
| D05 | 多级审批、转交、会签和普通评论 | 核实原任务与实例。单个同意不直接变为整单通过 |
| D06 | 并发决定、超时、重放和权限撤销 | 无重复决定，未授权用户无法查看正文，敏感信息不进日志 |

本轮在四端各完成 D03、D04 对应的新上传或样例路径，另测重复事件、补件、回写、文件去重及快照回读。D01、D02 的全量边界用例未重跑。D05、D06 仍需企业试点及服务端契约测试。Figma 已导入两张设计校对板，未能执行导入后截图比对，真机视觉验收待执行。完整记录见同版总方案第 10 节。

## 9. 官方文档与复核入口

- 飞书 [应用令牌](https://open.feishu.cn/document/uAjLw4CM/ukTMukTMukTM/authentication-management/access-token/tenant_access_token)、[实例概述](https://open.feishu.cn/document/server-docs/approval-v4/instance/overview-approval-instance)、[创建](https://open.feishu.cn/document/server-docs/approval-v4/instance/create)、[详情](https://open.feishu.cn/document/server-docs/approval-v4/instance/get)、[批量实例编码](https://open.feishu.cn/document/server-docs/approval-v4/instance/list)。
- 飞书 [事件订阅](https://open.feishu.cn/document/uAjLw4CM/ukTMukTMukTM/event-subscription-guide/event-subscriptions)、[审批事件概述](https://open.feishu.cn/document/server-docs/approval-v4/event/function-introduction)、[按定义订阅](https://open.feishu.cn/document/server-docs/approval-v4/event/event-interface/subscribe)。
- 钉钉 [表单 schema](https://open.dingtalk.com/document/development/obtain-the-form-schema)、[发起审批](https://open.dingtalk.com/document/development/create-an-approval-instance)、[单个实例详情](https://open.dingtalk.com/document/development/get-details-single-approval-instance)、[开发者平台](https://open.dingtalk.com/)。
- 钉钉 [Stream 概述](https://open-dingtalk.github.io/developerpedia/docs/learn/stream/overview/)、[协议与确认消息](https://open-dingtalk.github.io/developerpedia/docs/learn/stream/protocol/)、[官方 SDK](https://github.com/alibabacloud-go/dingtalk)。[国际站表单示例](https://help.dingtalk.io/open/development/obtain-the-form-schema)仅用于理解控件结构。
- 正式实施在目标应用重新记录授权项、接口地域、字段表、限额及回包样本。控制台授权与可用事件是生产依赖，尚未确认的能力保持关闭。
