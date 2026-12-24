-- Verifies 20261222000000_private_bots.sql. Read only; always rolls back.
do $$
declare
  results text[] := '{}';
  v_admin uuid := (select p.id from public.profiles p where p.is_admin limit 1);
  v_other uuid := (select p.id from public.profiles p where not p.is_admin limit 1);
  v_n integer;
begin
  results := array_append(results, 'admins=' || (select count(*) from public.profiles p where p.is_admin));

  begin
    set local role anon;
    v_n := (select count(*) from public.bot_moments);
    results := array_append(results, 'FAIL anon can read');
  exception when insufficient_privilege then
    results := array_append(results, 'PASS anon refused');
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_n := (select count(*) from public.bots) + (select count(*) from public.bot_moments);
  results := array_append(results, case when v_n = 0 then 'PASS non-admin sees nothing' else 'FAIL non-admin sees rows' end);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_n := (select count(*) from public.bots);
  results := array_append(results, case when v_n = 3 then 'PASS admin sees 3 bots' else 'FAIL admin sees ' || v_n end);
  v_n := (select count(*) from public.bot_moments m where m.posted_at > now());
  results := array_append(results, case when v_n = 0 then 'PASS future Moments hidden' else 'FAIL future visible' end);
  reset role;

  raise exception 'RESULTS: %', array_to_string(results, ', ');
end $$;
