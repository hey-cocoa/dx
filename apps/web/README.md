# kitchen-web · 我的菜 H5

移动端优先的点菜网页应用，Vite + React + TypeScript，数据层支持两种模式：

- **云端模式**：配置 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 后使用 Supabase（PostgreSQL + 匿名登录 + RLS）
- **演示模式**：未配置环境变量时自动启用，数据保存在浏览器 localStorage，可直接体验完整流程

## 本地开发

```bash
npm install
npm run dev
```

打开 http://localhost:5173 。

## 构建

```bash
npm run build   # 类型检查 + 产出 dist/
npm run preview  # 本地预览构建产物
```

## 目录结构

```
src/
├── main.tsx              # 入口（HashRouter + CartProvider）
├── App.tsx               # 路由与底部导航
├── styles.css            # 全部样式（移动端优先，max-width 480px）
├── types.ts              # 与 Supabase 表对应的类型
├── lib/
│   ├── supabase.ts       # Supabase 客户端（未配置时为 null）
│   ├── demo.ts           # 本地演示模式（localStorage）
│   ├── api.ts            # 统一数据访问层，自动切换云端/演示
│   └── format.ts         # 时间格式化
├── state/cart.tsx        # 购物车 Context（持久化到 localStorage）
├── components/TabBar.tsx
└── pages/
    ├── MenuPage.tsx      # 点菜页：分类、菜品、购物车、结算弹层
    ├── HistoryPage.tsx   # 我的点菜记录
    └── AdminPage.tsx     # 管理员登录与订单管理
```

## 部署

见仓库根目录 `docs/deploy-h5.md`（Supabase 初始化 + Cloudflare Pages 部署步骤）。
数据库脚本在 `supabase/schema.sql`。
