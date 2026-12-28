-- Claim review, admin role, returns, storage scoping. Run after 004. Safe to re-run.
begin;
create table if not exists public.admin_users (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select exists (select 1 from public.admin_users where user_id = auth.uid()) $$;

alter table public.items drop constraint if exists items_status_valid;
alter table public.items add constraint items_status_valid check (status in ('open','claimed','returned','withdrawn','removed'));
alter table public.claims drop constraint if exists claims_status_valid;
alter table public.claims add constraint claims_status_valid check (status in ('pending','approved','rejected','resolved'));
alter table public.claims add column if not exists review_reason text check (char_length(review_reason) <= 500);
alter table public.claims add column if not exists reviewed_at timestamptz;
alter table public.claims add column if not exists reviewed_by text;
-- Claims made before this migration were promised admin-only visibility.
alter table public.claims add column if not exists finder_visible boolean not null default false;
alter table public.claims alter column finder_visible set default true;

-- One active claim per person per item, one approved claim per item.
update public.claims c set status = 'rejected', review_reason = 'Duplicate claim'
 where c.status = 'pending' and exists (select 1 from public.claims d where d.item_id = c.item_id
   and d.contact_email = c.contact_email and d.status in ('pending','approved') and (d.created_at, d.id) < (c.created_at, c.id));
create unique index if not exists claims_one_active on public.claims (item_id, contact_email) where status in ('pending','approved');
create unique index if not exists claims_one_approved on public.claims (item_id) where status = 'approved';

create or replace function public.clean_claim() returns trigger language plpgsql as $$
begin new.review_reason := null; new.reviewed_at := null; new.reviewed_by := null; new.finder_visible := true; return new; end $$;
drop trigger if exists claims_clean on public.claims;
create trigger claims_clean before insert on public.claims for each row execute function public.clean_claim();

create or replace function public.close_claims() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.claims set status = case when new.status = 'returned' and status = 'approved' then 'resolved' else 'rejected' end,
    reviewed_at = now() where item_id = new.id and status in ('pending','approved');
  return new;
end $$;
drop trigger if exists items_close_claims on public.items;
create trigger items_close_claims after update of status on public.items for each row
  when (new.status in ('returned','withdrawn','removed')) execute function public.close_claims();

-- Finder: list claims with the management code. Wrong codes share the existing limit.
create or replace function public.finder_claims(p_item_id uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.under_limit('bad_code', 5, interval '15 minutes') then return jsonb_build_object('error','rate_limited'); end if;
  if not exists (select 1 from public.item_contacts where item_id = p_item_id
     and manage_hash = sha256(convert_to(regexp_replace(lower(coalesce(p_code,'')), '[^0-9a-f]', '', 'g'), 'UTF8'))) then
    perform public.record_event('bad_code'); return jsonb_build_object('error','invalid');
  end if;
  return jsonb_build_object('claims', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at)
    from public.claims c where c.item_id = p_item_id and c.finder_visible), '[]'::jsonb));
end $$;

create or replace function public.review_claim(p_claim_id uuid, p_decision text, p_reason text, p_code text default null)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_item uuid; v_visible boolean;
begin
  if p_decision is null or p_decision not in ('approved','rejected') then return 'invalid'; end if;
  if p_decision = 'rejected' and trim(coalesce(p_reason,'')) = '' then return 'reason_required'; end if;
  select item_id, finder_visible into v_item, v_visible from public.claims where id = p_claim_id;
  if not public.is_admin() then
    if not public.under_limit('bad_code', 5, interval '15 minutes') then return 'rate_limited'; end if;
    if not coalesce(v_visible, false) or not exists (select 1 from public.item_contacts where item_id = v_item
       and manage_hash = sha256(convert_to(regexp_replace(lower(coalesce(p_code,'')), '[^0-9a-f]', '', 'g'), 'UTF8'))) then
      perform public.record_event('bad_code'); return 'invalid';
    end if;
  end if;
  update public.claims c set status = p_decision, review_reason = nullif(trim(p_reason),''), reviewed_at = now(),
    reviewed_by = case when public.is_admin() then auth.uid()::text else 'finder' end
    where c.id = p_claim_id and c.status = 'pending'
      and exists (select 1 from public.items i where i.id = c.item_id and i.status = 'open');
  return case when found then 'ok' else 'closed' end;
exception when unique_violation then return 'already_approved';
end $$;

-- Admin: read everything; change only through these paths.
grant select on public.claims to authenticated;
drop policy if exists "Admins read claims" on public.claims;
create policy "Admins read claims" on public.claims for select to authenticated using (public.is_admin());
drop policy if exists "Admins read items" on public.items;
create policy "Admins read items" on public.items for select to authenticated using (public.is_admin());
create or replace function public.admin_set_item(p_item_id uuid, p_status text) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'Not authorised' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('removed','returned') then raise exception 'Bad status' using errcode = '22023'; end if;
  update public.items set status = p_status where id = p_item_id and status = 'open';
  return found;
end $$;

revoke all on function public.finder_claims(uuid,text), public.review_claim(uuid,text,text,text), public.admin_set_item(uuid,text), public.close_claims() from public, anon, authenticated;
grant execute on function public.finder_claims(uuid,text), public.review_claim(uuid,text,text,text) to anon, authenticated;
grant execute on function public.admin_set_item(uuid,text) to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- 002 revoked update/delete for every bucket. Restore the grant, and block only this bucket.
grant update, delete on storage.objects to anon, authenticated;
drop policy if exists "item images no update" on storage.objects;
create policy "item images no update" on storage.objects as restrictive for update to anon, authenticated using (bucket_id <> 'item-images');
drop policy if exists "item images no delete" on storage.objects;
create policy "item images no delete" on storage.objects as restrictive for delete to anon, authenticated using (bucket_id <> 'item-images');
notify pgrst, 'reload schema';
commit;
