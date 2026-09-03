# 技术架构

## 1. 系统结构

```text
Flutter iOS / Android
        |
        | HTTPS REST API / WebSocket
        v
NestJS API
  |       |       |
  v       v       v
PostgreSQL Redis  对象存储
```

## 2. 客户端约定

- Flutter + Dart
- Riverpod 管理状态
- GoRouter 管理路由和深度链接
- Dio 负责网络请求
- SQLite 或 Hive 保存草稿、会话和待恢复邀请
- 所有列表、按钮和网格使用稳定尺寸，适配小屏设备
- 统一处理加载、空状态、错误、离线和只读状态

## 3. 服务端模块

- `auth`：快速登录、会话和刷新令牌
- `users`：用户资料、昵称和数据删除
- `rooms`：菜谱分享主题、成员和权限
- `menus`：个人菜谱、分类、菜品、规格和上下架
- `orders`：家人朋友的选择、明细、幂等和状态
- `invites`：邀请码、邀请令牌和深度链接
- `notifications`：截止提醒和状态通知
- `audit`：关键操作日志

## 4. 核心数据实体

```text
User
Room
RoomMember
Menu
MenuItem
MenuItemOption
Order
OrderItem
InviteToken
OperationLog
```

建议索引：`Room.status`、`RoomMember.room_id`、`Order.room_id`、`Order.user_id`、`InviteToken.token_hash`。

## 5. API 初版

```text
POST   /auth/quick-login
GET    /catalog/categories
GET    /catalog/items?categoryId=:categoryId
GET    /catalog/featured
POST   /selections
GET    /selections/mine
POST   /rooms
GET    /rooms/:roomId
POST   /rooms/:roomId/join
POST   /rooms/:roomId/invites
GET    /rooms/:roomId/menu
POST   /rooms/:roomId/menu-items
PATCH  /menu-items/:itemId
POST   /rooms/:roomId/orders
PATCH  /orders/:orderId
DELETE /orders/:orderId
GET    /rooms/:roomId/order-summary
POST   /rooms/:roomId/close
PATCH  /rooms/:roomId/status
```

## 6. 安全要求

- 全站 HTTPS，服务端校验所有输入。
- 令牌使用随机值并只存哈希，设置过期时间和撤销能力。
- 参与者按用户身份校验选择记录所有权。
- 提交选择必须携带幂等键，服务端建立唯一约束。
- 登录、邀请和订单接口限流。
- 图片限制格式、大小和数量，并进行压缩。
- 生产数据库自动备份，关键操作写入审计日志。
- 不采集通讯录、定位、支付和银行卡信息。

## 7. 环境和交付

- `dev`：本地 Docker Compose
- `staging`：供朋友内测，独立数据库
- `production`：HTTPS、备份、监控和告警
- CI 执行格式化、静态检查、单元测试、构建和数据库迁移校验
