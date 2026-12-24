# DSH 桌宠

DeepSeek Harness 的本地桌宠插件。右键 DSH 右下角的「桌宠」，打开 Token 监控。

当前开发版支持查看真实会话用量、手动刷新、按天和今日按小时查看历史，以及按模型和会话汇总。可设置日、周、月预算与多个每日阈值，收到通知和气泡提醒。布局、显示状态和问候语保存在本地 DSH 配置档。

## 本地开发

已验证的宿主版本为 Windows 上的 DeepSeek Harness `0.3.0-rc.5`。在源码目录运行以下命令生成安装包。

```powershell
node --test
npm pack
```

在 DSH 的「插件」页通过本地安装入口选择生成的 `.tgz`。也可以使用 DSH 自带的命令行，在对应配置档安装。

```powershell
dsh plugin --profile desktop add file:<安装包的绝对路径>
```

## 开发计划

当前以「桌宠」按钮进入功能。Live2D 模型导入与渲染、图表与导出仍在开发中。[开发文档](./开发文档.md)

角色图像与 Live2D 模型按各自许可管理。GitHub 仓库保存插件源码、测试与文档。
