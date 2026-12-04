-- =====================================================================
-- 管理员重置：移除旧 QQ 邮箱管理员 + 加入新 admin（名称 admin 映射为 admin@kitchen.local）
-- 用法：Supabase 后台 → SQL Editor → New query → 粘贴 → Run
-- 注意：本脚本只设置「管理员名单」；可登录的账号本身要在
--       Authentication → Users → Add user → Create user 中创建（邮箱 admin@kitchen.local）。
-- =====================================================================

-- 1) 移除旧的 QQ 邮箱管理员记录（不存在也不会报错）
delete from public.admin_emails where email = '2294074206@qq.com';

-- 2) 加入新 admin 的内部邮箱（名称统一小写，后缀固定 @kitchen.local）
insert into public.admin_emails (email)
values ('admin@kitchen.local')
on conflict (email) do nothing;
