# DSH 桌宠

DeepSeek Harness 的本地桌宠插件。右键角色或「桌宠」按钮，打开 Token 监控、桌宠设置或问答。角色隐藏后，文字按钮可用来重新显示角色。

当前开发版支持导入和切换本地 Live2D 模型。点击角色会随机播放可用的互动动作或表情，并弹出问候。DSH 工作、等待确认、完成、失败及预算预警会触发角色支持的对应反应。Token 监控支持真实会话用量、手动刷新、按天和今日按小时查看历史，以及按模型和会话汇总。预算、显示状态、布局和问候语保存在本地 DSH 配置档。

「Token 监控」展示今日总用量、日预算余额和结算记录，支持历史趋势、模型和会话视图及 CSV 导出。拖动角色可调整位置，在「桌宠设置」中可更换角色、调整大小和编辑预算。

右键选择「报今日用量」可在气泡里查看今天的用量和日预算余额。预算和阈值可输入整数或带单位的数值，例如 `500K`、`1.5M`、`2B`。多档阈值用逗号或换行分隔。

DSH 任务成功完成时，状态气泡会显示完成提示和该会话本轮的 Token 用量，合计本轮各次模型调用。当 DSH 未提供完整的用量记录时，气泡会提示本轮用量暂不可用。

## 下载和安装

1. 从 [GitHub Releases](https://github.com/111111111qq1evfrt/dshpet/releases) 下载 `dshpet-*.tgz`。
2. 在 DSH 的「插件」页选择本地安装，选中下载的 `.tgz`。也可以用下方命令安装。
3. 重新打开 DSH。首次安装会选中 **DeepSeek 鲸鱼娘（内置 Q 版）**。内置角色可以直接显示。导入的 Cubism 模型需要在「桌宠设置 → 模型管理」安装官方 Live2D 运行库。

Windows 上已验证 DeepSeek Harness `0.3.0-rc.5`。桌宠和模型在本地运行。内置模型可免费用于非商业用途，采用 CC BY-NC-SA 4.0。[内置模型与署名](./models/deepseek-chibi/NOTICE.md)

```powershell
dsh plugin --profile desktop add "file:C:/Downloads/dshpet-0.1.0-dev.10.tgz"
```

## 本地开发

在源码目录运行以下命令生成同样可安装的 `.tgz`。

```powershell
npm ci
npm test
npm pack
```

## 导入 Live2D 模型

1. 右键桌宠，选择「桌宠设置」，展开「模型管理」。
2. 点击「安装官方 Live2D 运行库」，或选择本地的官方 Core 文件。插件会校验当前支持的运行库版本。
3. 在「导入模型文件夹」中选择包含一份 `.model3.json` 的文件夹，目录需包含清单引用的 `.moc3`、贴图及动作等资源。Gemini Q 版可选择包含 `rig_manifest.json` 和 `parts/` 贴图的文件夹，分层模型由 WebGL2 渲染。包大小上限为 40 MB。
4. 在「当前角色」中切换已导入的模型，也可切回文字入口。

GPT 龙娘 Q 版需要能打开 MOC3 v6 的 Cubism Core，已验证 Core `6.0.1`。可在设置中选择对应的 Core 文件升级，重新打开 DSH 后生效。Gemini Q 版分层模型由独立的 WebGL2 渲染器加载。

已在隔离 DSH Web 环境用 Q 版鲸鱼娘模型验证文件夹导入、角色动作和刷新恢复。模型及官方 Core 存放在本地，角色素材保留原许可与署名。[开发文档](./开发文档.md) · [模型来源和许可](https://github.com/A8Chann/dsh-pet-live2d/blob/1fa4887986d6cfe6abb9ffdf708dcf143481711a/NOTICE.md)

在「桌宠设置 → 外观与互动」中更换角色。内置 Q 版鲸鱼娘有 41 个模板动作、1 个跳舞动作和 24 套表情，可在右键「动作与表情」预览。正常比例的鲸鱼娘、Gemini 猫娘和 GPT 龙娘各有 1 个待机动作和 3 个表情（微笑、眨眼、惊讶）。状态缺少对应素材时，角色继续待机，由状态文字和气泡反馈。[正常比例模型来源及许可](https://github.com/guxixi278/sextet-live2d-cubism/tree/fdacbfb104e1acf5b2c84f97af0aa022a1163a61)

GPT 龙娘 Q 版沿用上游 Cubism 工作模型，本地另配待机、点击动作和状态表情。Gemini 猫娘 Q 版沿用上游分层网格和物理引擎。这两套角色通过本地文件夹导入，随插件打包的 Gemini 渲染代码附带原 MIT 许可。[GPT Q 版来源及授权说明](https://github.com/ycwycw2020/GPT_Dragon_girl_transformation/tree/257e4051a7bd5ecc87567af7d0fb078af02c97d4) · [Gemini Q 版来源及授权说明](https://github.com/passionsugar/gemini-live2d/tree/6160f4e2282275cfd3904762cd222633b5108adc)

内置 Q 版鲸鱼娘使用新版姿势图和动作曲线驱动。空闲会自主坐站、散步或播放生活动作，点击、双击和拖拽有对应反应，会话状态会切换工作、等待、完成及失败动作。由于重绑素材还缺少 Cubism 导出模型，当前使用二维画面切换和整体变换。导入同时提供 `StandUp`、`SitDown`、`StandingIdle`、`SittingIdle` 四组动作的其他 Cubism 模型后，桌宠菜单会显示「站起来」或「坐下」。

右键「动作与表情」可按分类播放本体动作、角色表情及 100 张动态 WebP。可手动随机播放 16 张精选表情包。DSH 任务失败时会从专用精选池触发插播，自动插播至少间隔 5 分钟。页面隐藏时停止播放。姿势随机切换间隔为 3–8 分钟，生活动作间隔为 45–150 秒。

内置 Q 版鲸鱼娘会把跳舞和其他生活动作一起随机抽取。跳舞播一遍后回到普通待机，也可以在「动作与表情 → 生活动作」手动播放。页面隐藏时移除正在解码的动画。启用系统「减少动态效果」时，手动选择跳舞会显示静态画面。

## 连接桌宠 AI

Windows Desktop 配置的文件位于 `%USERPROFILE%\.dsh\profiles\desktop\dshpet\ai.local.json`。填入 `apiKey`，`model` 默认使用 `agnes-3.0-flash`，可改为 Agnes 后台提供的模型 ID。

保存后从桌宠右键菜单打开「问问桌宠」。输入栏显示在角色旁边，按 Enter 或点击「发送」提交。回答直接出现在桌宠气泡中，长回复可以滚动查看。问答使用 `https://api.agnes-ai.cn/v1`，提交后才会向 Agnes 发起请求。勾选「附带今日用量与日预算」才会附带这两项汇总值。API Key 文件保存在本地配置档。
