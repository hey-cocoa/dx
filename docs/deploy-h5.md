# H5 点菜应用部署指南（全免费方案）

移动端 H5（`apps/web`，Vite + React + HashRouter）+ Supabase 免费版 + Cloudflare Pages。
全程不需要服务器、域名、备案、信用卡，亲友打开链接即可点菜。

---

## 方案概览

| 部分 | 服务 | 免费额度 |
| --- | --- | --- |
| 网页前端 | Cloudflare Pages | 不限流量、不限请求数，每月 500 次构建 |
| 数据库 | Supabase PostgreSQL | 500MB 数据库、1GB 文件存储、5 万月活 |
| 登录 | Supabase Auth（用户名 + 密码） | 注册即登录，底层映射为内部邮箱，用户无需填邮箱 |
| 菜品图片 | Supabase Storage 公开桶 `dish-images` | 免费 1GB 存储，图片走 Supabase 域名 |

> 旧的 Flutter（`apps/mobile`）和 NestJS（`services/api`）工程保留在仓库中作为早期原型，新方案不再依赖它们。

---

## 一、注册 Supabase 并创建项目

1. 打开 <https://supabase.com>，用 GitHub 或邮箱注册（免费，无需信用卡）。
2. 点击 **New project**：
   - Project name：随便填，例如 `kitchen`
   - Database password：生成并妥善保存（数据库密码，日常用不到但别丢）
   - Region：优先选 **Northeast Asia (Tokyo)** 或 **Southeast Asia (Singapore)**，离国内更近
3. 等待约 2 分钟，项目状态变为 Ready。

## 二、初始化数据库

1. 左侧菜单 **SQL Editor** → **New query**。
2. 打开仓库里的 `supabase/schema.sql`，全部复制粘贴进去 → **Run**，看到 `Success` 即完成。
   - 自动建好：分类、菜品、订单、订单明细、管理员名单等表；
   - 建好行级安全策略（RLS）、提交订单的事务函数 `submit_order`、管理员判断函数 `is_admin`；
   - 插入分类与示例菜品。
3. 后续增量脚本（按需要逐个执行，均可重复运行）：
   - `supabase/add-dish-recipe.sql`：菜品增加食材 / 调料 / 做法字段；
   - `supabase/add-dish-image.sql`：菜品增加 `image_url` 字段并创建公开图片桶 `dish-images`（**要用菜品图片就必须跑**）；
   - `supabase/add-category-liangcai.sql`、`supabase/move-liangban-huanggua.sql`：凉菜分类与菜品迁移（已执行过可跳过）；
   - `supabase/reset-admin.sql`：重置管理员名单。

## 三、关闭邮箱验证（注册即登录，必做）

本应用用「名称 + 密码」注册，底层映射成 `名称@kitchen.local` 内部邮箱，**不发送验证邮件**。因此必须关闭邮箱确认，否则注册后无法登录：

1. 左侧 **Authentication** → **Sign In / Providers**（或 **Providers**）。
2. 找到 **Email** 提供商，点开。
3. 关闭 **Confirm email**（确认邮箱）开关 → **Save**。

> 「Anonymous sign-ins」匿名登录开关保持关闭即可。

## 四、注册账号与设置管理员

### 普通用户（亲友）

1. 打开 H5（本地 `http://localhost:5173/#/login`，部署后为 `https://你的域名/#/login`）。
2. 切到「注册」，填写**名称**（2-20 位字母、数字、下划线或连字符，例如 `zhangsan`）和密码（**至少 6 位**），再输一次确认密码。
3. 注册成功即自动登录，之后即可点菜、在「我的记录」查看历史。

> 名称只支持字母/数字/下划线等 ASCII 字符（Supabase 邮箱格式限制），用户感知不到内部邮箱；订单里显示的就是这个名称。

### 管理员（你自己）

1. 先按普通用户流程在 H5 注册管理员名称，例如 `admin`（密码至少 6 位，建议 `admin123`；若坚持用 `admin` 这种 5 位密码，需先在 **Authentication → Providers → Email** 把最小密码长度调低）。
2. 回到 **SQL Editor**，执行下面语句，把名称对应的内部邮箱加入管理员名单（**名称统一小写**，后缀固定 `@kitchen.local`）：

```sql
insert into public.admin_emails (email)
values ('admin@kitchen.local')
on conflict (email) do nothing;
```

3. 刷新 H5（或退出重新登录），底部导航会变成管理员的三个入口：
   - **订单核销** `/admin/orders`：今日/待确认/累计统计、按状态筛选、确认 / 完成 / 取消订单；
   - **菜品管理** `/admin/dishes`：左右分栏按分类管理菜品，新增 / 编辑 / 上下架 / 删除、上传图片、维护食材调料与做法；
   - **菜品大全** `/admin/catalog`：所有菜品搜索、分类筛选、点击查看详情（含食材、调料、制作过程），仅管理员可见。

> 管理员不参与点菜，点菜 / 下单 / 查看记录是普通用户（访客）的功能。给另一个人管理员权限：让他先注册名称，再把 `他的名称@kitchen.local` 插入 `admin_emails`。

## 五、本地运行

```bash
cd apps/web
npm install
cp .env.example .env.local   # 若没有 .env.example 可直接新建 .env.local
```

编辑 `.env.local`，填入 Supabase 后台 **Project Settings → API** 里的：

- `VITE_SUPABASE_URL`：Project URL，形如 `https://xxxx.supabase.co`
- `VITE_SUPABASE_ANON_KEY`：anon public 密钥（前端公开密钥，可放心写进前端）

然后启动：

```bash
npm run dev
```

浏览器打开 <http://localhost:5173>。

> **不填 `.env.local` 也能跑**：自动进入「本地演示模式」，数据保存在浏览器 localStorage，可完整体验注册/登录、点菜、历史、菜品与订单管理流程；演示模式内置管理员 `admin / admin123`。但数据只在当前浏览器，换设备/清缓存会丢。

---

## 六、部署到 Cloudflare Pages

部署前先在本地构建一次，产物在 `apps/web/dist`：

```bash
cd apps/web
npm run build
```

> Vite 会把 `.env.local` 里的 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` **在构建时打进 JS**。所以只要本地 `.env.local` 配好了，`dist` 里就已包含云端配置，下面「方式 A 网页拖拽」**不需要**再在 Cloudflare 后台配环境变量。

### 方式 A：网页直接上传 dist（最快，推荐首次上线，约 5 分钟）

无需 Git、无需命令行、无需在 Cloudflare 配环境变量：

1. 登录 Cloudflare Dashboard：<https://dash.cloudflare.com>（免费注册，无需信用卡）。
2. 左侧 **Workers & Pages** → **Create** → 选 **Pages** 标签 → **Upload assets**（上传资产；不同版本界面可能叫「直接上传 / Upload」，找不到就在顶部搜索 `Pages`）。
3. 项目名填 `kitchen`（最终地址为 `https://kitchen.pages.dev`，若被占用就换个名字，如 `kitchen-menu`）。
4. 把本地 **`apps/web/dist` 文件夹本身**拖进上传区（注意是 `dist` 文件夹，里面有 `index.html`、`assets`、`_redirects`；不要拖 `apps/web` 父目录），然后点 **Deploy site**。
5. 等待约 1 分钟，出现 `Success` 并给出 `https://项目名.pages.dev` 地址，发给亲友即可。

> 以后改了代码：本地重新 `npm run build`，再到 Cloudflare Pages 项目里 **Create deployment → Upload assets** 上传新的 `dist` 即可。

### 方式 B：连接 GitHub 仓库（长期方案，push 自动部署）

1. 把项目推到 GitHub / GitLab。
2. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，选择仓库。
3. 构建设置：
   - Framework preset：**Vite**
   - Root directory：`apps/web`
   - Build command：`npm run build`
   - Build output directory：`dist`
4. **Environment variables** 中添加（Git 方式在 Cloudflare 云端构建，没有本地 `.env.local`，这两个必须配，否则构建出的包会退回本地演示模式）：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. 点 **Save and Deploy**，约 1 分钟得到 `https://项目名.pages.dev`；以后 `git push` 自动重新部署。

### 方式 C：命令行 wrangler（适合熟悉终端）

```bash
cd apps/web
npm run build
npx wrangler login                 # 首次会打开浏览器，登录并授权 Cloudflare
npx wrangler pages deploy dist --project-name=kitchen-web
```

按提示完成后即可得到线上地址。

### 部署后必做的 3 件事

1. **配置 Supabase 回调域名**：Supabase 后台 **Authentication → URL Configuration**：
   - Site URL 填 `https://你的项目名.pages.dev`；
   - Redirect URLs 增加 `https://你的项目名.pages.dev/**`（保存）。
   （本应用用密码登录、已关闭邮箱确认，不强制依赖回调，但配上更稳，以后开邮箱/OAuth 也不用再改。）
2. **菜品图片**：若要在菜品里传图，确认已执行 `supabase/add-dish-image.sql`，且 Supabase Storage 里存在公开桶 `dish-images`。
3. **真机回归**：手机浏览器打开 `https://你的项目名.pages.dev`，走一遍「注册 → 登录 → 下单 → 管理员核销」；在手机浏览器菜单选「添加到主屏幕」，可像 App 一样从桌面图标进入。

---

## 七、保持在线（防止免费项目被暂停）

Supabase 免费项目 **7 天没有任何数据库活动就会自动暂停**，暂停后网页打开是空白/一直「加载中」，必须去 Dashboard 手动点 Restore。解决办法有两个：

### 方案 A：定时唤醒（已配好，零成本）

仓库里 `services/keepalive` 是一个 Cloudflare Worker，每 6 小时自动请求一次 Supabase 的 REST 接口，制造活动，项目就不会进入暂停状态。

- Worker 地址：`https://kitchen-keepalive.proxylite-test.workers.dev`（浏览器打开会立刻 ping 一次，返回 JSON 表示成功）
- 定时：`0 */6 * * *`（每 6 小时），配置在 `services/keepalive/wrangler.toml`
- 重新部署：`cd services/keepalive && npx wrangler deploy`
- 免费额度：Worker 免费每天 10 万次请求，这里每天 4 次，可以忽略

> 注意：如果项目已经被暂停，Worker 的 ping 会失败（返回 526），**不能自动恢复**，仍需去 Dashboard 手动 Restore；但恢复之后有了它就不会再被暂停。

### 方案 B：升级 Supabase Pro（$25/月）

升级后项目不会暂停，还带自动备份（7 天）、更高额度。适合真正对外长期使用。

### 方案 C：换不会休眠的数据库

Neon / Turso / Cloudflare D1 等免费库不会「暂停等项目手动恢复」（Neon 是休眠后自动唤醒，首次访问慢约 1 秒）。但本项目的登录、权限、订单都依赖 Supabase Auth + RLS，迁移工作量较大，不建议在试用阶段折腾。

---

## 八、日常维护与注意事项

- **免费项目会暂停**：Supabase 免费项目 7 天没有数据库活动会自动暂停，有人访问/下单后在后台点恢复即可，数据不会丢；长期不用时建议定期导出备份。
- **备份**：免费层没有自动备份。可在 Supabase 后台 **Database → Backups** 手动备份，或用 `pg_dump` 定期导出 SQL。
- **国内访问**：Cloudflare Pages 的 `*.pages.dev` 与 Supabase 节点都在境外，国内手机网络访问速度不保证，小圈子亲友试用没问题；微信内打开有时会提示「在浏览器打开」。若以后要在微信里大规模传播、要求秒开，需要国内云服务器 + ICP 备案域名（非免费，一年几十到一百多元）。
- **菜品图片**：已支持上传（压缩到最长边 800px、JPEG），图片存 Supabase Storage 公开桶 `dish-images`，数据库只存 URL；没图时前端显示 emoji 占位。
- **密钥安全**：`anon key` 是公开密钥（前端必然可见），数据安全由 RLS 策略保证；**`service_role` key 拥有数据库最高权限，绝不能放进前端代码**。
- **修改菜单**：管理员可直接在 H5「菜品管理」里新增、编辑、上下架、删除、传图、维护食材/调料/做法，前端刷新后生效；也可在 Supabase 后台 **Table Editor → dishes / categories** 直接改。
- **前端崩溃兜底**：应用已加全局错误边界，某个页面渲染异常时会显示「刷新 / 回首页」而不是整页白屏。

## 功能清单

- 普通用户：首页（招牌推荐、分类入口、最近订单、点餐流程）、左右分栏点菜、购物车、备注、下单前登录拦截、「我的记录」历史订单与状态
- 登录 / 注册：用户名 + 密码（注册带确认密码），注册即登录；未登录可浏览菜单，下单前引导登录
- 管理员（底部独立三入口，不参与点菜）：
  - 订单核销：统计、状态筛选、确认 / 完成 / 取消
  - 菜品管理：左右分栏按分类管理，增删改、上下架、图片上传、食材 / 调料 / 做法录入
  - 菜品大全：全量菜品搜索与分类筛选、详情查看（含食材、调料、制作过程），仅管理员可见
- 体验细节：进入首页居中「怎么点菜」引导弹窗（本次会话只自动弹一次，可手动再次打开）、全局错误边界、移动端 H5 适配
- 本地演示模式：未配置 Supabase 时用 localStorage 模拟完整流程（内置 admin/admin123）
