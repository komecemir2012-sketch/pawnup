-- PawnUp çevrimiçi: eşleşme (dereceli) ve izleme yardımcıları
-- Yazma yine yalnızca live-game Edge Function'ından (service_role).

-- Kuyrukta "hâlâ burada" işareti: uygulama 2 sn'de bir yeniler; 10 sn'den eski kayıt eşleşmez
alter table public.match_queue add column seen_at timestamptz not null default now();

-- Atomik eşleşme. Aynı süre kontrolü için danışma kilidiyle sıraya girer, böylece iki kişi
-- aynı anda birbirini bulup iki ayrı oyun açamaz. Dönüş: oyun kimliği ya da (kuyrukta beklerken) null.
create function public.match_seek(p_user uuid, p_initial integer, p_increment integer, p_category text, p_rating real, p_rd real)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  existing uuid;
  opp public.match_queue%rowtype;
  opp_rd real;
  gid uuid;
  me_white boolean := random() < 0.5;
begin
  perform pg_advisory_xact_lock(hashtext('pawnup-match:' || p_initial || '+' || p_increment));

  -- Zaten süren bir oyunu varsa (başkası onu eşleştirdiyse de) onu döndür
  select g.id into existing from public.games g
   where g.status = 'active' and (g.white_id = p_user or g.black_id = p_user)
   order by g.created_at desc limit 1;
  if existing is not null then
    delete from public.match_queue where user_id = p_user;
    return existing;
  end if;

  -- Puan aralığı beklendikçe genişler: 150 + saniye başına 20 (en çok 1000)
  select q.* into opp from public.match_queue q
   where q.user_id <> p_user
     and q.initial_ms = p_initial and q.increment_ms = p_increment
     and q.seen_at > now() - interval '10 seconds'
     and abs(q.rating - p_rating) <= least(1000, 150 + 20 * extract(epoch from (now() - q.created_at)))
   order by q.created_at
   limit 1;

  if not found then
    insert into public.match_queue as m (user_id, category, initial_ms, increment_ms, rating, created_at, seen_at)
    values (p_user, p_category, p_initial, p_increment, p_rating, now(), now())
    on conflict (user_id) do update set
      category = excluded.category, rating = excluded.rating, seen_at = now(),
      created_at = case when m.initial_ms = excluded.initial_ms and m.increment_ms = excluded.increment_ms
                        then m.created_at else now() end,
      initial_ms = excluded.initial_ms, increment_ms = excluded.increment_ms;
    return null;
  end if;

  select r.rd into opp_rd from public.ratings r where r.user_id = opp.user_id and r.category = p_category;
  delete from public.match_queue where user_id in (p_user, opp.user_id);
  insert into public.games (white_id, black_id, category, rated, initial_ms, increment_ms, white_ms, black_ms,
                            status, last_move_at, white_rating, black_rating)
  values (case when me_white then p_user else opp.user_id end,
          case when me_white then opp.user_id else p_user end,
          p_category, true, p_initial, p_increment, p_initial, p_initial, 'active', now(),
          case when me_white then p_rating else opp.rating end,
          case when me_white then opp.rating else p_rating end)
  returning id into gid;
  return gid;
end $$;
revoke all on function public.match_seek(uuid, integer, integer, text, real, real) from public, anon, authenticated;

-- Canlı maç listesi ve profil için dizin
create index if not exists games_finished on public.games (status, ended_at desc) where status = 'finished';
