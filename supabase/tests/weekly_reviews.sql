-- Run after applying the Weekly Review migration to a disposable database.
begin;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000081'),
  ('00000000-0000-4000-8000-000000000082');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000081', true);

insert into public.weekly_reviews (user_id, week_start, went_well)
values (auth.uid(), '2027-01-04', 'Finished a draft');

-- Match the PostgREST upsert against the owner and week key.
insert into public.weekly_reviews (user_id, week_start, went_well, got_in_the_way, change_next_week)
values (auth.uid(), '2027-01-04', 'Finished two drafts', 'Interrupted mornings', 'Block focus time')
on conflict (user_id, week_start) do update set
  user_id = excluded.user_id, week_start = excluded.week_start,
  went_well = excluded.went_well, got_in_the_way = excluded.got_in_the_way, change_next_week = excluded.change_next_week;

insert into public.weekly_reviews (user_id, week_start, change_next_week)
values (auth.uid(), '2026-12-28', 'Keep one priority');

do $$
begin
  if (select count(*) from public.weekly_reviews) <> 2 or not exists (
    select 1 from public.weekly_reviews where week_start = '2027-01-04'
      and went_well = 'Finished two drafts' and got_in_the_way = 'Interrupted mornings'
      and change_next_week = 'Block focus time'
  ) or not exists (
    select 1 from public.weekly_reviews where week_start = '2026-12-28'
      and change_next_week = 'Keep one priority'
  ) then
    raise exception 'Saving twice duplicated a review or overwrote another week';
  end if;

  begin
    insert into public.weekly_reviews (user_id, week_start, went_well)
      values (auth.uid(), '2027-01-05', 'Not a Monday');
    raise exception 'A non-Monday date was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.weekly_reviews (user_id, week_start, went_well)
      values (auth.uid(), '2027-01-11', chr(9) || chr(10));
    raise exception 'A blank review was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.weekly_reviews (user_id, week_start, went_well)
      values (auth.uid(), '2027-01-11', repeat('x', 2001));
    raise exception 'An oversized answer was accepted';
  exception when check_violation then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000082', true);

do $$
begin
  if exists (select 1 from public.weekly_reviews) then
    raise exception 'Second user can read another user’s review';
  end if;
  update public.weekly_reviews set went_well = 'Changed' where week_start = '2027-01-04';
  if found then raise exception 'Second user can update another user’s review'; end if;

  begin
    insert into public.weekly_reviews (user_id, week_start, went_well)
      values ('00000000-0000-4000-8000-000000000081', '2027-01-04', 'Wrong owner');
    raise exception 'Second user can insert another user’s review';
  exception when insufficient_privilege then null;
  end;

  insert into public.weekly_reviews (user_id, week_start, went_well)
    values (auth.uid(), '2027-01-04', 'Second user’s review');
  if (select count(*) from public.weekly_reviews) <> 1 then
    raise exception 'Second user cannot save an independent review for the same week';
  end if;

  begin
    update public.weekly_reviews set user_id = '00000000-0000-4000-8000-000000000081'
      where week_start = '2027-01-04';
    raise exception 'Second user can transfer a review to another user';
  exception when insufficient_privilege then null;
  end;

  if has_table_privilege('anon', 'public.weekly_reviews', 'select')
    or has_table_privilege('authenticated', 'public.weekly_reviews', 'delete') then
    raise exception 'Unexpected review permissions';
  end if;
end $$;

rollback;
