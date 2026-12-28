# TC-03 · 候选

```text
candidate same [[37,14,true,0],[37,13,true,0],[37,14,true,0]]
candidate new [[47,13,false,0],[42,16,false,0],[42,13,false,0]]
round 1 offsets [[1,262144],[2,0]] durationMs 3
round 2 offsets [[1,262144],[2,0]] durationMs 1
round 3 offsets [[1,262144],[2,0]] durationMs 1
```

同一尝试刷新中位 14 ms、最慢 14 ms。换尝试中位 13 ms、最慢 16 ms，全部取消选择，零派发。三轮账本重开 10、9、5 ms，中位 9 ms，最慢 10 ms。三轮已确认分块重传均为 0。

百票受控重启的冷启动与重连耗时如下，单位为 ms。第一轮至第三轮间调整了样式和队列提示，三轮分别记录。

```text
Recovery normal {"coldMs":169,"reconnectMs":37,"tickMs":48,"elapsedMs":768,"renders":20,"posts":1,"state":"linked"}
Recovery uncertain {"coldMs":158,"reconnectMs":40,"tickMs":14,"elapsedMs":587,"renders":20,"posts":0,"state":"ready"}
Recovery normal {"coldMs":181,"reconnectMs":39,"tickMs":50,"elapsedMs":800,"renders":20,"posts":1,"state":"linked"}
Recovery uncertain {"coldMs":178,"reconnectMs":34,"tickMs":15,"elapsedMs":591,"renders":20,"posts":0,"state":"ready"}
Recovery normal {"coldMs":156,"reconnectMs":36,"tickMs":50,"elapsedMs":712,"renders":20,"posts":1,"state":"linked"}
Recovery uncertain {"coldMs":186,"reconnectMs":35,"tickMs":16,"elapsedMs":586,"renders":20,"posts":0,"state":"ready"}
```
