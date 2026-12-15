begin;

create table public.partner_invites (
  code text primary key check (code ~ '^[ACDEFGHJKMNPQRTUVWXY3479]{8}$'),
  owner_id uuid not null references auth.users on delete cascade,
  expires_at timestamptz not null default (now() + interval '168 hours'),
  closed_at timestamptz
);
create index on public.partner_invites (owner_id) where closed_at is null;

create table public.partner_connections (
  id uuid primary key default gen_random_uuid(),
  first_id uuid not null references auth.users on delete cascade,
  second_id uuid not null references auth.users on delete cascade,
  connected_at timestamptz not null default now(),
  removed_at timestamptz,
  check (first_id < second_id)
);
create unique index on public.partner_connections (first_id, second_id) where removed_at is null;
create index on public.partner_connections (second_id);
create index on public.partner_connections (first_id);

create table public.partner_cheers (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.partner_connections on delete cascade,
  sender_id uuid not null references auth.users on delete cascade,
  preset text not null check (preset in ('Keep going!', 'Proud of you!', 'You''ve got this!', 'Great streak!', 'Nice work this week!')),
  sent_at timestamptz not null default clock_timestamp()
);
create index on public.partner_cheers (connection_id, sender_id, sent_at desc);

create table public.partner_invite_attempts (
  user_id uuid primary key references auth.users on delete cascade,
  started_at timestamptz not null default now(),
  failures integer not null default 0
);

alter table public.partner_invites enable row level security;
alter table public.partner_connections enable row level security;
alter table public.partner_cheers enable row level security;
alter table public.partner_invite_attempts enable row level security;
revoke all on public.partner_invites, public.partner_connections, public.partner_cheers,
  public.partner_invite_attempts from public, anon, authenticated;

create function public.create_partner_invite()
returns void language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  alphabet constant text := 'ACDEFGHJKMNPQRTUVWXY3479';
  random_bytes bytea;
  candidate text;
  i integer;
begin
  if member_id is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(member_id::text, 59327));
  if exists (select 1 from public.partner_invites where owner_id = member_id
    and closed_at is null and expires_at > now()) then return; end if;
  loop
    random_bytes := uuid_send(gen_random_uuid());
    candidate := '';
    foreach i in array array[0,1,2,3,4,5,7,9] loop
      candidate := candidate || substr(alphabet, 1 + get_byte(random_bytes, i) % length(alphabet), 1);
    end loop;
    insert into public.partner_invites (code, owner_id) values (candidate, member_id)
      on conflict do nothing;
    exit when found;
  end loop;
end;
$$;

create function public.cancel_partner_invite()
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 59327));
  update public.partner_invites set closed_at = now() where owner_id = auth.uid() and closed_at is null;
end;
$$;

create function public.accept_partner_invite(p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  candidate text := upper(btrim(p_code));
  inviter uuid;
  first_member uuid;
  second_member uuid;
  attempts integer;
begin
  if member_id is null then return 'invalid'; end if;
  insert into public.partner_invite_attempts (user_id) values (member_id) on conflict do nothing;
  update public.partner_invite_attempts set
    failures = case when started_at <= now() - interval '1 hour' then 0 else failures end,
    started_at = case when started_at <= now() - interval '1 hour' then now() else started_at end
    where user_id = member_id returning failures into attempts;
  if attempts >= 5 then return 'limited'; end if;

  select owner_id into inviter from public.partner_invites
    where code = candidate and closed_at is null and expires_at > now();
  if inviter is not null then
    first_member := least(member_id, inviter);
    second_member := greatest(member_id, inviter);
    perform pg_advisory_xact_lock(hashtextextended(first_member::text, 59327));
    if first_member <> second_member then
      perform pg_advisory_xact_lock(hashtextextended(second_member::text, 59327));
    end if;
    if exists (select 1 from public.partner_invites where code = candidate
      and owner_id = inviter and closed_at is null and expires_at > clock_timestamp() for update) then
      if inviter = member_id then return 'self'; end if;
      if exists (select 1 from public.partner_connections
        where first_id = first_member and second_id = second_member and removed_at is null) then
        return 'duplicate';
      end if;
      if exists (select 1 from (values (member_id), (inviter)) as members(id)
        where (select count(*) from public.partner_connections c where c.removed_at is null
          and members.id in (c.first_id, c.second_id)) >= 5) then
        return 'capacity';
      end if;
      insert into public.partner_connections (first_id, second_id) values (first_member, second_member);
      update public.partner_invites set closed_at = now() where code = candidate;
      return 'connected';
    end if;
  end if;
  update public.partner_invite_attempts set failures = failures + 1 where user_id = member_id;
  return 'invalid';
end;
$$;

create function public.remove_partner(p_connection_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.partner_connections set removed_at = now()
  where id = p_connection_id and removed_at is null and auth.uid() in (first_id, second_id);
$$;

create function public.send_partner_cheer(p_connection_id uuid, p_preset text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  day_start timestamptz;
  sent_time timestamptz;
begin
  perform 1 from public.partner_connections
    where id = p_connection_id and removed_at is null and member_id in (first_id, second_id) for update;
  if not found then return 'unavailable'; end if;
  sent_time := clock_timestamp();
  day_start := date_trunc('day', sent_time, 'UTC');
  -- Count previous links to the same partner as well, so reconnecting does not reset the limit.
  if (select count(*) from public.partner_cheers cheer
    join public.partner_connections previous on previous.id = cheer.connection_id
    join public.partner_connections current_link on current_link.id = p_connection_id
    where previous.first_id = current_link.first_id and previous.second_id = current_link.second_id
      and cheer.sender_id = member_id and cheer.sent_at >= day_start) >= 3 then
    return 'limited';
  end if;
  insert into public.partner_cheers (connection_id, sender_id, preset, sent_at)
    values (p_connection_id, member_id, p_preset, sent_time);
  return 'sent';
end;
$$;

create function public.get_partner_progress(p_connection_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with partner as (
    select case when first_id = auth.uid() then second_id else first_id end as id
    from public.partner_connections
    where id = p_connection_id and removed_at is null and auth.uid() in (first_id, second_id)
  ), profile as (
    select partner.id, coalesce(nullif(btrim(s.display_name), ''), 'Partner') as name,
      coalesce(s.time_zone, 'UTC') as zone
    from partner left join public.account_settings s on s.user_id = partner.id
  ), local_day as (
    select *, (now() at time zone zone)::date as today from profile
  ), frame as (
    select *, today - (extract(isodow from today)::integer - 1) as monday from local_day
  ), plan as (
    select a.id, a.type, a.status, a.end_date, a.repeat_mode, a.weekdays,
      greatest(a.start_date, (a.created_at at time zone f.zone)::date) as starts,
      case when a.type = 'task' then coalesce(a.due_date, a.end_date) else a.end_date end as deadline
    from frame f join public.activities a on a.user_id = f.id
  ), entries as (
    select c.activity_id, c.local_date, c.status from frame f
    join public.check_ins c on c.user_id = f.id and c.local_date <= f.today
  ), earned as (
    select distinct e.local_date from entries e join plan p on p.id = e.activity_id
    where e.status <> 'skipped' and e.local_date >= p.starts and (
      (p.type <> 'habit' and e.local_date = p.deadline) or
      (p.type = 'habit' and (p.end_date is null or e.local_date <= p.end_date)
        and (p.repeat_mode in ('daily', 'weekly')
          or extract(isodow from e.local_date)::integer = any(p.weekdays)))
    )
  ), bounds as (
    select monday, today, least(monday, coalesce((select min(local_date) from earned), monday)) as first_day from frame
  ), fixed as (
    select p.id, p.deadline as day from plan p cross join bounds b
    where p.status <> 'archived' and p.type <> 'habit' and p.deadline >= p.starts
      and p.deadline between b.first_day and b.today
    union all
    select p.id, b.today - offset_days.value
    from plan p cross join bounds b
    cross join lateral generate_series(
      b.today - least(b.today, greatest(coalesce(p.end_date, b.today), b.first_day - 1)),
      b.today - least(b.today + 1, greatest(p.starts, b.first_day))
    ) as offset_days(value)
    where p.type = 'habit' and p.status = 'active' and
      (p.repeat_mode = 'daily' or (p.repeat_mode = 'weekdays'
        and extract(isodow from b.today - offset_days.value)::integer = any(p.weekdays)))
  ), last_miss as (
    select max(fixed.day) as day from fixed cross join frame f where fixed.day < f.today
      and not exists (select 1 from earned e where e.local_date = fixed.day)
  )
  select jsonb_build_object(
    'display_name', f.name,
    'current_streak', (select count(*) from earned cross join last_miss where last_miss.day is null or earned.local_date > last_miss.day),
    'done', (select count(*) from entries where local_date >= f.monday and status = 'done'),
    'partly_done', (select count(*) from entries where local_date >= f.monday and status = 'partly_done'),
    'skipped', (select count(*) from entries where local_date >= f.monday and status = 'skipped'),
    'not_checked_in', (select count(*) from fixed where day >= f.monday and not exists
      (select 1 from entries where activity_id = fixed.id and local_date = fixed.day)),
    'last_check_in', (select max(local_date) from entries)
  ) from frame f;
$$;

create function public.list_received_partner_cheers()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'connection_id', c.connection_id,
    'preset', c.preset, 'sent_at', c.sent_at) order by c.sent_at desc, c.id desc), '[]'::jsonb)
  from public.partner_cheers c join public.partner_connections l on l.id = c.connection_id
  where l.removed_at is null and auth.uid() in (l.first_id, l.second_id) and c.sender_id <> auth.uid();
$$;

create function public.get_first_arc_partners()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'invite', (select jsonb_build_object('code', code, 'expires_at', expires_at)
      from public.partner_invites where owner_id = auth.uid() and closed_at is null and expires_at > now()
      order by expires_at desc limit 1),
    'partners', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'progress', public.get_partner_progress(id))
      order by connected_at, id) from public.partner_connections
      where removed_at is null and auth.uid() in (first_id, second_id)), '[]'::jsonb),
    'cheers', public.list_received_partner_cheers()
  );
$$;

create function public.export_first_arc_partner_data()
returns jsonb language sql stable security definer set search_path = '' as $$
  with links as (
    select id, connected_at, removed_at from public.partner_connections where auth.uid() in (first_id, second_id)
  )
  select jsonb_build_object(
    'partner_connections', coalesce((select jsonb_agg(to_jsonb(links) order by connected_at, id) from links), '[]'::jsonb),
    'partner_cheers', coalesce((select jsonb_agg(jsonb_build_object(
      'connection_id', c.connection_id, 'preset', c.preset, 'sent_at', c.sent_at,
      'direction', case when c.sender_id = auth.uid() then 'sent' else 'received' end
    ) order by c.sent_at desc, c.id) from public.partner_cheers c join links l on l.id = c.connection_id), '[]'::jsonb)
  );
$$;

create or replace function public.export_first_arc_data()
returns jsonb language sql stable set search_path = '' as $$
  with owner as (select auth.uid() as id)
  select jsonb_build_object(
    'version', 2,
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
  ) || public.export_first_arc_partner_data()
  from owner where owner.id is not null;
$$;

revoke all on function public.create_partner_invite(), public.cancel_partner_invite(),
  public.accept_partner_invite(text), public.remove_partner(uuid), public.send_partner_cheer(uuid, text),
  public.get_partner_progress(uuid), public.get_first_arc_partners(), public.list_received_partner_cheers(),
  public.export_first_arc_partner_data()
  from public, anon, authenticated;
grant execute on function public.create_partner_invite(), public.cancel_partner_invite(),
  public.accept_partner_invite(text), public.remove_partner(uuid), public.send_partner_cheer(uuid, text),
  public.get_partner_progress(uuid), public.get_first_arc_partners(), public.list_received_partner_cheers(),
  public.export_first_arc_partner_data()
  to authenticated;

commit;
