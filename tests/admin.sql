-- Run on a scratch database after all migrations. Rolls back.
\set ON_ERROR_STOP on
begin;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a');
insert into public.admin_users values ('00000000-0000-0000-0000-00000000000a');
select public.create_listing('found','Blue bottle','Other','A blue steel bottle','Library',current_date,null,'Asha','',false,'a@x.in',false)->>'id' as id \gset
select set_config('test.id', :'id', true);
do $$
declare v uuid := current_setting('test.id'); q text; d jsonb;
begin
  -- visitors and ordinary signed-in users are refused
  execute 'set local role anon';
  foreach q in array array['select * from public.item_contacts','select * from public.audit_log',
    'select public.admin_list_items()', format('select public.admin_item_detail(%L)', v)] loop
    begin execute q; raise exception 'LEAK: %', q; exception when insufficient_privilege then null; end;
  end loop;
  execute 'set local role authenticated';
  begin perform public.admin_item_detail(v); raise exception 'LEAK'; exception when insufficient_privilege then null; end;
  perform set_config('test.uid','00000000-0000-0000-0000-00000000000a',true);
  d := public.admin_item_detail(v);
  assert d->'contact'->>'contact_email' = 'a@x.in' and not (d->'contact' ? 'manage_hash');
  assert (public.admin_list_items('bottle')->>'total')::int = 1;
  assert public.admin_set_item(v,'removed','spam') and public.admin_set_item(v,'open');
  d := public.admin_item_detail(v);
  assert jsonb_array_length(d->'history') = 4, d->>'history';
end $$;
rollback;
\echo ADMIN CHECKS PASSED
