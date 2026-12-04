-- =====================================================================
-- 新增「凉菜」分类，并排到素菜之后、汤羹之前（按名称幂等，可重复执行）
-- 用法：Supabase 后台 → SQL Editor → New query → 粘贴 → Run
-- 说明：不写死 UUID，避免格式错误；重复执行不会产生重复分类。
-- =====================================================================

-- 1) 插入凉菜分类（已存在同名分类则跳过）
insert into public.categories (id, name, icon, sort_order)
select gen_random_uuid(), '凉菜', '🥒', 3
where not exists (
  select 1 from public.categories where name = '凉菜'
);

-- 2) 按名称显式重排分类顺序（重复执行结果一致）
update public.categories set sort_order = 1 where name = '荤菜';
update public.categories set sort_order = 2 where name = '素菜';
update public.categories set sort_order = 3 where name = '凉菜';
update public.categories set sort_order = 4 where name = '汤羹';
update public.categories set sort_order = 5 where name = '主食';
update public.categories set sort_order = 6 where name = '饮品甜品';
