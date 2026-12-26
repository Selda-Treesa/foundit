-- FoundIt Day 1 Storage Setup
-- Run this script AFTER 001_schema.sql in Supabase Dashboard -> SQL Editor -> New query.

-- Create or update the public item-images bucket (5 MB max, JPG/PNG/WEBP only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-images',
  'item-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Ensure helper exists even if scripts are inspected independently
create or replace function public.is_allowed_item_image_path(object_name text)
returns boolean
language sql
immutable
as $$
  select object_name is not null
    and object_name ~ '^uploads/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp)$';
$$;

-- Remove old or conflicting policies for item-images if re-running
drop policy if exists "Public can view item images" on storage.objects;
drop policy if exists "Anonymous can upload new item images" on storage.objects;

-- Allow anyone to view photographs in the item-images bucket
create policy "Public can view item images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'item-images');

-- Allow anonymous uploads strictly under uploads/<uuid>.<ext>
-- Because UPDATE and DELETE are revoked below, existing images cannot be overwritten or deleted.
create policy "Anonymous can upload new item images"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'item-images'
    and public.is_allowed_item_image_path(name)
  );

-- Note: This revokes UPDATE and DELETE on storage.objects project-wide
-- for anon and authenticated roles so uploaded images remain immutable.
revoke update, delete on table storage.objects from anon, authenticated;
