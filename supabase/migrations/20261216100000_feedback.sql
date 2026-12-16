begin;

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('broken', 'confusing', 'idea', 'other')),
  message text not null check (char_length(message) between 1 and 2000 and message ~ '[^[:space:]]'),
  page text not null check (page in ('/settings', '/help', '/feedback')),
  app_version text not null check (app_version ~ '^[a-zA-Z0-9._-]{1,128}$'),
  contact_permission boolean not null,
  created_at timestamptz not null default now()
);
create index on public.feedback (user_id, created_at desc);
create index on public.feedback (created_at);

create table public.feedback_rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sent_at timestamptz[] not null
);

alter table public.feedback enable row level security;
alter table public.feedback_rate_limits enable row level security;
revoke all on public.feedback, public.feedback_rate_limits from public, anon, authenticated;
grant select on public.feedback to authenticated;
create policy "Owners can read their feedback" on public.feedback
  for select to authenticated using (user_id = (select auth.uid()));

create function public.send_first_arc_feedback(
  p_category text, p_message text, p_page text, p_app_version text, p_contact_permission boolean
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  submitted_at timestamptz := statement_timestamp();
begin
  if owner_id is null then
    raise exception 'Sign in to send feedback' using errcode = '42501';
  end if;

  if p_message is null or char_length(p_message) > 2000 or p_message !~ '[^[:space:]]'
    or p_category is null or p_category not in ('broken', 'confusing', 'idea', 'other')
    or p_page is null or p_page not in ('/settings', '/help', '/feedback')
    or p_app_version is null or p_app_version !~ '^[a-zA-Z0-9._-]{1,128}$'
    or p_contact_permission is null then
    raise exception 'Invalid feedback' using errcode = '22023';
  end if;

  -- The unique owner row makes concurrent requests share the same rolling limit.
  insert into public.feedback_rate_limits as limits (user_id, sent_at)
  values (owner_id, array[submitted_at])
  on conflict (user_id) do update
    set sent_at = array_append(
      array(select t from unnest(limits.sent_at) as previous(t) where t > submitted_at - interval '1 hour'),
      submitted_at
    )
    where (select count(*) from unnest(limits.sent_at) as previous(t)
      where t > submitted_at - interval '1 hour') < 5;
  if not found then return 'rate_limited'; end if;

  insert into public.feedback (user_id, category, message, page, app_version, contact_permission, created_at)
  values (owner_id, p_category, regexp_replace(p_message, '^[[:space:]]+|[[:space:]]+$', '', 'g'),
    p_page, p_app_version, p_contact_permission, submitted_at);
  return 'sent';
end;
$$;

revoke all on function public.send_first_arc_feedback(text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.send_first_arc_feedback(text, text, text, text, boolean) to authenticated;

create or replace function public.export_first_arc_data()
returns jsonb language sql stable set search_path = '' as $$
  with owner as (select auth.uid() as id)
  select jsonb_build_object(
    'version', 3,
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
    'feedback', coalesce((select jsonb_agg(f order by f.created_at) from public.feedback f where f.user_id = owner.id), '[]'::jsonb),
    'email_reminder_preferences', (select to_jsonb(p) from public.email_reminder_preferences p where p.user_id = owner.id)
  ) || public.export_first_arc_partner_data()
  from owner where owner.id is not null;
$$;

create function public.purge_expired_first_arc_feedback()
returns bigint language sql set search_path = '' as $$
  with expired as (
    delete from public.feedback where created_at < now() - interval '12 months'
    returning 1
  )
  select count(*) from expired;
$$;

revoke all on function public.purge_expired_first_arc_feedback() from public, anon, authenticated;

-- Supabase Cron must be enabled. Scheduling and the schema changes commit together.
select cron.schedule(
  'first-arc-feedback-retention',
  '0 3 * * *',
  $job$select public.purge_expired_first_arc_feedback();$job$
);

commit;
