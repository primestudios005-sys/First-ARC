begin;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000071'),
  ('00000000-0000-4000-8000-000000000072');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000071', true);

insert into public.email_reminder_preferences (user_id, time_zone) values (auth.uid(), 'UTC');
insert into public.account_settings (user_id, display_name, time_zone) values (auth.uid(), 'First owner', 'Africa/Lagos');
insert into public.goals (title) values ('Private goal');
insert into public.activities (title, type, start_date, due_date) values ('Private task', 'task', '2027-01-04', '2027-01-04');
insert into public.weekly_reviews (user_id, week_start, went_well) values (auth.uid(), '2027-01-04', 'Private review');
select public.set_activity_check_in(id, '2027-01-04', 'partly_done', 'Private note')
from public.activities where title = 'Private task';

do $$
declare
  payload jsonb := public.export_first_arc_data();
begin
  if (select time_zone from public.email_reminder_preferences) is distinct from 'Africa/Lagos' then
    raise exception 'Existing reminder did not follow the profile time zone';
  end if;
  update public.email_reminder_preferences set time_zone = 'UTC' where user_id = auth.uid();
  if (select time_zone from public.email_reminder_preferences) is distinct from 'Africa/Lagos' then
    raise exception 'Reminder overrode a fixed account zone';
  end if;
  if payload#>>'{settings,display_name}' is distinct from 'First owner'
    or payload#>>'{goals,0,title}' is distinct from 'Private goal'
    or payload#>>'{check_ins,0,note}' is distinct from 'Private note'
    or payload#>>'{weekly_reviews,0,went_well}' is distinct from 'Private review' then
    raise exception 'Export omitted owned data';
  end if;
  begin
    update public.account_settings set time_zone = 'Unknown/Zone' where user_id = auth.uid();
    raise exception 'Invalid time zone accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.delete_first_arc_account(auth.uid(), 'delete');
    raise exception 'Unconfirmed deletion succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000072', true);
insert into public.account_settings (user_id, display_name) values (auth.uid(), 'Second owner');
do $$
declare
  payload jsonb := public.export_first_arc_data();
begin
  if (select count(*) from public.account_settings) <> 1
    or payload#>>'{settings,display_name}' is distinct from 'Second owner'
    or payload->'goals' <> '[]'::jsonb or payload->'check_ins' <> '[]'::jsonb
    or payload->'weekly_reviews' <> '[]'::jsonb then
    raise exception 'Another owner’s data is readable';
  end if;
  begin
    perform public.delete_first_arc_account('00000000-0000-4000-8000-000000000071', 'DELETE');
    raise exception 'Cross-account deletion succeeded';
  exception when insufficient_privilege then null;
  end;
  if has_function_privilege('anon', 'public.delete_first_arc_account(uuid,text)', 'execute')
    or has_function_privilege('anon', 'public.export_first_arc_data()', 'execute') then
    raise exception 'Anonymous account operations are allowed';
  end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000071', true);
do $$
begin
  if not public.delete_first_arc_account(auth.uid(), 'DELETE') then raise exception 'Owner could not delete account'; end if;
end $$;

reset role;
do $$
begin
  if exists (select 1 from auth.users where id = '00000000-0000-4000-8000-000000000071')
    or exists (select 1 from public.account_settings where display_name = 'First owner')
    or exists (select 1 from public.weekly_reviews where went_well = 'Private review')
    or exists (select 1 from public.goals where title = 'Private goal')
    or exists (select activity_id from public.check_ins where note = 'Private note')
    or exists (select 1 from public.email_reminder_preferences where user_id = '00000000-0000-4000-8000-000000000071')
    or not exists (select 1 from public.account_settings where display_name = 'Second owner') then
    raise exception 'Deletion did not cascade correctly';
  end if;
end $$;
rollback;
