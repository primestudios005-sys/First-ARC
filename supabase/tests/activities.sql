-- Run with psql against a disposable database after applying both migrations.
-- The transaction rolls all fixtures back.
begin;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000071'),
  ('00000000-0000-4000-8000-000000000072');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
insert into public.goals (title) values ('First user goal');
select set_config('first_arc.test_goal', id::text, true) from public.goals;
insert into public.activities (title, type, start_date, due_date, goal_id)
  select 'First user task', 'task', date '2027-01-04', date '2027-01-04', id from public.goals;
select set_config('first_arc.test_activity', id::text, true) from public.activities;

do $$
begin
  begin
    insert into public.activities (title, type, start_date) values (chr(9), 'task', '2027-01-04');
    raise exception 'Blank title was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.activities (title, type, start_date, url)
      values ('Bad video', 'video', '2027-01-04', 'javascript:alert(1)');
    raise exception 'Unsafe URL was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.activities (title, type, start_date, url)
      values ('Bad course', 'course', '2027-01-04', 'https://');
    raise exception 'Malformed URL was accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.activities (title, type, start_date)
      values ('Missing URL', 'video', '2027-01-04');
    raise exception 'A video without a URL was accepted';
  exception when check_violation then null;
  end;
  insert into public.activities (title, type, start_date, url, watched)
    values ('Valid video', 'video', '2027-01-04', 'https://example.com/video', true);
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000072', true);
do $$
declare
  other_activity uuid := current_setting('first_arc.test_activity')::uuid;
  other_goal uuid := current_setting('first_arc.test_goal')::uuid;
begin
  if exists (select 1 from public.activities) then
    raise exception 'Second user can read first user activities';
  end if;
  -- Match Today's active and start-date query against the first owner's ID.
  if exists (
    select 1 from public.activities
    where user_id = '00000000-0000-4000-8000-000000000071'
      and status = 'active' and start_date <= date '2027-01-04'
  ) then
    raise exception 'Today can read another user’s due activity';
  end if;
  update public.activities set title = 'Changed' where id = other_activity;
  if found then raise exception 'Second user can update first user activity'; end if;
  delete from public.activities where id = other_activity;
  if found then raise exception 'Second user can delete first user activity'; end if;
  begin
    insert into public.activities (title, type, start_date, goal_id)
      values ('Wrong owner', 'task', '2027-01-04', other_goal);
    raise exception 'Second user can insert a link to first user goal';
  exception when foreign_key_violation then null;
  end;
  insert into public.activities (title, type, start_date)
    values ('Second user task', 'task', '2027-01-04');
  begin
    update public.activities set goal_id = other_goal where title = 'Second user task';
    raise exception 'Second user can update a link to first user goal';
  exception when foreign_key_violation then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000071', true);
do $$
begin
  update public.activities set status = 'completed' where title = 'First user task';
  if not found then raise exception 'Owner cannot update own activity'; end if;
  delete from public.goals where title = 'First user goal';
  if not exists (select 1 from public.activities
    where title = 'First user task' and status = 'completed' and goal_id is null) then
    raise exception 'Deleting a goal did not preserve and unlink its activity';
  end if;
  delete from public.activities where title = 'First user task';
  if not found then raise exception 'Owner cannot delete own activity'; end if;
  if has_table_privilege('anon', 'public.activities', 'select') then
    raise exception 'Anonymous users have read grants';
  end if;
end $$;

rollback;
