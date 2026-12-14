begin;

alter table public.activities add constraint activities_id_user_id_key unique (id, user_id);

create table public.check_ins (
  activity_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  status text not null check (status in ('done', 'partly_done', 'skipped')),
  note text check (char_length(note) <= 2000),
  learned text check (char_length(learned) <= 2000),
  completed_task boolean not null default false,
  watched_video boolean not null default false,
  primary key (activity_id, local_date),
  constraint check_ins_activity_owner_fk foreign key (activity_id, user_id)
    references public.activities (id, user_id) on delete cascade
);

create index check_ins_owner_date_idx on public.check_ins (user_id, local_date);

alter table public.check_ins enable row level security;
revoke all on public.check_ins from public, anon, authenticated;
grant select (user_id, activity_id, local_date, status, note, learned)
  on public.check_ins to authenticated;

create policy "Owners read check-ins for their own activities"
  on public.check_ins for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.activities
      where activities.id = check_ins.activity_id and activities.user_id = check_ins.user_id
    )
  );

-- Serialize edits to an activity so the check-in and its side effects change together.
create function public.set_activity_check_in(
  p_activity_id uuid,
  p_local_date date,
  p_status text,
  p_note text default null,
  p_learned text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  activity public.activities%rowtype;
  previous public.check_ins%rowtype;
  completes_task boolean := false;
  watches_video boolean := false;
begin
  if owner_id is null then
    raise exception 'Sign in to change a check-in' using errcode = '42501';
  end if;
  if p_local_date is null or not isfinite(p_local_date)
    or (p_status is not null and p_status not in ('done', 'partly_done', 'skipped')) then
    raise exception 'Invalid check-in date or status' using errcode = '22023';
  end if;

  select * into activity from public.activities
    where id = p_activity_id and user_id = owner_id for update;
  if not found then
    raise exception 'Activity unavailable' using errcode = '42501';
  end if;

  select * into previous from public.check_ins
    where activity_id = p_activity_id and local_date = p_local_date and user_id = owner_id;

  if previous.status = 'done' and p_status is distinct from 'done' then
    -- Reverse only state this check-in changed. Preserve a later check-in's changes.
    if previous.completed_task and activity.type = 'task' and activity.status = 'completed'
      and not exists (
        select 1 from public.check_ins where activity_id = p_activity_id
          and local_date > p_local_date and completed_task
      ) then
      update public.activities set status = 'active' where id = p_activity_id and user_id = owner_id;
    end if;
    if previous.watched_video and activity.type = 'video' and activity.watched
      and not exists (
        select 1 from public.check_ins where activity_id = p_activity_id
          and local_date > p_local_date and watched_video
      ) then
      update public.activities set watched = false where id = p_activity_id and user_id = owner_id;
    end if;
  end if;

  if p_status is null then
    delete from public.check_ins
      where activity_id = p_activity_id and local_date = p_local_date and user_id = owner_id;
    return;
  end if;

  if p_status = 'done' then
    if previous.status = 'done' then
      completes_task := previous.completed_task;
      watches_video := previous.watched_video;
    elsif activity.type = 'task' and activity.status = 'active' then
      update public.activities set status = 'completed' where id = p_activity_id and user_id = owner_id;
      completes_task := true;
    elsif activity.type = 'video' and not activity.watched then
      update public.activities set watched = true where id = p_activity_id and user_id = owner_id;
      watches_video := true;
    end if;
  end if;

  insert into public.check_ins (activity_id, user_id, local_date, status, note, learned, completed_task, watched_video)
  values (
    p_activity_id, owner_id, p_local_date, p_status, nullif(btrim(p_note), ''),
    case when activity.type in ('course', 'video') and p_status in ('done', 'partly_done')
      then nullif(btrim(p_learned), '') end,
    completes_task, watches_video
  )
  on conflict (activity_id, local_date) do update set
    status = excluded.status, note = excluded.note, learned = excluded.learned,
    completed_task = excluded.completed_task, watched_video = excluded.watched_video;
end;
$$;

revoke all on function public.set_activity_check_in(uuid, date, text, text, text)
  from public, anon, authenticated;
grant execute on function public.set_activity_check_in(uuid, date, text, text, text)
  to authenticated;

commit;
