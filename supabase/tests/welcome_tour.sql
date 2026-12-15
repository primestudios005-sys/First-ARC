begin;
insert into auth.users (id) values ('00000000-0000-4000-8000-000000000051'), ('00000000-0000-4000-8000-000000000052'), ('00000000-0000-4000-8000-000000000053');
-- A pre-migration account has no enrollment row.
delete from public.first_arc_onboarding where user_id = '00000000-0000-4000-8000-000000000053';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000051',true);
do $$
begin
  if public.first_arc_onboarding_status() is distinct from '{"welcome":"pending","tour":"pending","empty":true}'::jsonb
    or (select count(*) from public.first_arc_onboarding) <> 1 then
    raise exception 'New account eligibility or ownership is incorrect';
  end if;
  update public.first_arc_onboarding set welcome_status='skipped',tour_status='skipped'
    where user_id='00000000-0000-4000-8000-000000000052';
  if found then raise exception 'A second user could change onboarding'; end if;
  update public.first_arc_onboarding set welcome_status='skipped',tour_status='skipped';
  if public.first_arc_onboarding_status()->>'welcome' is distinct from 'skipped'
    or public.first_arc_onboarding_status()->>'tour' is distinct from 'skipped' then
    raise exception 'Skip did not persist';
  end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000052',true);
insert into public.activities (title,type,start_date) values ('Existing activity','task','2027-01-04');
do $$
begin
  if public.first_arc_onboarding_status()->>'empty' is distinct from 'false' then
    raise exception 'An account with an activity could start welcome';
  end if;
  update public.first_arc_onboarding set welcome_status='finished';
  update public.first_arc_onboarding set tour_status='finished';
  if public.first_arc_onboarding_status()->>'welcome' is distinct from 'finished'
    or public.first_arc_onboarding_status()->>'tour' is distinct from 'finished' then
    raise exception 'Finish did not persist';
  end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000053',true);
do $$
begin
  if public.first_arc_onboarding_status() is not null then
    raise exception 'An older account was enrolled';
  end if;
  if has_function_privilege('anon', 'public.first_arc_onboarding_status()', 'execute')
    or has_table_privilege('authenticated', 'public.first_arc_onboarding', 'insert') then
    raise exception 'Unexpected onboarding privileges';
  end if;
end $$;
rollback;
