# Mobile App

这里是 Flutter iOS / Android 客户端目录。

当前开发机尚未安装 Flutter SDK，因此暂不生成平台工程。安装 Flutter 后，在仓库根目录执行：

```bash
flutter create apps/mobile --org com.hey-cocoa --project-name kitchen
```

生成后保留此目录中的产品代码，并按 [技术架构](../../docs/architecture.md) 接入：

- Riverpod：状态管理
- GoRouter：路由和 Universal Links / App Links
- Dio：API 请求
- SQLite 或 Hive：会话、草稿和待恢复邀请令牌

客户端首批模块：登录、房间、菜单、点单、订单汇总、邀请恢复和个人设置。
