-- 2026-12-11: oyunu bırakan oyuncu (sayfayı kapattı, bağlantısı koptu) oyunu sonsuza dek "canlı" bırakıyordu.
-- Oyuncunun en son görüldüğü an: hamlede ve oyun ekranı açıkken 20 sn'de bir (`live-game` op: ping) yazılır.
-- Kurallar `supabase/functions/_shared/liveGame.ts` (expirePatch, claimAbandon); temizlik `live-game` op: sweep.
alter table public.games
  add column if not exists white_seen_at timestamptz,
  add column if not exists black_seen_at timestamptz;

-- süren oyunları tarayan temizlik için
create index if not exists games_active_idx on public.games (last_move_at) where status = 'active';
