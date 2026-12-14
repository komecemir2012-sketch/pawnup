-- Yalnız yerel Supabase test veritabanında, tüm migration'lardan sonra çalıştırın.
-- Otomatik temizlik veritabanındaki tüm aktif oyunları tarar. Test verileri kalıcı değildir.
begin;
do $$
declare
  w uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  match_id uuid := gen_random_uuid();
  old_client uuid := gen_random_uuid();
  no_start uuid := gen_random_uuid();
  gone uuid := gen_random_uuid();
  timeout_id uuid := gen_random_uuid();
  missing uuid := gen_random_uuid();
  finish jsonb := jsonb_build_object('status','finished','result','1-0','termination','resign','ended_at',now());
  g public.games;
  runs int;
begin
  if has_function_privilege('authenticated','public.live_finish(uuid,integer,jsonb,timestamptz,text)','execute')
     or has_function_privilege('anon','public.live_expire()','execute') then
    raise exception 'Live RPC must be server only';
  end if;

  insert into auth.users(id, raw_user_meta_data)
    select id, jsonb_build_object('username','test_' || left(id::text,8),'level','beginner')
    from (values (w),(b)) u(id);
  insert into public.games(id, white_id, black_id, category, rated, status, initial_ms, white_ms, black_ms, ply, last_move_at)
    values
      (match_id, w,b,'blitz',true,'active',300000,300000,300000,2,now()),
      (missing, w,b,'rapid',true,'active',600000,600000,600000,2,now()),
      (old_client,w,b,'rapid',false,'active',600000,600000,600000,2,now()-interval '6 minutes'),
      (no_start,w,b,'rapid',false,'active',600000,600000,600000,0,now()-interval '61 seconds'),
      (gone,w,b,'rapid',false,'active',600000,600000,600000,2,now()-interval '6 minutes'),
      (timeout_id,w,b,'rapid',false,'active',600000,1000,600000,2,now()-interval '3 seconds');
  select * into strict g from public.live_finish(match_id,2,finish,null,null);
  if g.revision <> 1 or abs(g.white_delta - 162.2120026) > 0.001 or abs(g.black_delta + 162.2120026) > 0.001
    or g.white_delta is null or g.black_delta is null then raise exception 'Glicko-1 mismatch'; end if;
  select count(*) into runs from public.live_finish(match_id,2,finish,null,null);
  if runs <> 0 or (select count(*) from public.ratings where user_id in (w,b) and category='blitz'
      and games=1 and abs(rd-290.230506)<0.001) <> 2 then raise exception 'Duplicate or partial rating'; end if;

  delete from public.ratings where user_id=b and category='rapid';
  begin
    perform 1 from public.live_finish(missing,2,finish,null,null);
    raise exception 'Missing rating should reject transaction';
  exception when no_data_found then null;
  end;
  if (select status from public.games where id=missing) <> 'active' or
     (select games from public.ratings where user_id=w and category='rapid') <> 0 then
    raise exception 'Broken rollback';
  end if;
  update public.games set white_seen_at=now()-interval '6 minutes' where id=gone;
  perform 1 from public.live_finish(gone,2,finish || '{"termination":"abandon"}'::jsonb,null,null);
  if found then raise exception 'Late abandon accepted over ping'; end if;
  update public.games set fen='8/8/8/8/8/6k1/8/KQ6 w - - 0 2' where id=timeout_id;
  perform public.live_expire();
  if (select status from public.games where id=old_client) <> 'active'
    or (select status from public.games where id=no_start) <> 'aborted'
    or (select termination from public.games where id=gone) is distinct from 'abandon'
    or (select termination from public.games where id=timeout_id) is distinct from 'timeoutVsInsufficient'
    then raise exception 'Clock sweep failed'; end if;
end $$;
rollback;
