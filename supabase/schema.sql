-- =====================================================================
-- 我的菜 H5 · Supabase 数据库初始化脚本
-- 用法：Supabase 后台 → SQL Editor → New query → 粘贴本文件全部内容 → Run
-- 幂等：可重复执行（create table if not exists / on conflict do nothing）
-- =====================================================================

create extension if not exists pgcrypto;

-- ========== 表结构 ==========

create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  icon        text not null default '🍽️',
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.dishes (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete cascade,
  name         text not null,
  description  text not null default '',
  emoji        text not null default '🍽️',
  tags         text[] not null default '{}',
  is_available boolean not null default true,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);

create table if not exists public.orders (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  nickname    text not null default '匿名食客',
  note        text,
  status      text not null default 'submitted'
              check (status in ('submitted', 'confirmed', 'done', 'cancelled')),
  total_items int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.order_items (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders(id) on delete cascade,
  dish_id    uuid references public.dishes(id) on delete set null,
  dish_name  text not null,
  emoji      text not null default '🍽️',
  quantity   int not null default 1 check (quantity > 0),
  note       text,
  created_at timestamptz not null default now()
);

-- 管理员邮箱名单（前端不直接读这张表，由 is_admin() 函数判断）
create table if not exists public.admin_emails (
  email      text primary key,
  created_at timestamptz not null default now()
);

create index if not exists idx_dishes_category  on public.dishes(category_id);
create index if not exists idx_orders_user       on public.orders(user_id);
create index if not exists idx_orders_created    on public.orders(created_at desc);
create index if not exists idx_order_items_order on public.order_items(order_id);

-- updated_at 自动更新
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ========== 管理员判断函数（security definer，绕过 RLS 查名单） ==========

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.admin_emails
    where email = coalesce(auth.jwt() ->> 'email', '')
  );
$$;

grant execute on function public.is_admin() to authenticated;

-- ========== 行级安全策略 RLS ==========

alter table public.categories  enable row level security;
alter table public.dishes      enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;
alter table public.admin_emails enable row level security;

-- 分类：所有人可读，仅管理员可写
drop policy if exists "菜单公开可读" on public.categories;
create policy "菜单公开可读" on public.categories
  for select using (true);

drop policy if exists "管理员可写分类" on public.categories;
create policy "管理员可写分类" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- 菜品：所有人可读，仅管理员可写
drop policy if exists "菜品公开可读" on public.dishes;
create policy "菜品公开可读" on public.dishes
  for select using (true);

drop policy if exists "管理员可写菜品" on public.dishes;
create policy "管理员可写菜品" on public.dishes
  for all using (public.is_admin()) with check (public.is_admin());

-- 订单：登录用户可创建自己的订单；本人可读；管理员可读全部、可更新状态
drop policy if exists "用户可创建自己的订单" on public.orders;
create policy "用户可创建自己的订单" on public.orders
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "用户可读自己的订单" on public.orders;
create policy "用户可读自己的订单" on public.orders
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "管理员可更新订单" on public.orders;
create policy "管理员可更新订单" on public.orders
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 订单明细：只能挂在自己的订单下；本人可读，管理员可读全部
drop policy if exists "用户可创建自己订单的明细" on public.order_items;
create policy "用户可创建自己订单的明细" on public.order_items
  for insert to authenticated
  with check (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
  );

drop policy if exists "用户可读自己订单的明细" on public.order_items;
create policy "用户可读自己订单的明细" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())
    )
  );

-- admin_emails 不建任何前端策略：普通用户无法读取，is_admin() 以 definer 身份查询

-- ========== 表级权限 GRANT（RLS 管行级，GRANT 管角色能否访问表） ==========
-- 菜单公开读；登录用户可写菜单，写操作仍由 RLS 限制为管理员
grant select on public.categories to anon, authenticated;
grant select on public.dishes to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant insert, update, delete on public.dishes to authenticated;

-- 订单与明细：仅登录用户（匿名登录后也是 authenticated 角色）可访问，行级由 RLS 控制
grant select, insert, update on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;

-- admin_emails 不授予前端角色任何权限，仅 is_admin() 函数以 definer 身份读取

-- ========== 提交订单 RPC（事务：订单 + 明细一次写入） ==========

create or replace function public.submit_order(
  p_nickname text,
  p_note    text,
  p_items   jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_item     jsonb;
  v_total    int := 0;
  v_qty      int;
begin
  if auth.uid() is null then
    raise exception '请先登录后再下单';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception '点菜明细不能为空';
  end if;

  insert into public.orders (user_id, nickname, note, status, total_items)
  values (
    auth.uid(),
    coalesce(nullif(trim(coalesce(p_nickname, '')), ''), '匿名食客'),
    nullif(trim(coalesce(p_note, '')), ''),
    'submitted',
    0
  )
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := greatest(coalesce((v_item ->> 'quantity')::int, 1), 1);

    insert into public.order_items (order_id, dish_id, dish_name, emoji, quantity, note)
    values (
      v_order_id,
      nullif(v_item ->> 'dish_id', '')::uuid,
      coalesce(v_item ->> 'dish_name', '未命名菜品'),
      coalesce(v_item ->> 'emoji', '🍽️'),
      v_qty,
      nullif(v_item ->> 'note', '')
    );

    v_total := v_total + v_qty;
  end loop;

  update public.orders set total_items = v_total where id = v_order_id;
  return v_order_id;
end;
$$;

grant execute on function public.submit_order(text, text, jsonb) to authenticated;

-- ========== 示例菜单数据（可在 Table Editor 里随意改） ==========

insert into public.categories (id, name, icon, sort_order) values
  ('11111111-1111-1111-1111-111111111101', '荤菜',     '🍖', 1),
  ('11111111-1111-1111-1111-111111111102', '素菜',     '🥬', 2),
  ('11111111-1111-1111-1111-111111111106', '凉菜',     '🥒', 3),
  ('11111111-1111-1111-1111-111111111103', '汤羹',     '🍲', 4),
  ('11111111-1111-1111-1111-111111111104', '主食',     '🍚', 5),
  ('11111111-1111-1111-1111-111111111105', '饮品甜品', '🧋', 6)
on conflict (id) do nothing;

insert into public.dishes (id, category_id, name, description, emoji, tags, sort_order) values
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111101', '红烧肉',       '肥而不腻，入口即化，下饭神器',   '🍖', array['招牌','下饭'], 1),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', '可乐鸡翅',     '甜咸口，色泽红亮，小朋友最爱',   '🍗', array['人气'], 2),
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111101', '番茄炖牛腩',   '酸甜浓郁，牛腩软烂',             '🥘', array['炖菜'], 3),
  ('22222222-2222-2222-2222-222222222204', '11111111-1111-1111-1111-111111111102', '番茄炒蛋',     '家常经典，酸甜开胃',             '🍅', array['快手'], 1),
  ('22222222-2222-2222-2222-222222222205', '11111111-1111-1111-1111-111111111102', '麻婆豆腐',     '麻辣鲜香，嫩豆腐一夹就碎',       '🌶️', array['下饭','微辣'], 2),
  ('22222222-2222-2222-2222-222222222206', '11111111-1111-1111-1111-111111111102', '蒜蓉西兰花',   '清爽脆嫩，蒜香浓郁',             '🥦', array['清淡'], 3),
  ('22222222-2222-2222-2222-222222222207', '11111111-1111-1111-1111-111111111102', '酸辣土豆丝',   '爽脆开胃，酸辣过瘾',             '🥔', array['酸辣'], 4),
  ('22222222-2222-2222-2222-222222222208', '11111111-1111-1111-1111-111111111106', '凉拌黄瓜',     '清脆爽口，解腻小菜',             '🥒', array['凉菜'], 5),
  ('22222222-2222-2222-2222-222222222209', '11111111-1111-1111-1111-111111111103', '玉米排骨汤',   '清甜暖胃，排骨脱骨',             '🌽', array['炖汤'], 1),
  ('22222222-2222-2222-2222-222222222210', '11111111-1111-1111-1111-111111111103', '紫菜蛋花汤',   '三分钟快手汤，鲜香味美',         '🥣', array['快手'], 2),
  ('22222222-2222-2222-2222-222222222211', '11111111-1111-1111-1111-111111111104', '蛋炒饭',       '粒粒分明，蛋香十足',             '🍚', array['主食'], 1),
  ('22222222-2222-2222-2222-222222222212', '11111111-1111-1111-1111-111111111104', '葱油拌面',     '葱香浓郁，简单却惊艳',           '🍜', array['主食'], 2),
  ('22222222-2222-2222-2222-222222222213', '11111111-1111-1111-1111-111111111105', '红糖冰粉',     '滑溜溜解辣甜品，配山楂碎',       '🍧', array['甜品'], 1),
  ('22222222-2222-2222-2222-222222222214', '11111111-1111-1111-1111-111111111105', '柠檬蜂蜜水',   '酸甜清爽，冰镇更好喝',           '🍋', array['饮品'], 2)
on conflict (id) do nothing;

-- =====================================================================
-- 管理员设置（用户名 + 密码体系；前端会把「名称」自动映射为 名称@kitchen.local）
-- 前置步骤：Supabase 后台 Authentication → Providers → Email → 关闭「Confirm email」并保存
--   （否则注册后需要邮箱验证才能登录；本应用不发验证邮件）
--
-- 1. 打开 H5 的 /#/login，注册一个管理员名称（例如 admin）和密码
-- 2. 把该名称对应的内部邮箱加入名单（名称统一小写，后缀固定 @kitchen.local）：
--
-- insert into public.admin_emails (email)
-- values ('admin@kitchen.local')
-- on conflict (email) do nothing;
--
-- 3. 刷新 H5 页面（或退出后重新登录），底部即出现「管理」入口
-- 普通用户注册后默认不是管理员，不需要加入此表。
-- =====================================================================
