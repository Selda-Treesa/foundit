-- FoundIt Day 2. Run once, after 001_schema.sql and 002_storage.sql. Safe to re-run.
begin;

-- 1. New categories and the 'returned' status (existing rows are converted, not deleted)
alter table public.items drop constraint if exists items_category_valid;
alter table public.items drop constraint if exists items_status_valid;

update public.items set category = case category
  when 'Books & Stationery' then 'Books and Notes'
  when 'ID Cards & Documents' then 'ID Cards'
  when 'Personal Belongings' then 'Other'
  else category end;
update public.items set status = 'returned' where status = 'resolved';

alter table public.items add constraint items_category_valid check (category in
  ('Electronics','ID Cards','Books and Notes','Bags','Clothing','Accessories','Keys','Stationery','Other'));
alter table public.items add constraint items_status_valid check (status in ('open','claimed','returned'));

-- Public flags only say WHICH contact buttons to show. They hold no contact data.
alter table public.items add column if not exists allow_whatsapp boolean not null default false;
alter table public.items add column if not exists allow_email boolean not null default false;

-- 2. Private contact details and management-code hashes. No anon access at all.
create table if not exists public.item_contacts (
  item_id uuid primary key references public.items(id) on delete cascade,
  contact_name text not null check (char_length(contact_name) between 2 and 80),
  whatsapp_consent boolean not null default false,
  whatsapp_number text check (whatsapp_number ~ '^[1-9][0-9]{7,14}$'),
  contact_email text check (char_length(contact_email) <= 254 and contact_email ~ '^[^@\s?&#]+@[^@\s?&#]+\.[^@\s?&#]+$'),
  email_consent boolean not null default false,
  manage_hash bytea not null,
  constraint whatsapp_needs_consent check (whatsapp_consent = (whatsapp_number is not null)),
  constraint email_consent_needs_email check (not email_consent or contact_email is not null)
);
alter table public.item_contacts enable row level security;
revoke all on table public.item_contacts from anon, authenticated;

-- 3. Listings are now created only through create_listing (atomic, validated)
drop policy if exists "Anonymous can submit open items" on public.items;
revoke insert on table public.items from anon, authenticated;

drop policy if exists "Public can view items" on public.items;
create policy "Public can view items" on public.items
  for select to anon, authenticated using (status = 'open');

create or replace function public.create_listing(
  p_type text, p_title text, p_category text, p_description text, p_location text,
  p_item_date date, p_image_url text, p_contact_name text, p_whatsapp text,
  p_whatsapp_consent boolean, p_email text, p_email_consent boolean
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_code text := replace(gen_random_uuid()::text, '-', '');
  v_whatsapp text := case when coalesce(p_whatsapp_consent, false) then nullif(trim(p_whatsapp), '') end;
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_email_ok boolean := coalesce(p_email_consent, false);
begin
  if char_length(trim(coalesce(p_description, ''))) < 10 then
    raise exception 'Description must be at least 10 characters.' using errcode = '22023';
  end if;
  if p_item_date is null or p_item_date > current_date + 1 then
    raise exception 'Enter a valid date.' using errcode = '22023';
  end if;
  if coalesce(p_whatsapp_consent, false) and v_whatsapp is null then
    raise exception 'A WhatsApp number is required when WhatsApp contact is enabled.' using errcode = '22023';
  end if;
  v_email_ok := v_email_ok and v_email is not null;
  if lower(trim(p_type)) = 'lost' and v_whatsapp is null and not v_email_ok then
    raise exception 'A lost report needs WhatsApp or email contact.' using errcode = '22023';
  end if;

  insert into public.items (title, description, category, type, location, item_date, image_url, allow_whatsapp, allow_email)
  values (p_title, p_description, p_category, p_type, p_location, p_item_date, p_image_url, v_whatsapp is not null, v_email_ok)
  returning id into v_id;

  insert into public.item_contacts
  values (v_id, trim(p_contact_name), v_whatsapp is not null, v_whatsapp, v_email, v_email_ok,
          sha256(convert_to(v_code, 'UTF8')));

  return jsonb_build_object('id', v_id, 'manage_code', v_code);
end;
$$;

-- Returns one consented contact value for one open listing, only when asked.
create or replace function public.get_listing_contact(p_item_id uuid, p_channel text)
returns text
language sql stable security definer set search_path = public, pg_temp
as $$
  select case
    when p_channel = 'whatsapp' and c.whatsapp_consent then c.whatsapp_number
    when p_channel = 'email' and c.email_consent then c.contact_email
  end
  from public.item_contacts c
  join public.items i on i.id = c.item_id
  where i.id = p_item_id and i.status = 'open';
$$;

-- The only way a visitor can change a listing: open -> returned, with the right code.
create or replace function public.mark_item_returned(p_item_id uuid, p_code text)
returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update public.items i set status = 'returned'
  from public.item_contacts c
  where i.id = p_item_id and c.item_id = i.id and i.status = 'open'
    and c.manage_hash = sha256(convert_to(regexp_replace(lower(coalesce(p_code, '')), '[^0-9a-f]', '', 'g'), 'UTF8'));
  return found;
end;
$$;

create or replace function public.list_open_locations()
returns setof text
language sql stable security invoker set search_path = public
as $$
  select min(trim(location)) from public.items where status = 'open'
  group by lower(trim(location)) order by 1;
$$;

revoke all on function public.create_listing(text,text,text,text,text,date,text,text,text,boolean,text,boolean) from public;
revoke all on function public.get_listing_contact(uuid,text) from public;
revoke all on function public.mark_item_returned(uuid,text) from public;
grant execute on function public.create_listing(text,text,text,text,text,date,text,text,text,boolean,text,boolean) to anon, authenticated;
grant execute on function public.get_listing_contact(uuid,text) to anon, authenticated;
grant execute on function public.mark_item_returned(uuid,text) to anon, authenticated;
grant execute on function public.list_open_locations() to anon, authenticated;

-- 4. Claims: active FOUND listings only. Still insert-only for the public.
alter table public.claims add column if not exists identifying_details text
  check (char_length(identifying_details) <= 1000);

drop policy if exists "Anonymous can submit pending claims" on public.claims;
create policy "Anonymous can submit pending claims" on public.claims
  for insert to anon, authenticated
  with check (
    status = 'pending'
    and char_length(trim(claimant_name)) between 2 and 120
    and char_length(trim(coalesce(message, ''))) between 20 and 1500
    and exists (select 1 from public.items i
                where i.id = claims.item_id and i.status = 'open' and i.type = 'found')
  );

-- 5. A public bucket serves image URLs without a SELECT policy; removing it stops
--    anyone from listing every file in the bucket.
drop policy if exists "Public can view item images" on storage.objects;

notify pgrst, 'reload schema';
commit;
