# Codex 桌宠 Token 用量

本目录包含 Codex 本地插件。先在 Codex 设置中选中 DeepSeek Q 版桌宠，打开桌宠的快捷聊天，再调用 `$dshpet-usage`。

- `$dshpet-usage 查今天的 Token 用量和日预算`
- `$dshpet-usage 查刚完成的一轮用了多少`
- `$dshpet-usage 查看近 30 天的用量`
- `$dshpet-usage 把每日预算设成 1.5M`

统计读取本机 Codex 活动及归档会话的用量字段，按本地日期汇总。记录齐全时会注明总量中有多少为缓存输入。日、周、月预算按总用量计算，支持 K、M、B，存于 Codex 的 `dshpet-usage` 目录。

## 安装本地插件

从仓库根目录运行以下命令，然后重新打开 Codex 或开始新聊天。

```powershell
codex plugin marketplace add .\codex
codex plugin add dshpet-codex@dshpet-local
```

统计脚本使用本机 Node.js，无需安装 npm 依赖。原生桌宠继续通过 Codex 的快捷聊天和任务状态界面交互。订阅限额和重置时间可从 Usage 插件查询。
