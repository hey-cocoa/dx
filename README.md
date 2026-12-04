# Kitchen 我的菜

一个展示“我会做什么”的 App。菜品目录由固定数据或 API 下发，朋友和家人浏览后选择想吃的菜并提交给我。单人可以直接提交，多人时通过分享主题查看大家的选择。项目不处理支付、金额、分账或配送。

## 当前推荐方案（2026-12 重构：H5 网页，全免费）

主线已改为移动端 H5，代码在 `apps/web`（Vite + React + TypeScript）：

- **访客打开链接即可点菜**：Supabase 匿名登录，无需注册
- **购物车 + 昵称/备注 + 提交**，「我的记录」可查历史订单与状态
- **管理员页**（`/#/admin`）：查看全部订单、统计、确认/完成/取消
- **零成本部署**：Supabase 免费版（PostgreSQL + Auth + RLS）+ Cloudflare Pages，无需服务器、域名、备案
- 未配置 Supabase 时自动进入本地演示模式（localStorage），可先体验完整流程

快速开始：

```bash
cd apps/web
npm install
npm run dev        # 打开 http://localhost:5173
```

上线步骤见 [H5 部署指南](docs/deploy-h5.md)，数据库初始化脚本见 [`supabase/schema.sql`](supabase/schema.sql)。

> `apps/mobile`（Flutter）与 `services/api`（NestJS）是早期原生方案原型，保留在仓库中参考，不再是当前主线。

## 早期原生方案（Flutter + NestJS，保留参考）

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
