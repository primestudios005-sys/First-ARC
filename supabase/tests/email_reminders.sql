-- Run after the Email reminders migration on a disposable database.
begin;

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-4000-8000-000000000061', 'la@example.test', now()),
  ('00000000-0000-4000-8000-000000000062', 'tokyo@example.test', now()),
  ('00000000-0000-4000-8000-000000000063', 'off@example.test', now()),
  ('00000000-0000-4000-8000-000000000064', 'unverified@example.test', null),
  ('00000000-0000-4000-8000-000000000065', 'ny@example.test', now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000061', true);
insert into public.email_reminder_preferences (user_id, enabled, remind_at, time_zone)
  values (auth.uid(), true, '16:00', 'America/Los_Angeles');

do $$
begin
  begin
    update public.email_reminder_preferences set time_zone = 'Invalid/Zone' where user_id = auth.uid();
    raise exception 'Invalid time zone was accepted';
  exception when invalid_parameter_value then null;
  end;
  if has_function_privilege('authenticated', 'public.claim_email_reminders(timestamptz)', 'execute')
    or has_function_privilege('anon', 'public.email_reminder_recipient(uuid,uuid,timestamptz)', 'execute')
    or has_function_privilege('authenticated', 'public.finish_email_reminder(uuid,uuid)', 'execute')
    or has_table_privilege('authenticated', 'public.email_reminder_deliveries', 'select') then
    raise exception 'Browser roles can access the delivery worker';
  end if;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000062', true);
do $$
begin
  if exists (select 1 from public.email_reminder_preferences) then
    raise exception 'A second user can read the first user’s preferences';
  end if;
  update public.email_reminder_preferences set enabled = false;
  if found then raise exception 'A second user can update the first user’s preferences'; end if;
  begin
    insert into public.email_reminder_preferences (user_id, time_zone)
      values ('00000000-0000-4000-8000-000000000061', 'UTC');
    raise exception 'A second user can insert preferences for the first user';
  exception when insufficient_privilege then null;
  end;
end $$;

insert into public.email_reminder_preferences (user_id, enabled, remind_at, time_zone)
  values (auth.uid(), true, '09:00', 'Asia/Tokyo')
  on conflict (user_id) do update set enabled = excluded.enabled, remind_at = excluded.remind_at,
    time_zone = excluded.time_zone, user_id = excluded.user_id;

reset role;
insert into public.email_reminder_preferences (user_id, remind_at, time_zone)
  values ('00000000-0000-4000-8000-000000000063', '00:00', 'UTC');
insert into public.email_reminder_preferences (user_id, enabled, remind_at, time_zone) values
  ('00000000-0000-4000-8000-000000000064', true, '00:00', 'UTC'),
  ('00000000-0000-4000-8000-000000000065', true, '02:30', 'America/New_York');

set local role service_role;
do $$
declare
  at_time timestamptz := '2027-01-05 00:05+00';
  claim record;
  retry record;
  address text;
  seen integer := 0;
  tokyo_id uuid;
  tokyo_token uuid;
begin
  for claim in select * from public.claim_email_reminders(at_time) loop
    seen := seen + 1;
    address := public.email_reminder_recipient(claim.delivery_id, claim.token, at_time);
    if address = 'la@example.test' then
      if not public.finish_email_reminder(claim.delivery_id, claim.token) then
        raise exception 'Could not finish a claimed delivery';
      end if;
    elsif address = 'tokyo@example.test' then
      tokyo_id := claim.delivery_id;
      tokyo_token := claim.token;
    else
      raise exception 'An opted-out or unverified user received a claim';
    end if;
  end loop;
  if seen <> 2 or tokyo_id is null then raise exception 'The two local reminder times were not recognized'; end if;
  if exists (select 1 from public.claim_email_reminders(at_time + interval '1 minute')) then
    raise exception 'An active lease or a finished delivery was claimed twice';
  end if;

  select * into strict retry from public.claim_email_reminders(at_time + interval '6 minutes');
  if retry.delivery_id <> tokyo_id or retry.token = tokyo_token then
    raise exception 'Retry did not preserve delivery identity and renew the token';
  end if;
  if public.finish_email_reminder(tokyo_id, tokyo_token) then raise exception 'A stale lease could finish the delivery'; end if;
  if not public.finish_email_reminder(retry.delivery_id, retry.token) then raise exception 'Retry could not finish'; end if;
  if exists (select 1 from public.claim_email_reminders(at_time + interval '7 minutes')) then
    raise exception 'A sent email was claimed again';
  end if;

  at_time := '2027-03-14 07:05+00';
  select * into strict claim from public.claim_email_reminders(at_time);
  if public.email_reminder_recipient(claim.delivery_id, claim.token, at_time) is distinct from 'ny@example.test' then
    raise exception 'Reminder was lost when local clocks skipped forward';
  end if;
  perform set_config('first_arc.ny_delivery', claim.delivery_id::text, true);
  perform set_config('first_arc.ny_token', claim.token::text, true);
end $$;

reset role;
do $$
begin
  if not exists (select 1 from public.email_reminder_deliveries
    where user_id = '00000000-0000-4000-8000-000000000061' and local_date = '2027-01-04')
    or not exists (select 1 from public.email_reminder_deliveries
    where user_id = '00000000-0000-4000-8000-000000000062' and local_date = '2027-01-05') then
    raise exception 'Delivery was keyed to UTC instead of the user’s local date';
  end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000065', true);
update public.email_reminder_preferences set enabled = false where user_id = auth.uid();
set local role service_role;
do $$
begin
  if public.email_reminder_recipient(
    current_setting('first_arc.ny_delivery')::uuid, current_setting('first_arc.ny_token')::uuid, '2027-03-14 07:06+00'
  ) is not null then
    raise exception 'A claimed reminder could send after opt-out';
  end if;
end $$;

reset role;
update public.email_reminder_preferences set enabled = true, remind_at = '01:30'
  where user_id = '00000000-0000-4000-8000-000000000065';
set local role service_role;
do $$
declare
  claim record;
begin
  select * into strict claim from public.claim_email_reminders('2027-11-07 05:35+00');
  if not public.finish_email_reminder(claim.delivery_id, claim.token) then raise exception 'First fall-back claim failed'; end if;
  if exists (select 1 from public.claim_email_reminders('2027-11-07 06:35+00')) then
    raise exception 'The repeated fall-back hour caused a duplicate';
  end if;
end $$;

reset role;
update public.email_reminder_preferences set enabled = false
  where user_id in ('00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000062','00000000-0000-4000-8000-000000000065');
update public.email_reminder_preferences set enabled = true, remind_at = '23:58'
  where user_id = '00000000-0000-4000-8000-000000000063';
set local role service_role;
do $$
declare
  claim record;
begin
  select * into strict claim from public.claim_email_reminders('2027-01-06 00:02+00');
  if public.email_reminder_recipient(claim.delivery_id, claim.token, '2027-01-06 00:02+00') is distinct from 'off@example.test' then
    raise exception 'A reminder due just before midnight was lost';
  end if;
end $$;
reset role;
do $$
begin
  if not exists (select 1 from public.email_reminder_deliveries
    where user_id = '00000000-0000-4000-8000-000000000063' and local_date = '2027-01-05') then
    raise exception 'A delayed reminder was keyed to the next local day';
  end if;
end $$;

rollback;
