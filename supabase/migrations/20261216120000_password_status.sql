begin;
create function public.first_arc_has_password()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select nullif(u.encrypted_password, '') is not null
    from auth.users u where u.id = (select auth.uid())
  ), false);
$$;
revoke all on function public.first_arc_has_password() from public, anon, authenticated;
grant execute on function public.first_arc_has_password() to authenticated;
commit;
