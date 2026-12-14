begin;

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  reason text not null default '' check (char_length(reason) <= 1000),
  target_date date,
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at timestamptz not null default now()
);

create index goals_owner_created_idx on public.goals (user_id, created_at desc);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create index milestones_goal_created_idx on public.milestones (goal_id, created_at);

alter table public.goals enable row level security;
alter table public.milestones enable row level security;

revoke all on public.goals, public.milestones from public, anon, authenticated;
grant select, delete on public.goals, public.milestones to authenticated;
grant insert (title, reason, target_date), update (title, reason, target_date, status)
  on public.goals to authenticated;
grant insert (goal_id, title), update (title, completed)
  on public.milestones to authenticated;

create policy "Owners manage their goals"
  on public.goals for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Owners manage their goal milestones"
  on public.milestones for all to authenticated
  using (exists (
    select 1 from public.goals
    where goals.id = milestones.goal_id and goals.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.goals
    where goals.id = milestones.goal_id and goals.user_id = (select auth.uid())
  ));

commit;
