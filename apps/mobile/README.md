# Kitchen 点单 App

Flutter iOS / Android 客户端已初始化，并接入后端 MVP API。

## 本地运行

先启动 API：

```bash
cd services/api
npm run start:dev
```

Android 模拟器运行：

```bash
cd apps/mobile
flutter run
```

iOS 模拟器或 Windows 桌面运行时，将 API 地址改为本机地址：

```bash
flutter run -d windows --dart-define=API_BASE_URL=http://127.0.0.1:3000
```

当前客户端支持快速登录、创建/加入房间、菜单管理、数量选择、提交订单、订单汇总和关闭点单。界面使用圆润的 `Noto Sans SC` 中文字体，身份暂时通过后端返回的用户 ID 传递，深度链接和本地会话持久化将在下一阶段接入。
