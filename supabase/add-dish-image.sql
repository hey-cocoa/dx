-- =====================================================================
-- 菜品图片功能：dishes 表加 image_url 字段 + 建公开图片桶 dish-images
-- 用法：Supabase 后台 → SQL Editor → New query → 粘贴 → Run（可重复执行）
-- 说明：
--   1) 图片存在 Supabase Storage（免费额度 1GB），数据库只存公开 URL；
--   2) 桶设为公开读，顾客端无需登录即可看图；
--   3) 上传/更新/删除仅允许已登录且 is_admin() 为真的管理员。
-- =====================================================================

-- 1) 菜品表增加图片地址字段（可空；为空时前端显示 emoji 图标）
alter table public.dishes add column if not exists image_url text;

-- 2) 创建公开读的图片桶（已存在则确保为 public）
insert into storage.buckets (id, name, public)
values ('dish-images', 'dish-images', true)
on conflict (id) do update set public = true;

-- 3) 存储策略：公开读取（桶本身 public，这里再补一条 select 保险）
drop policy if exists "dish-images public read" on storage.objects;
create policy "dish-images public read"
  on storage.objects for select
  using (bucket_id = 'dish-images');

-- 4) 管理员可上传
drop policy if exists "dish-images admin insert" on storage.objects;
create policy "dish-images admin insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'dish-images' and public.is_admin());

-- 5) 管理员可更新（替换图片）
drop policy if exists "dish-images admin update" on storage.objects;
create policy "dish-images admin update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'dish-images' and public.is_admin());

-- 6) 管理员可删除
drop policy if exists "dish-images admin delete" on storage.objects;
create policy "dish-images admin delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'dish-images' and public.is_admin());
