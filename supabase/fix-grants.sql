-- 补表级权限 GRANT（在 Supabase 后台 SQL Editor 执行一次即可）
-- 作用：让匿名/登录用户能访问菜单和订单表；行级数据仍由 RLS 策略控制

grant select on public.categories to anon, authenticated;
grant select on public.dishes to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant insert, update, delete on public.dishes to authenticated;
grant select, insert, update on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
