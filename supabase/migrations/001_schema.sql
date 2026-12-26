-- FoundIt Day 1 Database Schema
-- Run this script in Supabase Dashboard -> SQL Editor -> New query.
-- No authentication or profiles table is required.

create extension if not exists pgcrypto;

-- Validate uploaded object path: uploads/<uuid>.<ext>
create or replace function public.is_allowed_item_image_path(object_name text)
returns boolean
language sql
immutable
as $$
  select object_name is not null
    and object_name ~ '^uploads/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp)$';
$$;

-- Validate image_url points only to the public item-images bucket
-- (hosted Supabase *.supabase.co or local Supabase port 54321).
-- If using a custom storage domain, update both this function and
-- isAllowedImageUrl in src/utils/validation.js.
create or replace function public.is_allowed_item_image_url(url text)
returns boolean
language sql
immutable
as $$
  select url is null
    or url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/item-images/uploads/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp)$'
    or url ~ '^http://(127\.0\.0\.1|localhost):54321/storage/v1/object/public/item-images/uploads/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp)$';
$$;

-- Public campus lost & found items table
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category text not null,
  type text not null,
  location text not null,
  item_date date,
  image_url text,
  status text not null default 'open',
  created_at timestamptz not null default now(),

  constraint items_title_length check (char_length(trim(title)) between 2 and 120),
  constraint items_description_length check (description is null or char_length(description) <= 2000),
  constraint items_category_valid check (
    category in (
      'Electronics',
      'Accessories',
      'Books & Stationery',
      'Clothing',
      'ID Cards & Documents',
      'Personal Belongings',
      'Other'
    )
  ),
  constraint items_type_valid check (type in ('lost', 'found')),
  constraint items_location_length check (char_length(trim(location)) between 2 and 120),
  constraint items_date_not_future check (item_date is null or item_date <= (current_date + 1)),
  constraint items_image_url_valid check (public.is_allowed_item_image_url(image_url)),
  constraint items_status_valid check (status in ('open', 'claimed', 'resolved'))
);

create index if not exists items_created_at_idx on public.items (created_at desc);
create index if not exists items_status_type_created_idx on public.items (status, type, created_at desc);
create index if not exists items_category_idx on public.items (category);
create index if not exists items_location_idx on public.items (lower(location));

-- Normalize inserts server-side so clients cannot spoof id, status, or timestamp
create or replace function public.prepare_item_insert()
returns trigger
language plpgsql
as $$
begin
  new.id := gen_random_uuid();
  new.created_at := now();
  new.status := 'open';
  new.title := trim(new.title);
  new.description := nullif(trim(coalesce(new.description, '')), '');
  new.category := trim(new.category);
  new.type := lower(trim(new.type));
  new.location := trim(new.location);
  new.image_url := nullif(trim(coalesce(new.image_url, '')), '');
  return new;
end;
$$;

drop trigger if exists items_before_insert on public.items;
create trigger items_before_insert
  before insert on public.items
  for each row
  execute function public.prepare_item_insert();

-- Claims table (ready for the future claim workflow; no anon SELECT)
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  claimant_name text not null,
  contact_email text not null,
  message text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),

  constraint claims_name_length check (char_length(trim(claimant_name)) between 2 and 120),
  constraint claims_email_format check (
    char_length(trim(contact_email)) between 5 and 254
    and trim(contact_email) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  constraint claims_message_length check (message is null or char_length(message) <= 1500),
  constraint claims_status_valid check (status in ('pending', 'approved', 'rejected'))
);

create index if not exists claims_item_id_idx on public.claims (item_id);
create index if not exists claims_created_at_idx on public.claims (created_at desc);

-- Normalize claim inserts server-side
create or replace function public.prepare_claim_insert()
returns trigger
language plpgsql
as $$
begin
  new.id := gen_random_uuid();
  new.created_at := now();
  new.status := 'pending';
  new.claimant_name := trim(new.claimant_name);
  new.contact_email := lower(trim(new.contact_email));
  new.message := nullif(trim(coalesce(new.message, '')), '');
  return new;
end;
$$;

drop trigger if exists claims_before_insert on public.claims;
create trigger claims_before_insert
  before insert on public.claims
  for each row
  execute function public.prepare_claim_insert();

-- Row Level Security
alter table public.items enable row level security;
alter table public.claims enable row level security;

-- Lock down privileges explicitly first
revoke all on table public.items from anon, authenticated;
revoke all on table public.claims from anon, authenticated;

-- Items: public read + restricted insert (no UPDATE or DELETE)
grant select, insert on table public.items to anon, authenticated;

drop policy if exists "Public can view items" on public.items;
create policy "Public can view items"
  on public.items
  for select
  to anon, authenticated
  using (status in ('open', 'claimed', 'resolved'));

drop policy if exists "Anonymous can submit open items" on public.items;
create policy "Anonymous can submit open items"
  on public.items
  for insert
  to anon, authenticated
  with check (
    status = 'open'
    and type in ('lost', 'found')
    and category in (
      'Electronics',
      'Accessories',
      'Books & Stationery',
      'Clothing',
      'ID Cards & Documents',
      'Personal Belongings',
      'Other'
    )
    and char_length(trim(title)) between 2 and 120
    and char_length(trim(location)) between 2 and 120
    and (description is null or char_length(description) <= 2000)
    and (item_date is null or item_date <= (current_date + 1))
    and public.is_allowed_item_image_url(image_url)
  );

-- Claims: restricted insert only (no SELECT, UPDATE, or DELETE for anon)
grant insert on table public.claims to anon, authenticated;

drop policy if exists "Anonymous can submit pending claims" on public.claims;
create policy "Anonymous can submit pending claims"
  on public.claims
  for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and char_length(trim(claimant_name)) between 2 and 120
    and char_length(trim(contact_email)) between 5 and 254
    and trim(contact_email) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and (message is null or char_length(message) <= 1500)
    and exists (
      select 1
      from public.items i
      where i.id = claims.item_id
        and i.status = 'open'
    )
  );
