-- =====================================================================
-- 菜品做法信息：食材（含用量）、调料、制作步骤
-- 用法：Supabase 后台 → SQL Editor → New query → 粘贴 → Run（可重复执行）
-- 说明：
--   ingredients / seasonings 为 jsonb 数组，每项 {"name":"五花肉","amount":"500克"}；
--   steps 为 jsonb 字符串数组，按顺序存放每一步；
--   新列自动受 dishes 表已有 RLS 与 GRANT 约束，无需额外授权。
-- =====================================================================

alter table public.dishes add column if not exists ingredients jsonb not null default '[]'::jsonb;
alter table public.dishes add column if not exists seasonings  jsonb not null default '[]'::jsonb;
alter table public.dishes add column if not exists steps        jsonb not null default '[]'::jsonb;
