-- =====================================================================
-- 把「凉拌黄瓜」迁移到「凉菜」分类（按名称匹配，幂等，可重复执行）
-- 用法：Supabase 后台 → SQL Editor → New query → 粘贴 → Run
-- 说明：不写死分类 UUID，自动按「凉菜」名称匹配其真实 id；
--       若凉菜分类尚不存在，本语句影响 0 行、不会报错。
-- =====================================================================

update public.dishes d
set category_id = c.id
from public.categories c
where d.name = '凉拌黄瓜'
  and c.name = '凉菜';

-- 可选：执行后用下面语句确认结果（应显示 category = 凉菜）
-- select d.name, c.name as category
-- from public.dishes d
-- join public.categories c on c.id = d.category_id
-- where d.name = '凉拌黄瓜';
