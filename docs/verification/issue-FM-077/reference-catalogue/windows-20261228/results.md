# FM-077 · 四端静态目录与回放

2026-12-28 · [#219](https://github.com/ChaoDiDiaoAA/Flowmate/issues/219) · W10-A · 基线 `15e969b`。Windows、Chrome、Node 24.23.0、Bun 1.4.5。仅静态回放。正式服务、原型及设备由后续任务独立验收。

## U01 · 目录与权限

- 基线运行 `bun --no-env-file test --isolate --timeout 30000 ./tests/verification/isolation-doctor.integration.test.ts` 通过 5 项，`node node_modules/@playwright/test/cli.js test showcase-baseline --workers=1 --reporter=list` 通过 6 项。
- 候选版本执行 `bun --no-env-file run typecheck` 成功。将 `./tests/verification/reference-catalogue.integration.test.ts` 加入上述 Bun 命令后，7 项通过，36 次断言，0 失败。替换原件、混入另一单回执、删菜单及等长替换为团队行均被识别。
- `node --import tsx scripts/verification/doctor.ts static` 在回环端口 60937 从 ready 进入 clean，formalService 为 false。探查脚本曾误调站点的 close 方法，进程退出。改用 stop 后重新采样，未保留该次错误采样。

## U02 · Chrome 回放

`node node_modules/@playwright/test/cli.js test showcase-baseline tests/journeys/release-coverage.e2e.test.ts --workers=1 --reporter=list` 通过 16 项，0 失败，59.2 秒。

| 端 | 菜单 | 样例 | S10235 |
|---|---:|---:|---|
| 桌面参考 | 14 | 104 | 可见 |
| B | 14 | 104 | 可见 |
| C | 10 | 103 | 不可见 |
| 手机视口 | 15 | 103 | 不可见 |

- AC-01 / TC-01 在 1440×930、390×844 打开 S98 → S102 → S98。两单均显示 ¥1,286.00。分别核对 FM-231、FS-831、TR-1218 与 FM-240、FS-840、TR-1220。保留原 1440×900 路径。
- AC-02 / TC-02 复用 release-coverage 的截图替换和清理缺失反例。四端替换截图被拒，恢复正确图片才记覆盖。每个测试独立上下文和临时站点，回放只放行同源非 API 的 GET 请求，断言拦截清单为空。
- TC-04 正向回看与证据展开、收起、导航返回均通过。各站点清理断言通过。原始输出位于本机 `%TEMP%/flowmate-fm077-20261228/`，含 replay 下的截图和 14 份目录 JSON。运行命令追加 `--output` 指向该 replay 目录。未上传二进制或身份信息。

## TC-03 · 同版静态资源对照

静态包和回环服务与 main 无差异。每组独立 Chrome 上下文三次。main 路径读取 S98 对话，candidate 路径追加来源断言。两组均在计时后替换来源验证拒绝。单位毫秒，括号为中位数 / 最大值。计时含自动化等待。

| 端 | 检查方式 | 导航至目录可见 | 选择到读取完成 | API 请求 |
|---|---|---|---|---:|
| desktop | main | 742、546、536（546 / 742） | 91、70、63（70 / 91） | 0 |
| desktop | candidate | 549、539、541（541 / 549） | 69、63、63（63 / 69） | 0 |
| b | main | 543、542、535（542 / 543） | 64、64、66（64 / 66） | 0 |
| b | candidate | 1022、541、548（548 / 1022） | 72、62、65（65 / 72） | 0 |
| c | main | 515、544、544（544 / 544） | 70、69、63（69 / 70） | 0 |
| c | candidate | 539、538、547（539 / 547） | 63、65、65（65 / 65） | 0 |
| mobile | main | 567、529、527（529 / 567） | 48、47、47（47 / 48） | 0 |
| mobile | candidate | 569、521、521（521 / 569） | 52、57、51（52 / 57） | 0 |

B 端候选首轮目录出现 1022 ms。二次对照 main 789、536、543，候选 551、554、547。来源断言发生在目录加载之后。手机回放复测 main 48、47、46，候选 47、45、45。两轮均无 API 请求，不据此声称产品性能改善。

本项结果交给 FM-080 核对。未执行远程 CI，未放行 G17。
