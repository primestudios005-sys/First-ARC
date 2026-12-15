begin;

create table public.first_arc_onboarding (
  user_id uuid primary key references auth.users(id) on delete cascade,
  welcome_status text not null default 'pending' check (welcome_status in ('pending', 'finished', 'skipped')),
  tour_status text not null default 'pending' check (tour_status in ('pending', 'finished', 'skipped'))
);

alter table public.first_arc_onboarding enable row level security;
revoke all on public.first_arc_onboarding from public, anon, authenticated;
grant select on public.first_arc_onboarding to authenticated;
grant update (welcome_status, tour_status) on public.first_arc_onboarding to authenticated;

create policy "Owners read their welcome status" on public.first_arc_onboarding
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners update their welcome status" on public.first_arc_onboarding
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.enrol_first_arc_onboarding()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.first_arc_onboarding (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.enrol_first_arc_onboarding() from public, anon, authenticated;
create trigger enrol_first_arc_onboarding after insert on auth.users
  for each row execute function public.enrol_first_arc_onboarding();

create function public.first_arc_onboarding_status()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'welcome', s.welcome_status,
    'tour', s.tour_status,
    'empty', not exists (select 1 from public.goals where user_id = s.user_id)
      and not exists (select 1 from public.activities where user_id = s.user_id)
  )
  from public.first_arc_onboarding s where s.user_id = (select auth.uid());
$$;
revoke all on function public.first_arc_onboarding_status() from public, anon, authenticated;
grant execute on function public.first_arc_onboarding_status() to authenticated;

commit;
