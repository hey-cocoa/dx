# Kitchen 我的菜 · 移动端点菜系统

一个面向小圈子亲友的免费 H5 点菜应用：普通用户浏览菜单、加购下单、查看记录；管理员在后台核销订单、管理菜品、查看菜品大全（含食材 / 调料 / 制作过程）。无需服务器、域名、备案，部署到 Cloudflare Pages + Supabase 免费版即可使用。

> 当前主线是 **`apps/web`（Vite + React + TypeScript + HashRouter）**。`apps/mobile`（Flutter）与 `services/api`（NestJS）是早期原生方案原型，仅保留参考，**不再维护、不影响当前部署**。

## 功能

### 普通用户

- **首页**：招牌推荐、分类入口、最近订单、点餐流程引导
- **点菜**：左侧分类、右侧菜品，加购购物车、备注、下单前登录拦截
- **我的记录**：查看本人历史订单与状态（待确认 / 已确认 / 已完成 / 已取消）
- **账号**：用户名 + 密码注册 / 登录（注册带确认密码），底层映射为内部邮箱，无需填写邮箱

### 管理员（底部独立三个入口，不参与点菜）

- **订单核销** `/admin/orders`：统计、状态筛选、确认 / 完成 / 取消
- **菜品管理** `/admin/dishes`：左右分栏按分类管理，增删改、上下架、图片上传、食材 / 调料 / 做法录入
- **菜品大全** `/admin/catalog`：全量菜品搜索、分类筛选、详情（食材、调料、制作过程），仅管理员可见

## 技术栈

- 前端：Vite 5 + React 18 + TypeScript + react-router-dom（HashRouter）
- 后端：Supabase（PostgreSQL + Auth + RLS + Storage），免费额度
- 数据层双模式：配置 `apps/web/.env.local` 走 Supabase 云端；未配置时自动使用 localStorage 演示模式（内置管理员 `admin / admin123`）

## 本地运行

```bash
cd apps/web
npm install
cp .env.example .env.local   # 填入 Supabase 后台 Project Settings → API 的两个值
npm run dev                  # 打开 http://localhost:5173
```

`.env.local` 需要：

- `VITE_SUPABASE_URL`：形如 `https://xxxx.supabase.co`
- `VITE_SUPABASE_ANON_KEY`：anon public key（前端公开密钥，数据安全由 RLS 保证）

> 不配置 `.env.local` 也能跑，自动进入本地演示模式，数据只保存在当前浏览器，换设备 / 清缓存会丢失。

## 数据库初始化

1. Supabase 后台 **SQL Editor** 执行 `supabase/schema.sql`（建表、RLS、`is_admin()`、`submit_order` 等）。
2. 按需执行增量脚本（均可重复运行）：
   - `supabase/add-dish-recipe.sql`：菜品食材 / 调料 / 做法字段
   - `supabase/add-dish-image.sql`：菜品图片字段 + 公开桶 `dish-images`
   - `supabase/add-category-liangcai.sql`、`supabase/move-liangban-huanggua.sql`：凉菜分类与菜品迁移
   - `supabase/reset-admin.sql`：重置管理员名单
3. 在 **Authentication → Email** 提供商中关闭 **Confirm email**（注册即登录，不发送验证邮件）。
4. 设置管理员：先在 H5 注册用户名（如 `admin`，密码至少 6 位），再执行 `supabase/reset-admin.sql`，或手动把 `admin@kitchen.local` 插入 `public.admin_emails`。

## 部署到 Cloudflare Pages

详见 [`docs/deploy-h5.md`](docs/deploy-h5.md)。要点：

- Root directory：`apps/web`
- Build command：`npm run build`
- Output directory：`dist`
- 连接 Git 仓库方式需在 Cloudflare 后台配置 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`；网页直接上传 `dist` 方式因配置已在构建时内联，无需再配环境变量。

## 目录结构

```
apps/web/          # 当前点菜 H5 主线（Vite + React + TS）
supabase/          # 建库与增量 SQL 脚本
docs/              # 部署指南、产品 / 架构 / 流程文档
apps/mobile/       # 【历史原型】Flutter 客户端，已弃用，仅参考
services/api/      # 【历史原型】NestJS 后端，已弃用，仅参考
```

## 安全说明

- `apps/web/.env.local` 已被 `.gitignore` 忽略，不会提交；`anon key` 是公开密钥，行级安全（RLS）负责数据权限。
- `service_role` key 拥有数据库最高权限，**绝不能放进前端代码**。
- 管理员判定通过 `public.is_admin()` 安全函数完成，前端不直接读取 `admin_emails` 表。
