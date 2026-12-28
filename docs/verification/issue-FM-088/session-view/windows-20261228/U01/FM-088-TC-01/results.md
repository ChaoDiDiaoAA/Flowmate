# 同名目录与恢复

使用隔离回环 58879，核对 B、C 和移动端 /workspace。选择月末复核 A 的 S98，发送合成问题，断流后编辑 A 草稿。切到同名目录 B 的 S102 确认初始输入为空并编辑 B 草稿。返回 S98 后原草稿仍在，回答按原序拼接，没有错误的第 3 段。

| 端 | 断流 | 重连窗口 | S102 | S98 恢复 |
|---|---|---|---|---|
| b | [中断](b-before.png) | [确认](b-resume.png) | [B 草稿](b-b.png) | [A 草稿](b-after.png) |
| c | [中断](c-before.png) | [确认](c-resume.png) | [B 草稿](c-b.png) | [A 草稿](c-after.png) |
| mobile | [中断](mobile-before.png) | [确认](mobile-resume.png) | [B 草稿](mobile-b.png) | [A 草稿](mobile-after.png) |

三端根节点横向溢出均为零。手机为触控视口。数据与对话全部合成。
