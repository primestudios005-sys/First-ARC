begin;

create table public.account_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  time_zone text
);

alter table public.account_settings enable row level security;
revoke all on public.account_settings from public, anon, authenticated;
grant select, insert, update on public.account_settings to authenticated;

create policy "Owners read their account settings" on public.account_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners create their account settings" on public.account_settings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners update their account settings" on public.account_settings
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create function public.sync_account_time_zone()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.time_zone is not null then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
      raise exception 'Unknown account time zone' using errcode = '22023';
    end if;
    update public.email_reminder_preferences
      set time_zone = new.time_zone
      where user_id = new.user_id and time_zone is distinct from new.time_zone;
  end if;
  return null;
end;
$$;

create trigger sync_account_time_zone
after insert or update of time_zone on public.account_settings
for each row execute function public.sync_account_time_zone();

create function public.apply_account_reminder_time_zone()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.time_zone := coalesce(
    (select s.time_zone from public.account_settings s where s.user_id = new.user_id),
    new.time_zone
  );
  return new;
end;
$$;

create trigger email_reminder_profile_time_zone
before insert or update on public.email_reminder_preferences
for each row execute function public.apply_account_reminder_time_zone();

revoke all on function public.sync_account_time_zone() from public, anon, authenticated;
revoke all on function public.apply_account_reminder_time_zone() from public, anon, authenticated;

create function public.export_first_arc_data()
returns jsonb language sql stable set search_path = '' as $$
  with owner as (select auth.uid() as id)
  select jsonb_build_object(
    'version', 1,
    'user_id', owner.id,
    'exported_at', now(),
    'settings', (select to_jsonb(s) from public.account_settings s where s.user_id = owner.id),
    'goals', coalesce((select jsonb_agg(g) from public.goals g where g.user_id = owner.id), '[]'::jsonb),
    'milestones', coalesce((select jsonb_agg(m) from public.milestones m
      join public.goals g on g.id = m.goal_id where g.user_id = owner.id), '[]'::jsonb),
    'activities', coalesce((select jsonb_agg(a) from public.activities a where a.user_id = owner.id), '[]'::jsonb),
    'check_ins', coalesce((select jsonb_agg(jsonb_build_object(
      'activity_id', c.activity_id, 'local_date', c.local_date, 'status', c.status, 'note', c.note, 'learned', c.learned
    )) from public.check_ins c where c.user_id = owner.id), '[]'::jsonb),
    'weekly_reviews', coalesce((select jsonb_agg(r) from public.weekly_reviews r where r.user_id = owner.id), '[]'::jsonb),
    'email_reminder_preferences', (select to_jsonb(p) from public.email_reminder_preferences p where p.user_id = owner.id)
  )
  from owner where owner.id is not null;
$$;

-- The caller cannot specify any account other than the current authenticated owner.
create function public.delete_first_arc_account(p_expected_user uuid, p_confirmation text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null or owner_id is distinct from p_expected_user
    or p_confirmation is distinct from 'DELETE' then
    raise exception 'Account deletion was not confirmed' using errcode = '42501';
  end if;
  delete from auth.users where id = owner_id;
  return found;
end;
$$;

revoke all on function public.export_first_arc_data() from public, anon, authenticated;
revoke all on function public.delete_first_arc_account(uuid, text) from public, anon, authenticated;
grant execute on function public.export_first_arc_data(), public.delete_first_arc_account(uuid, text) to authenticated;

commit;
