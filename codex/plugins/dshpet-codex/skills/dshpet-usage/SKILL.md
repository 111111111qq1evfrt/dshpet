---
name: dshpet-usage
description: 查询本机 Codex 今日、本周、本月及本轮 Token 用量与预算，查看历史趋势或修改日、周、月预算。适用于 Codex 桌宠快捷聊天。
---

# 桌宠 Token 用量

使用本技能目录内的 `scripts/usage.mjs`。通过 Node.js 运行，并使用脚本的绝对路径。统计读取 Codex 记录中的用量字段，脚本输出 JSON。

- “今天用量”“预算余额”运行 `node "<技能目录>/scripts/usage.mjs" summary`。气泡里优先显示今日用量、日预算和余额，超额时显示超出量。`cachedInputTokens` 有值时注明总用量中有多少为缓存输入，预算按总用量计算。用户询问周或月时，再展示对应周期。
- “近 30 天”“模型用量”运行 `summary 30`。可用范围为 1–90 天。历史以本地时区为准，模型归属根据当时的会话设置估算。
- “上一轮用了多少”读取 `latestCompletedTurn.totalTokens`。“本聊天共用了多少”读取 `currentThreadTokens`。这两项依据当前聊天的本机记录，字段为 `null` 时说明记录暂不可用。
- “设置日预算 1.5M”运行 `budget day 1.5M`。周预算使用 `week`，月预算使用 `month`。仅修改用户明确指定的周期。用户明确要求删除某个周期的预算时使用 `budget <周期> clear`。
- “看已设的预算”运行 `budget`。用量读取成功后也可通过 `summary` 同时显示用量和余额。

按本机记录描述结果。保留实际的 0，用量为 `null` 时显示暂无记录。在 `quality.unreadable` 或 `quality.counterResets` 大于 0 时称为已记录用量，余额为上限。套餐百分比、重置时间或账号限额使用可用的 Usage 工具查询。用户设置的 Token 预算保存在 Codex 本地目录。
