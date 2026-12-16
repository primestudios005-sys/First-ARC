begin;
insert into auth.users (id, email, encrypted_password) values
  ('df000000-0000-4000-8000-000000000001', 'password@example.invalid', 'fixture-hash'),
  ('df000000-0000-4000-8000-000000000002', 'google@example.invalid', null),
  ('df000000-0000-4000-8000-000000000003', 'code@example.invalid', '');
insert into public.goals (user_id, title) values
  ('df000000-0000-4000-8000-000000000001', 'Private password-account goal');

set local role authenticated;
do $$
declare
  member_id uuid;
  suffix integer;
begin
  for suffix in 1..3 loop
    member_id := ('df000000-0000-4000-8000-00000000000' || suffix)::uuid;
    perform set_config('request.jwt.claim.sub', member_id::text, true);
    assert public.first_arc_has_password() = (suffix = 1), 'Only the calling account status is returned';
    assert not has_column_privilege('auth.users', 'encrypted_password', 'select'), 'The hash is private';
    if suffix <> 1 then
      assert not exists (select 1 from public.goals where title = 'Private password-account goal');
    end if;
  end loop;
  for suffix in 1..3 loop
    member_id := ('df000000-0000-4000-8000-00000000000' || suffix)::uuid;
    perform set_config('request.jwt.claim.sub', member_id::text, true);
    assert public.delete_first_arc_account(member_id, 'DELETE'), 'Each account can delete its own record';
  end loop;
end;
$$;
reset role;
do $$ begin
  assert not exists (select 1 from auth.users where email in ('password@example.invalid', 'google@example.invalid', 'code@example.invalid'));
  assert not exists (select 1 from public.goals where title = 'Private password-account goal');
  assert not has_function_privilege('anon', 'public.first_arc_has_password()', 'execute');
end; $$;
rollback;
