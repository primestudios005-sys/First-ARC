-- Run against a disposable database with the migrations applied.
begin;

insert into auth.users (id, email) values
  ('db000000-0000-4000-8000-000000000001', 'feedback-owner@example.invalid'),
  ('db000000-0000-4000-8000-000000000002', 'feedback-other@example.invalid');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'db000000-0000-4000-8000-000000000001', true);
do $$
declare
  bad_message text;
begin
  foreach bad_message in array array['', E'\n\t ', repeat('x', 2001)] loop
    begin
      perform public.send_first_arc_feedback('idea', bad_message, '/help', 'test-build', false);
      raise exception 'Invalid message was accepted';
    exception when invalid_parameter_value then null;
    end;
  end loop;
  assert not has_table_privilege('public.feedback', 'insert'), 'Clients must use the scoped write function';
  assert not has_table_privilege('public.feedback_rate_limits', 'select'), 'Rate-limit records are internal';
  assert public.send_first_arc_feedback('idea', 'First message', '/settings', 'test-build', true) = 'sent';
  for i in 2..5 loop
    assert public.send_first_arc_feedback('other', 'Another message', '/help', 'test-build', false) = 'sent';
  end loop;
  assert public.send_first_arc_feedback('broken', 'Sixth message', '/feedback', 'test-build', false) = 'rate_limited';
  assert (select count(*) from public.feedback) = 5;
  assert exists (select 1 from public.feedback where message = 'First message' and page = '/settings'
    and app_version = 'test-build' and contact_permission);
  assert jsonb_array_length(public.export_first_arc_data()->'feedback') = 5;
end;
$$;

select set_config('request.jwt.claim.sub', 'db000000-0000-4000-8000-000000000002', true);
do $$
begin
  assert (select count(*) from public.feedback) = 0, 'Another account cannot read feedback';
  assert jsonb_array_length(public.export_first_arc_data()->'feedback') = 0;
  assert public.send_first_arc_feedback('confusing', 'Independent limit', '/help', 'test-build', false) = 'sent';
  assert (select count(*) from public.feedback) = 1;
end;
$$;

reset role;
update public.feedback_rate_limits set sent_at = array[statement_timestamp() - interval '2 hours']
where user_id = 'db000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'db000000-0000-4000-8000-000000000001', true);
do $$
begin
  assert public.send_first_arc_feedback('idea', 'After the window', '/feedback', 'test-build', false) = 'sent';
  assert public.delete_first_arc_account(auth.uid(), 'DELETE'), 'Expected-user account deletion';
end;
$$;

reset role;
insert into public.feedback (user_id, category, message, page, app_version, contact_permission, created_at)
select 'db000000-0000-4000-8000-000000000002', 'other', label, '/feedback', 'test-build', false, sent_at
from (values
  ('expired feedback', now() - interval '12 months' - interval '1 second'),
  ('retention boundary', now() - interval '12 months'),
  ('newer feedback', now() - interval '12 months' + interval '1 second')
) as samples(label, sent_at);
do $$
begin
  assert not exists (select 1 from public.feedback where user_id = 'db000000-0000-4000-8000-000000000001');
  assert not exists (select 1 from public.feedback_rate_limits where user_id = 'db000000-0000-4000-8000-000000000001');
  assert public.purge_expired_first_arc_feedback() = 1;
  assert not exists (select 1 from public.feedback where message = 'expired feedback');
  assert (select count(*) from public.feedback) = 3, 'Boundary, newer, and newly submitted rows survive';
  assert not has_function_privilege('authenticated', 'public.purge_expired_first_arc_feedback()', 'execute');
  assert not has_function_privilege('anon', 'public.send_first_arc_feedback(text,text,text,text,boolean)', 'execute');
end;
$$;

rollback;
