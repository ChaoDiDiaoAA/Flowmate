# 回归与清理

执行 `bun --no-env-file test --isolate --timeout 60000 ./tests/web/business-ledger.integration.test.ts ./tests/finance/ledger-amounts.integration.test.ts`。独占入口三次均为 4 项通过，54 个断言，退出码 0。浏览器和本地监听随用例关闭。

另运行 `bun --no-env-file run --cwd apps/web build` 和含路由、导航及补件的联合检查，13 项通过，276 个断言。doctor 不接受 web 参数，改用 static 后正常退出。静态预检不作正式服务证据。工作区候选的 42 条路由仍须由 #246 统一发布并复验，未提前通过 G21。
