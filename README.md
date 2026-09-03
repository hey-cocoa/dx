# 点单 App

面向个人和朋友聚会使用的多人协作点单 App。参与者必须安装 App，通过二维码、邀请链接或邀请码加入点单房间；项目不处理支付、金额、分账或配送。

## 当前方案

- 客户端：Flutter，iOS / Android 双端
- 登录：快速登录，首版不要求完善个人资料
- 后端：NestJS + TypeScript
- 数据：PostgreSQL + Redis
- 图片：对象存储
- 房间邀请：Universal Links / Android App Links + 延迟深度链接

## 文档

- [MVP 产品需求](docs/product-requirements.md)
- [用户流程](docs/user-flow.md)
- [技术架构](docs/architecture.md)
- [发布清单](docs/release-checklist.md)

## 项目状态

- NestJS API 工程已初始化于 `services/api`
- 后端在 Node.js 26 下已通过构建和默认测试
- Flutter 工程待安装 Flutter SDK 后初始化于 `apps/mobile`
- 业务模块尚未开始开发，将按 MVP 文档实现

## 当前 API 使用

后端启动：

```bash
cd services/api
npm install
npm run start:dev
```

快速登录：

```http
POST /auth/quick-login
Content-Type: application/json

{"nickname":"小明"}
```

响应中的 `user.id` 当前作为 MVP 请求头 `x-user-id` 使用。订单提交建议同时携带 `idempotency-key`，重复请求会返回同一订单。当前实现使用内存仓储，服务重启后数据会清空；数据库接入将在业务闭环验证后完成。
