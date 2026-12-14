begin;

create table public.email_reminder_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  remind_at time not null default '09:00' check (remind_at < time '24:00' and extract(second from remind_at) = 0),
  time_zone text not null
);

create function public.validate_email_reminder_time_zone()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'Unknown reminder time zone' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger email_reminder_time_zone
before insert or update of time_zone on public.email_reminder_preferences
for each row execute function public.validate_email_reminder_time_zone();

revoke all on function public.validate_email_reminder_time_zone() from public, anon, authenticated;

alter table public.email_reminder_preferences enable row level security;
revoke all on public.email_reminder_preferences from public, anon, authenticated;
grant select, insert, update on public.email_reminder_preferences to authenticated;

create policy "Owners read their reminder preferences"
  on public.email_reminder_preferences for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners create their reminder preferences"
  on public.email_reminder_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Owners update their reminder preferences"
  on public.email_reminder_preferences for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.email_reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  lease_token uuid not null,
  lease_until timestamptz not null,
  attempts smallint not null default 1 check (attempts between 1 and 3),
  sent_at timestamptz,
  unique (user_id, local_date)
);

alter table public.email_reminder_deliveries enable row level security;
revoke all on public.email_reminder_deliveries from public, anon, authenticated, service_role;

create function public.claim_email_reminders(p_now timestamptz default now())
returns table (delivery_id uuid, token uuid)
language sql security definer set search_path = '' as $$
  with due as (
    select p.user_id, due_date.local_date
    from public.email_reminder_preferences p
    join auth.users u on u.id = p.user_id
    cross join lateral (values (p_now at time zone p.time_zone)) as schedule(local_now)
    cross join lateral (values (
      case when schedule.local_now::time >= p.remind_at
        then schedule.local_now::date else schedule.local_now::date - 1 end
    )) as due_date(local_date)
    cross join lateral (values (
      schedule.local_now - (due_date.local_date + p.remind_at)
    )) as timing(elapsed)
    left join public.email_reminder_deliveries d
      on d.user_id = p.user_id and d.local_date = due_date.local_date
    where p.enabled
      and u.email is not null and u.email_confirmed_at is not null
      and timing.elapsed between interval '0 minutes' and interval '2 hours'
      and (d.id is null or (d.sent_at is null and d.lease_until <= p_now and d.attempts < 3))
    order by timing.elapsed desc, p.user_id
    limit 5
  )
  insert into public.email_reminder_deliveries as d (user_id, local_date, lease_token, lease_until)
  select due.user_id, due.local_date, gen_random_uuid(), p_now + interval '5 minutes' from due
  on conflict (user_id, local_date) do update set
    lease_token = excluded.lease_token, lease_until = excluded.lease_until, attempts = d.attempts + 1
  where d.sent_at is null and d.lease_until <= p_now and d.attempts < 3
  returning d.id, d.lease_token;
$$;

-- Confirm opt-in and use the current verified address immediately before sending.
create function public.email_reminder_recipient(p_delivery_id uuid, p_token uuid, p_now timestamptz default now())
returns text language sql security definer set search_path = '' as $$
  select u.email::text
  from public.email_reminder_deliveries d
  join public.email_reminder_preferences p on p.user_id = d.user_id
  join auth.users u on u.id = d.user_id
  cross join lateral (values (p_now at time zone p.time_zone)) as schedule(local_now)
  where d.id = p_delivery_id and d.lease_token = p_token and d.lease_until > p_now and d.sent_at is null
    and p.enabled
    and schedule.local_now - (d.local_date + p.remind_at) between interval '0 minutes' and interval '2 hours'
    and u.email_confirmed_at is not null;
$$;

create function public.finish_email_reminder(p_delivery_id uuid, p_token uuid)
returns boolean language sql security definer set search_path = '' as $$
  with finished as (
    update public.email_reminder_deliveries
    set sent_at = now()
    where id = p_delivery_id and lease_token = p_token and sent_at is null
    returning id
  )
  select exists (select 1 from finished);
$$;

revoke all on function public.claim_email_reminders(timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.email_reminder_recipient(uuid, uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.finish_email_reminder(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.claim_email_reminders(timestamptz),
  public.email_reminder_recipient(uuid, uuid, timestamptz),
  public.finish_email_reminder(uuid, uuid) to service_role;

commit;
