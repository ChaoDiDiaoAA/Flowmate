# FM-014 · 引用和只读复核

[Issue #49](https://github.com/ChaoDiDiaoAA/Flowmate/issues/49) · [计划](../../../../plans/v2.2/FM-014-PLAN.md) · 33504a4 · 2026-12-26

## U01 · TC-01、02、05、06、08、09、17、18、25

初测在读取目录期间切换到另一票，原引用随调用方对象改变，导致来源不匹配。现在先校验并复制 SourceRef，按原文档、版本、解析件、页和块定位。历史请求过期后不更新选票。协调者同步调整桌面调用方，重读开始时即移除旧正文，未取得读取结果或失权时不展示引文。

## U02 · TC-03、11 至 16、19 至 23、26

- GET 读取原页、二进制原件、按序复核记录。请求和响应边界各核验一次当前对象权限。错误版本、其他主体、读取中撤权均返回 404，无原文。原件禁用缓存，响应不含存储路径。
- 只读适配器没有启动 Run、保存候选或调用模型的接口。独立阅读授权不要求模型授权。原有 cloud_review_original、cloud_review_page 两项专项通过，10 条断言。
- 基线 document-owner 3 项通过。最终 69 项通过、466 条断言，另有 6 项 Linux Socket 相关用例在 Windows 跳过。Electron 实际窗口完成导入、任务、候选来源和历史回读。类型检查及桌面构建通过。

## U03 · TC-04、07、10、24、27

Chrome 与本地 Web 服务使用受控身份、合成单据和只读提供方。先定位 A 第 1 页，放大到 150% 后返回。延迟 A 响应 330 毫秒，切换 B 第 2 页，等到 A 完成后仍显示 B，再开 A 恢复原页。撤销原件权限时 A 原文不可见，仍有权限的复核历史单独返回。四个视口页面溢出、失效页覆盖和退出后残留 URL 均为 0。

| 视口 | 列表 | 原页 |
|---|---|---|
| b-1440 | [列表](b-1440-before.png) | [放大](b-1440-after.png) |
| c-1280 | [列表](c-1280-before.png) | [放大](c-1280-after.png) |
| mobile-390 | [列表](mobile-390-before.png) | [放大](mobile-390-after.png) |
| mobile-360 | [列表](mobile-360-before.png) | [放大](mobile-360-after.png) |

预览使用合成 JPEG 检查解码、缩放与坐标层，文字和复核记录由测试端口提供，不用来验证模型抽取。解码毫秒数，前三次、一次预热和 20 次热样本分别为 2.4、1.7、1.4，1.3，以及 1.4、1.3、1.1、1.1、1.4、1.1、1.3、1.4、1.1、1.1、1.2、1、1.8、1.8、1.2、1.2、1.4、1.2、1、1.4。热读 p95 为 1.8。Figma 额度限制，节点对照待验。业务路由在独立装配中验收，正式数据提供方按共享接线门禁核对。

## 复验

```powershell
bun --no-env-file test --isolate --timeout 30000 ./tests/core/application/document-owner.integration.test.ts ./tests/core/application/personal-admission.integration.test.ts ./tests/finance/evidence-locator.integration.test.ts
bun --no-env-file run typecheck
bun --no-env-file run build:desktop
node node_modules/@playwright/test/cli.js test tests/desktop/desktop.e2e.test.ts --grep 'desktop completes import, Start Task' --workers=1 --reporter=line --output=test-results/fm014-window
```

临时根、进程和浏览器已清理。未执行远程 CI。
