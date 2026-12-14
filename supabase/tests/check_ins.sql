begin;

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000091'),
  ('00000000-0000-4000-8000-000000000092');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);
insert into public.activities (title, type, start_date, due_date) values ('Check-in task', 'task', '2027-01-04', '2027-01-04');
insert into public.activities (title, type, start_date, repeat_mode) values ('Check-in habit', 'habit', '2027-01-04', 'daily');
insert into public.activities (title, type, start_date, url, watched) values
  ('Check-in video', 'video', '2027-01-04', 'https://example.com/video', false),
  ('Already watched', 'video', '2027-01-04', 'https://example.com/video', true);
insert into public.activities (title, type, start_date, end_date) values ('Check-in course', 'course', '2027-01-04', '2027-01-04');

do $$
declare
  task uuid := (select id from public.activities where title = 'Check-in task');
  habit uuid := (select id from public.activities where title = 'Check-in habit');
  video uuid := (select id from public.activities where title = 'Check-in video');
  watched_id uuid := (select id from public.activities where title = 'Already watched');
  course uuid := (select id from public.activities where title = 'Check-in course');
  day date := '2027-01-04';
begin
  perform public.set_activity_check_in(task, day, 'done', 'Finished');
  perform public.set_activity_check_in(task, day, 'done', 'Updated note');
  if (select count(activity_id) from public.check_ins where activity_id = task) <> 1
    or not exists (select activity_id from public.check_ins where activity_id = task and note = 'Updated note')
    or not exists (select 1 from public.activities where id = task and status = 'completed') then
    raise exception 'Check-in did not update the same record and complete the task';
  end if;
  perform public.set_activity_check_in(task, day, 'partly_done');
  if not exists (select 1 from public.activities where id = task and status = 'active') then
    raise exception 'Changing Done did not reopen the task';
  end if;
  perform public.set_activity_check_in(task, day, 'done');
  perform public.set_activity_check_in(task, day, null);
  if exists (select activity_id from public.check_ins where activity_id = task)
    or not exists (select 1 from public.activities where id = task and status = 'active') then
    raise exception 'Undo did not remove the check-in and reopen the task';
  end if;
  begin
    perform public.set_activity_check_in(task, day, 'done', repeat('x', 2001));
    raise exception 'An invalid note was accepted';
  exception when check_violation then null;
  end;
  if not exists (select 1 from public.activities where id = task and status = 'active') then
    raise exception 'Failed save still completed the task';
  end if;

  perform public.set_activity_check_in(video, day, 'partly_done', null, 'One idea');
  if not exists (select activity_id from public.check_ins where activity_id = video and learned = 'One idea')
    or exists (select 1 from public.activities where id = video and watched) then
    raise exception 'Partly done video did not store learning or changed watched';
  end if;
  perform public.set_activity_check_in(video, day, 'done');
  if not exists (select 1 from public.activities where id = video and watched) then
    raise exception 'Done did not mark video watched';
  end if;
  perform public.set_activity_check_in(video, day, null);
  if exists (select 1 from public.activities where id = video and watched) then
    raise exception 'Undo did not clear watched';
  end if;
  perform public.set_activity_check_in(watched_id, day, 'done');
  perform public.set_activity_check_in(watched_id, day, null);
  if not exists (select 1 from public.activities where id = watched_id and watched) then
    raise exception 'Undo cleared a pre-existing watched flag';
  end if;

  perform public.set_activity_check_in(course, day, 'done', null, 'A useful technique');
  perform public.set_activity_check_in(habit, day, 'done', null, 'Not a study activity');
  perform public.set_activity_check_in(habit, day + 1, 'skipped');
  if not exists (select activity_id from public.check_ins where activity_id = course and learned = 'A useful technique')
    or exists (select activity_id from public.check_ins where activity_id = habit and learned is not null)
    or (select count(activity_id) from public.check_ins where activity_id = habit) <> 2
    or (select count(*) from public.activities where id in (course, habit) and status = 'active') <> 2 then
    raise exception 'Course, habit, or local-date handling is incorrect';
  end if;

  perform set_config('first_arc.check_in_activity', habit::text, true);
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000092', true);
do $$
declare
  other_activity uuid := current_setting('first_arc.check_in_activity')::uuid;
begin
  if exists (select activity_id from public.check_ins) then
    raise exception 'Second user can read another owner’s check-ins';
  end if;
  begin
    perform public.set_activity_check_in(other_activity, '2027-01-04', 'done');
    raise exception 'Second user can write a check-in for another owner’s activity';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_activity_check_in(other_activity, '2027-01-04', null);
    raise exception 'Second user can undo another owner’s check-in';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
