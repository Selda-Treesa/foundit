-- Admin listing console and audit log. Run after 005. Safe to re-run.
begin;
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid, action text not null, record_id uuid not null,
  reason text, created_at timestamptz not null default now()
);
create index if not exists audit_log_record_idx on public.audit_log (record_id, created_at desc);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;

-- Logs every status change. A null actor means the listing owner (management code).
create or replace function public.log_status() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.audit_log (actor, action, record_id, reason)
  values (auth.uid(), tg_table_name || ':' || new.status, new.id,
    case when tg_table_name = 'items' then nullif(current_setting('foundit.reason', true), '')
         else to_jsonb(new)->>'review_reason' end);
  return new;
end $$;
drop trigger if exists items_audit on public.items;
create trigger items_audit after update of status on public.items for each row
  when (old.status is distinct from new.status) execute function public.log_status();
drop trigger if exists claims_audit on public.claims;
create trigger claims_audit after update of status on public.claims for each row
  when (old.status is distinct from new.status) execute function public.log_status();

create or replace function public.require_admin() returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'Not authorised' using errcode = '42501'; end if;
end $$;

create or replace function public.admin_list_items(p_search text default '', p_type text default '',
  p_status text default '', p_category text default '', p_from date default null, p_to date default null,
  p_oldest boolean default false, p_page int default 0) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.require_admin();
  return (
    with f as (
      select id, title, type, status, category, location, created_at from public.items
      where (coalesce(p_search,'') = '' or strpos(lower(title || ' ' || location || ' ' || id::text), lower(trim(p_search))) > 0)
        and (coalesce(p_type,'') = '' or type = p_type)
        and (coalesce(p_status,'') = '' or status = p_status)
        and (coalesce(p_category,'') = '' or category = p_category)
        and (p_from is null or created_at >= p_from)
        and (p_to is null or created_at < p_to + 1)
    ), page as (
      select * from f
      order by case when p_oldest then created_at end asc, created_at desc, id
      limit 25 offset greatest(p_page, 0) * 25
    )
    select jsonb_build_object(
      'total', (select count(*) from f),
      'rows', coalesce((select jsonb_agg(to_jsonb(page) order by
          case when p_oldest then created_at end asc, created_at desc, id) from page), '[]'::jsonb),
      'items', (select coalesce(jsonb_object_agg(k, n), '{}') from (select type || ' ' || status k, count(*) n from public.items group by 1) s),
      'claims', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.claims group by 1) s))
  );
end $$;

-- The only admin route to private contact data. Every call is logged.
create or replace function public.admin_item_detail(p_item_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.require_admin();
  if not exists (select 1 from public.items where id = p_item_id) then return null; end if;
  insert into public.audit_log (actor, action, record_id) values (auth.uid(), 'contact:viewed', p_item_id);
  return jsonb_build_object(
    'item', (select to_jsonb(i) from public.items i where id = p_item_id),
    'contact', (select to_jsonb(c) - 'manage_hash' from public.item_contacts c where item_id = p_item_id),
    'claims', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at), '[]') from public.claims c where item_id = p_item_id),
    'history', (select coalesce(jsonb_agg(to_jsonb(a) order by a.id desc), '[]') from public.audit_log a
      where record_id = p_item_id or record_id in (select id from public.claims where item_id = p_item_id)));
end $$;

drop function if exists public.admin_set_item(uuid, text);
create or replace function public.admin_set_item(p_item_id uuid, p_status text, p_reason text default null) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_done boolean;
begin
  perform public.require_admin();
  if p_status is null or p_status not in ('removed','returned','open') then raise exception 'Bad status' using errcode = '22023'; end if;
  if p_status = 'removed' and trim(coalesce(p_reason,'')) = '' then raise exception 'A reason is required' using errcode = '22023'; end if;
  perform set_config('foundit.reason', left(trim(coalesce(p_reason,'')), 500), true);
  update public.items set status = p_status
    where id = p_item_id and status = case when p_status = 'open' then 'removed' else 'open' end;
  v_done := found;
  perform set_config('foundit.reason', '', true);
  return v_done;
end $$;

revoke all on function public.log_status(), public.require_admin(),
  public.admin_list_items(text,text,text,text,date,date,boolean,int), public.admin_item_detail(uuid),
  public.admin_set_item(uuid,text,text) from public, anon, authenticated;
grant execute on function public.admin_list_items(text,text,text,text,date,date,boolean,int),
  public.admin_item_detail(uuid), public.admin_set_item(uuid,text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
