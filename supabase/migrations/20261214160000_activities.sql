begin;

-- The composite key keeps goal ownership valid even if the referenced row changes.
alter table public.goals add constraint goals_id_user_id_key unique (id, user_id);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 120 and title ~ '[^[:space:]]'),
  type text not null check (type in ('task', 'habit', 'course', 'video')),
  notes text,
  start_date date not null,
  end_date date,
  scheduled_time time,
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  due_date date,
  repeat_mode text,
  weekdays smallint[],
  times_per_week smallint,
  url text,
  provider text,
  watched boolean not null default false,
  created_at timestamptz not null default now(),
  constraint activities_goal_owner_fk foreign key (goal_id, user_id)
    references public.goals (id, user_id) on delete set null (goal_id),
  constraint activities_date_order check (end_date is null or end_date >= start_date),
  constraint activities_http_url check (
    url is null or url ~* '^https?://[^[:space:]/?#]+([/?#][^[:space:]]*)?$'
  ),
  constraint activities_type_fields check (
    (type = 'task' or due_date is null)
    and (type = 'course' or provider is null)
    and (type in ('course', 'video') or url is null)
    and (type <> 'video' or url is not null)
    and (type = 'video' or not watched)
    and (
      (type <> 'habit' and repeat_mode is null and weekdays is null and times_per_week is null)
      or (
        type = 'habit' and repeat_mode is not null and (
          (repeat_mode = 'daily' and weekdays is null and times_per_week is null)
          or (repeat_mode = 'weekdays' and weekdays is not null
            and cardinality(weekdays) between 1 and 7
            and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
            and times_per_week is null)
          or (repeat_mode = 'weekly' and weekdays is null
            and times_per_week is not null and times_per_week > 0)
        )
      )
    )
  )
);

comment on column public.activities.weekdays is 'ISO weekdays, starting at 1 for Monday.';
comment on column public.activities.scheduled_time is 'Local wall-clock time in the user’s time zone.';
create index activities_owner_status_created_idx on public.activities (user_id, status, created_at desc);
create index activities_goal_idx on public.activities (goal_id, user_id) where goal_id is not null;

alter table public.activities enable row level security;

revoke all on public.activities from public, anon, authenticated;
grant select, delete on public.activities to authenticated;
grant insert (goal_id, title, type, notes, start_date, end_date, scheduled_time,
              due_date, repeat_mode, weekdays, times_per_week, url, provider, watched),
      update (goal_id, title, type, notes, start_date, end_date, scheduled_time, status,
              due_date, repeat_mode, weekdays, times_per_week, url, provider, watched)
  on public.activities to authenticated;

create policy "Owners manage their activities"
  on public.activities for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
