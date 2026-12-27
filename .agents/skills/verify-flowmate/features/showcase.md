# 四端静态回放

## Sub-features

工作区会话、原件与工具证据、跨页保持、OA 原单绑定和补件回查。只用 v2.2.8 合成数据。

## How to get to it (user POV)

在桌面工作区筛选全部会话。打开 S2，在中栏切到 A-001，取消新对话后切到研究。右栏仍为 B-002，消息数仍为两条。分别在桌面、B、C 和手机端打开 S10、S28、S36、S50。核对审核记录、评分明细或票据原件，再展开工具核验。手机返回详情后重开助手。

C 端打开我的事项，选择 12 月票据复核和 A-001。用合成样例保存补件。同源手机视口刷新回执并点击「查询补件回执」，在证据与回执中核对唯一的 SUP-7-A-001-1。

## Driving it with Playwright

先执行[隔离检查](../SKILL.md)。从仓库根目录串行运行。

```powershell
$proofDir = Join-Path 'test-results' ('showcase-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
node node_modules/@playwright/test/cli.js test showcase-baseline --workers=1 --reporter=line --output=$proofDir
if ($LASTEXITCODE) { throw '检查四端回放失败位置' }
Get-ChildItem -LiteralPath $proofDir -Recurse -Filter *.png
```

核对 6 项通过和 22 张截图。检查证据已加载，工具列表可见。见[基线结果](../../../../docs/verification/issue-FM-002/baseline/windows-20261226/results.md)。

## W9 逐端遍历与错证检查

执行 `node node_modules/@playwright/test/cli.js test tests/journeys/release-coverage.e2e.test.ts --workers=1`。在独立输出目录确认 6 项通过，4 个视图各保留 3 张截图。桌面和 B 端各打开 104 条，C 端和手机各打开 103 条。桌面新建对话后取消，检查仍在 S98。手机每次先从助手返回详情，再选择全部记录。

用 S57 副本替换 S98 审核图，原始截图保留。旧图和缺少清理记录都必须受阻。恢复原图仅计入对应静态场景。缺少原生回执时保留 #110，不能放行整版。

## Gotchas

原 49 个入口另加四端 OA。桌面与 B 端可见团队单 S10235，C 端和手机不显示。内置样例票 113 元经模拟提交关联 FM-236、FS-836、S10236，不计入预置样例。每个用例只访问隔离站点并关闭自有资源。真实移动设备、跨设备同步、真实审批另验。
