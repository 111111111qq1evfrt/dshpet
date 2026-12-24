# DSH 桌宠

DeepSeek Harness 的本地桌宠插件。右键 DSH 右下角的「桌宠」，打开 Token 监控。

当前开发版支持导入和切换本地 Live2D 模型。点击角色可播放模型提供的动作并弹出问候。Token 监控支持真实会话用量、手动刷新、按天和今日按小时查看历史，以及按模型和会话汇总。预算、显示状态、布局和问候语保存在本地 DSH 配置档。

## 本地开发

已验证的宿主版本为 Windows 上的 DeepSeek Harness `0.3.0-rc.5`。在源码目录运行以下命令生成安装包。

```powershell
npm ci
npm test
npm pack
```

在 DSH 的「插件」页通过本地安装入口选择生成的 `.tgz`。也可以使用 DSH 自带的命令行，在对应配置档安装。

```powershell
dsh plugin --profile desktop add file:<安装包的绝对路径>
```

## 导入 Live2D 模型

1. 右键桌宠，选择「Token 监控」，展开「Live2D 角色」。
2. 点击「安装官方 Live2D 运行库」，或选择本地的官方 Core 文件。插件会校验当前支持的运行库版本。
3. 在「导入模型文件夹」中选择包含一份 `.model3.json` 的文件夹。目录需包含清单引用的 `.moc3`、贴图及动作等资源，包大小上限为 40 MB。
4. 在「当前角色」中切换已导入的模型，也可切回文字入口。

已在隔离 DSH Web 环境用 Q 版鲸鱼娘模型验证文件夹导入、角色动作和刷新恢复。模型及官方 Core 存放在本地，角色素材保留原许可与署名。[开发文档](./开发文档.md) · [模型来源和许可](https://github.com/A8Chann/dsh-pet-live2d/blob/1fa4887986d6cfe6abb9ffdf708dcf143481711a/NOTICE.md)
