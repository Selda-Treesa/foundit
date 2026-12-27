-- FoundIt: listing removal and rate limiting. Run after 003_day2.sql. Safe to re-run.
begin;

alter table public.items drop constraint if exists items_status_valid;
alter table public.items add constraint items_status_valid
  check (status in ('open','claimed','returned','withdrawn'));

-- Rate limiting. Private: only the security definer functions below touch it.
create table if not exists public.rate_events (
  bucket text not null,
  client text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_lookup_idx on public.rate_events (bucket, client, created_at);
alter table public.rate_events enable row level security;
revoke all on table public.rate_events from anon, authenticated;

-- A hash of the caller's IP address as reported by the API gateway.
create or replace function public.request_client()
returns text language sql stable set search_path = public, pg_temp as $$
  with h as (select nullif(current_setting('request.headers', true), '')::json as j)
  select md5(coalesce(j->>'cf-connecting-ip', j->>'x-real-ip',
                      trim(split_part(j->>'x-forwarded-for', ',', 1)), 'unknown'))
  from h;
$$;

-- True while the caller is under the limit. The lock stops parallel requests slipping past.
create or replace function public.under_limit(p_bucket text, p_max int, p_window interval)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_client text := public.request_client();
begin
  perform pg_advisory_xact_lock(hashtext(p_bucket || v_client));
  delete from public.rate_events where created_at < now() - interval '1 day';
  return (select count(*) from public.rate_events
          where bucket = p_bucket and client = v_client and created_at > now() - p_window) < p_max;
end;
$$;

create or replace function public.record_event(p_bucket text)
returns void language sql security definer set search_path = public, pg_temp as $$
  insert into public.rate_events (bucket, client) values (p_bucket, public.request_client());
$$;

-- Counts successful actions and refuses once over the limit (HTTP 429).
create or replace function public.enforce_limit(p_bucket text, p_max int, p_window interval)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.under_limit(p_bucket, p_max, p_window) then
    raise exception 'Too many requests. Please try again later.' using errcode = 'PT429';
  end if;
  perform public.record_event(p_bucket);
end;
$$;

-- Limit new listings and claims, however they are inserted.
create or replace function public.limit_inserts()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Rows added from the SQL editor or dashboard carry no request headers.
  if nullif(current_setting('request.headers', true), '') is not null then
    perform public.enforce_limit(tg_table_name, 10, interval '1 hour');
  end if;
  return new;
end;
$$;
drop trigger if exists items_rate_limit on public.items;
create trigger items_rate_limit before insert on public.items
  for each row execute function public.limit_inserts();
drop trigger if exists claims_rate_limit on public.claims;
create trigger claims_rate_limit before insert on public.claims
  for each row execute function public.limit_inserts();

-- Contact lookups are limited so numbers cannot be collected in bulk.
create or replace function public.get_listing_contact(p_item_id uuid, p_channel text)
returns text language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  perform public.enforce_limit('contact', 30, interval '1 hour');
  return (
    select case
      when p_channel = 'whatsapp' and c.whatsapp_consent then c.whatsapp_number
      when p_channel = 'email' and c.email_consent then c.contact_email
    end
    from public.item_contacts c
    join public.items i on i.id = c.item_id
    where i.id = p_item_id and i.status = 'open'
  );
end;
$$;

-- One function for both management actions. It returns a result instead of raising,
-- because an error would roll back the record of the failed attempt.
drop function if exists public.mark_item_returned(uuid, text);
create or replace function public.manage_listing(p_item_id uuid, p_code text, p_action text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_status text := case p_action when 'return' then 'returned' when 'withdraw' then 'withdrawn' end;
begin
  if v_status is null then
    raise exception 'Unknown action.' using errcode = '22023';
  end if;
  if not public.under_limit('bad_code', 5, interval '15 minutes') then
    return 'rate_limited';
  end if;
  update public.items i set status = v_status
  from public.item_contacts c
  where i.id = p_item_id and c.item_id = i.id and i.status = 'open'
    and c.manage_hash = sha256(convert_to(regexp_replace(lower(coalesce(p_code, '')), '[^0-9a-f]', '', 'g'), 'UTF8'));
  if found then
    return 'ok';
  end if;
  perform public.record_event('bad_code');
  return 'invalid';
end;
$$;

-- Internal helpers are not callable through the API.
revoke all on function public.request_client() from public, anon, authenticated;
revoke all on function public.under_limit(text,int,interval) from public, anon, authenticated;
revoke all on function public.record_event(text) from public, anon, authenticated;
revoke all on function public.enforce_limit(text,int,interval) from public, anon, authenticated;
revoke all on function public.limit_inserts() from public, anon, authenticated;
revoke all on function public.manage_listing(uuid,text,text) from public;
grant execute on function public.manage_listing(uuid,text,text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
