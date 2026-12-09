-- Canlı oyun (aşama 2): hamle sayacı ile koşullu yazım (aynı anda gelen iki hamleden yalnızca biri işlenir)
alter table public.games add column ply integer not null default 0 check (ply >= 0);

-- Oyuncunun kendi oyunlarını hızlı bulmak (aktif + bekleyen)
create index games_open_white on public.games (white_id) where status in ('waiting', 'active');
create index games_open_black on public.games (black_id) where status in ('waiting', 'active');

-- Realtime güncellemelerinde eski satırın tamamı gerekmez; yalnızca yeni satır yayınlanır (varsayılan).
