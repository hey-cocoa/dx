# Kitchen 我的菜

一个展示“我会做什么”的 App。菜品目录由固定数据或 API 下发，朋友和家人浏览后选择想吃的菜并提交给我。单人可以直接提交，多人时通过分享主题查看大家的选择。项目不处理支付、金额、分账或配送。

## 当前方案

- 客户端：Flutter，iOS / Android 双端
- 登录：快速登录，首版不要求完善个人资料
- 后端：NestJS + TypeScript
- 数据：PostgreSQL + Redis
- 图片：对象存储
- 分享邀请：Universal Links / Android App Links + 延迟深度链接

## 文档

- [MVP 产品需求](docs/product-requirements.md)
- [用户流程](docs/user-flow.md)
- [技术架构](docs/architecture.md)
- [发布清单](docs/release-checklist.md)

## 项目状态

- NestJS API 工程已初始化于 `services/api`
- 后端在 Node.js 26 下已通过构建和默认测试
- Flutter iOS / Android 工程已初始化于 `apps/mobile`
- 已支持分类浏览、推荐搜索、单人直接选择提交和多人房间加入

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

响应中的 `user.id` 当前作为 MVP 请求头 `x-user-id` 使用。选择提交建议同时携带 `idempotency-key`，重复请求会返回同一份选择结果。当前实现使用内存仓储，服务重启后数据会清空；数据库接入将在业务闭环验证后完成。
