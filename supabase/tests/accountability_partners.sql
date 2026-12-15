-- Disposable database only. The fixtures and account deletion roll back.
begin;

create function pg_temp.member(n integer) returns uuid language sql immutable
as $$ select ('c0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.sign_in(n integer) returns text language sql
as $$ select set_config('request.jwt.claim.sub', pg_temp.member(n)::text, true) $$;

insert into auth.users (id, email)
select pg_temp.member(n), 'partner-test-' || n || '@example.invalid' from generate_series(1, 10) n;
insert into public.account_settings (user_id, display_name, time_zone) values
  (pg_temp.member(1), 'Avery', 'Pacific/Kiritimati'),
  (pg_temp.member(2), '', 'Etc/GMT+12');
insert into public.goals (user_id, title) values (pg_temp.member(1), 'Private goal');
insert into public.activities (id, user_id, title, type, start_date, due_date, notes)
select pg_temp.member(100 + n), pg_temp.member(1), 'Private activity ' || n, 'task', today, today, 'Private notes'
from generate_series(1, 4) n cross join (select (now() at time zone 'Pacific/Kiritimati')::date today) t;
insert into public.check_ins (activity_id, user_id, local_date, status, note)
select pg_temp.member(101 + n), pg_temp.member(1), (now() at time zone 'Pacific/Kiritimati')::date,
  status, 'Private check-in note'
from unnest(array['done', 'partly_done', 'skipped']) with ordinality as outcomes(status, ordinal)
cross join lateral (select (ordinal - 1)::integer n) x;
-- Sunday from the previous local week must never inflate this week's total.
insert into public.activities (id, user_id, title, type, start_date)
values (pg_temp.member(105), pg_temp.member(1), 'Unscheduled task', 'task',
  date_trunc('week', now() at time zone 'Pacific/Kiritimati')::date - 1);
insert into public.check_ins (activity_id, user_id, local_date, status)
values (pg_temp.member(105), pg_temp.member(1),
  date_trunc('week', now() at time zone 'Pacific/Kiritimati')::date - 1, 'done');
insert into public.weekly_reviews (user_id, week_start, went_well)
values (pg_temp.member(1), date_trunc('week', now() at time zone 'Pacific/Kiritimati')::date, 'Private review');
insert into public.partner_invites (code, owner_id, expires_at)
values ('AAAAAAAA', pg_temp.member(8), now() - interval '1 second');
insert into public.partner_invites (code, owner_id) values
  ('CCCCCCCC', pg_temp.member(1)), ('DDDDDDDD', pg_temp.member(3)), ('EEEEEEEE', pg_temp.member(4)),
  ('FFFFFFFF', pg_temp.member(5)), ('GGGGGGGG', pg_temp.member(6)), ('HHHHHHHH', pg_temp.member(7));

set local role authenticated;
select pg_temp.sign_in(1);
select public.cancel_partner_invite();
select public.create_partner_invite();
do $$
declare invite jsonb := public.get_first_arc_partners()->'invite';
begin
  assert invite->>'code' ~ '^[ACDEFGHJKMNPQRTUVWXY3479]{8}$', 'Invite format';
  assert (invite->>'expires_at')::timestamptz = now() + interval '168 hours', 'Invite expiration';
  perform public.create_partner_invite();
  assert public.get_first_arc_partners()->'invite' = invite, 'One open invite';
  assert public.accept_partner_invite(invite->>'code') = 'self', 'Self connection';
  perform set_config('test.partner_code', invite->>'code', true);
end;
$$;

select pg_temp.sign_in(2);
do $$
declare link_id uuid;
  progress jsonb;
begin
  assert public.accept_partner_invite('AAAAAAAA') = 'invalid', 'Expired code';
  assert public.accept_partner_invite('CCCCCCCC') = 'invalid', 'Cancelled code';
  assert public.accept_partner_invite('WRONG') = 'invalid', 'Mistyped code';
  assert public.accept_partner_invite(current_setting('test.partner_code')) = 'connected', 'Valid code';
  assert public.accept_partner_invite(current_setting('test.partner_code')) = 'invalid', 'Used code';
  link_id := (public.get_first_arc_partners() #>> '{partners,0,id}')::uuid;
  perform set_config('test.link_id', link_id::text, true);
  progress := public.get_partner_progress(link_id);
  assert progress = jsonb_build_object('display_name', 'Avery', 'current_streak', 1,
    'done', 1, 'partly_done', 1, 'skipped', 1, 'not_checked_in', 1,
    'last_check_in', (now() at time zone 'Pacific/Kiritimati')::date), 'Exact safe fields and owner local day';
  assert (now() at time zone 'Pacific/Kiritimati')::date <> (now() at time zone 'Etc/GMT+12')::date,
    'Fixture zones are on different days';
  assert not exists (select 1 from public.goals where user_id = pg_temp.member(1)), 'Goals private';
  assert not exists (select 1 from public.activities where user_id = pg_temp.member(1)), 'Activities private';
  assert not exists (select note from public.check_ins where user_id = pg_temp.member(1)), 'Check-in notes private';
  assert not exists (select 1 from public.weekly_reviews where user_id = pg_temp.member(1)), 'Reviews private';
  assert not exists (select 1 from public.account_settings where user_id = pg_temp.member(1)), 'Settings private';
  assert not has_table_privilege('public.partner_invites', 'select'), 'Invite storage private';
  assert not has_table_privilege('public.partner_connections', 'select'), 'Link storage private';
  assert not has_table_privilege('public.partner_cheers', 'select'), 'Cheer storage private';
  assert not has_table_privilege('public.partner_invite_attempts', 'select'), 'Attempt storage private';
  begin
    perform public.send_partner_cheer(link_id, 'Free text');
    raise exception 'Free text was accepted';
  exception when check_violation then null;
  end;
  assert public.send_partner_cheer(link_id, 'Keep going!') = 'sent', 'First cheer';
  assert public.send_partner_cheer(link_id, 'Proud of you!') = 'sent', 'Second cheer';
  assert public.send_partner_cheer(link_id, 'Great streak!') = 'sent', 'Third cheer';
  assert public.send_partner_cheer(link_id, 'Nice work this week!') = 'limited', 'Cheer limit';
  assert public.list_received_partner_cheers() = '[]', 'Sender does not receive own cheers';
end;
$$;

select pg_temp.sign_in(1);
select public.create_partner_invite();
select set_config('test.second_code', public.get_first_arc_partners() #>> '{invite,code}', true);
do $$
declare link_id uuid := current_setting('test.link_id')::uuid;
  exported jsonb := public.export_first_arc_data();
begin
  assert public.get_partner_progress(link_id)->>'display_name' = 'Partner', 'Mutual connection and fallback name';
  assert public.list_received_partner_cheers() #>> '{0,preset}' = 'Great streak!', 'Newest first';
  assert jsonb_array_length(exported->'partner_connections') = 1, 'Connection included in export';
  assert jsonb_array_length(exported->'partner_cheers') = 3, 'Cheers included in export';
  assert exported #>> '{partner_cheers,0,direction}' = 'received', 'Received direction';
  assert not ((exported #> '{partner_connections,0}') ?| array['first_id', 'second_id']), 'Export hides partner account IDs';
  assert public.accept_partner_invite('DDDDDDDD') = 'connected';
  assert public.accept_partner_invite('EEEEEEEE') = 'connected';
  assert public.accept_partner_invite('FFFFFFFF') = 'connected';
  assert public.accept_partner_invite('GGGGGGGG') = 'connected';
  assert public.accept_partner_invite('HHHHHHHH') = 'capacity', 'Joining account at capacity';
end;
$$;

select pg_temp.sign_in(7);
do $$
declare link_id uuid := current_setting('test.link_id')::uuid;
begin
  assert public.get_partner_progress(link_id) is null, 'Stranger cannot see progress';
  assert public.get_first_arc_partners()->'partners' = '[]'::jsonb, 'Stranger partner list';
  assert public.get_first_arc_partners() #>> '{invite,code}' = 'HHHHHHHH', 'Only their own invite';
  assert public.list_received_partner_cheers() = '[]', 'Stranger cannot read cheers';
  assert public.export_first_arc_partner_data() = '{"partner_connections":[],"partner_cheers":[]}'::jsonb;
  assert public.send_partner_cheer(link_id, 'Keep going!') = 'unavailable', 'Stranger cannot send';
  perform public.remove_partner(link_id);
  assert public.accept_partner_invite(current_setting('test.second_code')) = 'capacity', 'Inviter at capacity';
  for attempt in 1..5 loop
    assert public.accept_partner_invite('WRONG') = 'invalid', 'Failed attempt recorded';
  end loop;
  assert public.accept_partner_invite('WRONG') = 'limited', 'Sixth attempt is blocked';
end;
$$;
reset role;
update public.partner_invite_attempts set started_at = now() - interval '2 hours' where user_id = pg_temp.member(7);
set local role authenticated;
select pg_temp.sign_in(7);
do $$ begin assert public.accept_partner_invite('WRONG') = 'invalid', 'Attempt window resets'; end; $$;

select pg_temp.sign_in(2);
do $$
declare link_id uuid := current_setting('test.link_id')::uuid;
begin
  assert public.get_partner_progress(link_id) is not null, 'Stranger could not remove link';
  assert public.export_first_arc_data() #>> '{partner_cheers,0,direction}' = 'sent', 'Sent direction';
  assert public.accept_partner_invite(current_setting('test.second_code')) = 'duplicate', 'Duplicate connection';
  perform public.remove_partner(link_id);
  assert public.get_partner_progress(link_id) is null, 'Remover loses access';
end;
$$;

select pg_temp.sign_in(1);
do $$
declare old_link uuid := current_setting('test.link_id')::uuid;
begin
  assert public.get_partner_progress(old_link) is null, 'Other person loses access';
  assert public.list_received_partner_cheers() = '[]', 'Removed partner cheers hidden';
  assert public.send_partner_cheer(old_link, 'Keep going!') = 'unavailable';
  assert public.export_first_arc_data() #>> '{partner_cheers,0,preset}' = 'Great streak!', 'Own export retains history';
end;
$$;

select pg_temp.sign_in(2);
do $$
declare new_link uuid;
begin
  assert public.accept_partner_invite(current_setting('test.second_code')) = 'connected', 'Reconnect with consent';
  select (item->>'id')::uuid into new_link
  from jsonb_array_elements(public.get_first_arc_partners()->'partners') as item;
  assert public.send_partner_cheer(new_link, 'Keep going!') = 'limited', 'Reconnect cannot bypass cheer limit';
end;
$$;

select pg_temp.sign_in(1);
select public.create_partner_invite();
do $$ begin
  assert public.delete_first_arc_account(pg_temp.member(1), 'DELETE');
end; $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.partner_invites where owner_id = pg_temp.member(1)), 'Invites cascade';
  assert not exists (select 1 from public.partner_invite_attempts where user_id = pg_temp.member(1)), 'Attempts cascade';
  assert not exists (select 1 from public.partner_connections where pg_temp.member(1) in (first_id, second_id)), 'Connections cascade';
  assert not exists (select 1 from public.partner_cheers), 'Cheers cascade even from the other sender';
  assert not has_function_privilege('anon', 'public.get_first_arc_partners()', 'execute'), 'No anonymous dashboard';
  assert not has_function_privilege('anon', 'public.get_partner_progress(uuid)', 'execute'), 'No anonymous progress';
  assert not has_function_privilege('anon', 'public.list_received_partner_cheers()', 'execute'), 'No anonymous cheers';
end; $$;

rollback;
