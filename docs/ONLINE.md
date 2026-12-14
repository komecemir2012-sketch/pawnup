# Çevrimiçi (Supabase)

PawnUp'ın çevrimiçi kısmı Supabase üzerinde çalışır. Oyun yalnızca masaüstü uygulamasından oynanır;
web istemcisi yoktur. Çevrimdışı özelliklerin hepsi internetsiz çalışmaya devam eder.

## Mimari

```
Arayüz (renderer)  ── api().cloud (src/shared/cloud.ts) ──►  IPC "cloud:*"
                                                              │
Ana süreç  src/main/cloud/                                    ▼
  index.ts    IPC uçları; açık yerel profile göre tembel kurulan Supabase istemcisi
  auth.ts     CloudApi uygulaması (girdi denetimi, hata eşleme)            [testli]
  storage.ts  oturum belirteçleri: profiles/<id>/cloud-session.bin, safeStorage ile şifreli [testli]
  config.ts   proje adresi + publishable anahtar; adres kuralı (isCloudUrl)  [testli]
              │  yalnızca https://<proje>.supabase.co  (guardedFetch)
              ▼
Supabase  supabase/migrations/*.sql  (Postgres + RLS), ileride Edge Functions + Realtime
```

- **Arayüz hiçbir zaman internete çıkmaz.** `networkGuard.ts` renderer'daki bütün dış istekleri engellemeye devam eder.
  Supabase istekleri ana süreçten gider; `guardedFetch` proje adresi dışındaki her isteği reddeder ve bekçinin
  listesine yazar.
- **Hesap yerel profile bağlıdır.** Her yerel profilin kendi `cloud-session.bin` dosyası olur; profil silinince oturum da
  silinir. Misafirde çevrimiçi hesap yoktur (`noProfile`).
- **Belirteçler düz metin diske yazılmaz.** Windows'ta `safeStorage` (DPAPI). Şifreleme yoksa oturum yalnızca bellekte tutulur.
- `HAMLE_FORCE_OFFLINE=1` → çevrimiçi kapalı (`disabled`), hiçbir istemci kurulmaz.
- Uygulamada yalnızca **publishable (anon)** anahtar bulunur. Yetkiyi RLS belirler. `service_role` / secret anahtar
  asla uygulamaya ya da depoya girmez.
- Testte/yerel Supabase'de `PAWNUP_SUPABASE_URL` ve `PAWNUP_SUPABASE_KEY` ile başka projeye bağlanılabilir.

## Hesaplar

E-posta + şifre. Kayıt ve şifre sıfırlama, e-postaya gelen **6 haneli kodla** doğrulanır (bağlantı yok; uygulama
tarayıcı açmaz). Kullanıcı adı `auth.users.raw_user_meta_data.username` ile gelir; `handle_new_user` tetikleyicisi
`profiles` ve üç `ratings` satırını açar. Ad alınmışsa kayıt "Database error saving new user" ile düşer → `usernameTaken`.

## Veritabanı

`supabase/migrations/20261209000001_init.sql`: `profiles`, `ratings` (migration 4'ten beri bullet/blitz/rapid, Glicko-1),
`games` (UCI hamle dizisi, sunucu saati alanları, davet kodu), `match_queue`. İstemciler yalnızca okur;
oyun/puan/kuyruk yazımları ileride Edge Function'larla (service_role) yapılacak, bu yüzden bu tablolarda yazma politikası yok.
`games` Realtime yayınına ekli (hamleler + izleyiciler).

## Kurulum (bir kez, Emir'in bilgisayarında)

Bkz. `supabase/README.md`.

## Canlı oyun (aşama 2: arkadaşla)

- **Kurallar tek yerde:** `supabase/functions/_shared/liveGame.ts` (saf TS, chess.js). Edge Function ve uygulama
  (`src/shared/liveGame.ts` yeniden dışa aktarır) aynı dosyayı kullanır; `tests/liveGame.test.ts` denetler.
- **Tek yazar Edge Function:** `supabase/functions/live-game` (`op: create | join | cancel | act`). Kullanıcıyı belirteçten
  doğrular, satırı service_role ile yazar. Hamle yazımı `ply` ile koşulludur: aynı anda gelen iki istekten biri `stale` olur.
- **Saat sunucuda:** `white_ms/black_ms` son hamle anındaki kalan süre, `last_move_at` saatin başladığı an. Sıradaki tarafın
  kalanı = kayıtlı − (şimdi − last_move_at). Süresi biten taraf hamle yapamaz; her iki oyuncu da `claimTimeout` diyebilir
  (uygulama saat sıfırlanınca kendiliğinden der). Rakip mat edemiyorsa süre bitince berabere.
- **Saat farkı:** her fonksiyon yanıtında `server_now`; ana süreç `clockSkewMs` hesaplar, arayüz saatleri buna göre gösterir.
- **Güncellemeler:** ana süreç oyunu Realtime (`postgres_changes`, RLS'li) ile dinler ve arayüze `cloud:game` olayıyla iletir.
  Kaçan ileti / kopukluk için yoklama: Realtime bağlıyken 15 sn, değilken 3 sn.
- **Yeniden bağlanma:** durum tamamen veritabanında. Çevrimiçi ekranındaki "Süren oyunların" listesinden geri dönülür.
- Arkadaş oyunları **puansız**; biten oyun yerel kütüphaneye `mode: 'friend'` olarak kaydedilir (istatistiklere girmez,
  analiz tahtasında açılabilir). Çevrimiçi oyunda motor/ipucu yok.
- Süre kontrolleri `LIVE_TIME_CONTROLS` (3+0 … 30+0). Fonksiyon gecikmesi (~0,1–0,3 sn) yüzünden 3 dakikanın altı yok.
- E2E (`e2e/online.spec.ts`) gerçek kural dosyasını kullanan sahte bir Supabase ile çalışır (auth, rest, functions).

## Eşleşme ve puan (aşama 3)

- **Kuyruk:** "Oyun bul" → uygulama 2 sn'de bir `seek` der (`live-game`, `op: seek`). Fonksiyon kullanıcının o kategorideki
  puanıyla `match_seek` SQL fonksiyonunu çağırır (migration 3). Aynı süre kontrolü için `pg_advisory_xact_lock` ile sıraya
  girilir, böylece iki kişi aynı anda birbirini bulup iki oyun açamaz. Puan aralığı beklendikçe genişler (150 + 20/sn, en çok 1000).
  `seen_at` 10 sn'den eski kayıt eşleşmez (uygulamayı kapatan "hayalet" oyuncu). Süren oyunu olan kullanıcıya o oyun döner.
- **Puan:** Çevrimiçi puan chess.com gibi (Emir, 2026-12-09): Glicko-1 `supabase/functions/_shared/glicko1.ts`, türler Bullet/Blitz/Rapid (tahmini süre = başlangıç + 40 × artış; <3 dk, <10 dk), başlangıç kayıtta seçilen seviyeden (400/800/1200/1600, migration 4 tetikleyicisi), yeni türün ilk puanı en yakın oynanmış türden. Misafir (Supabase anonim, yalnızca web) oyunları puansız, puan satırı yok (`profiles.is_guest`). Yerel bot/bulmaca puanı Glicko-2 (`src/shared/rating/glicko2.ts`) olarak kaldı.
  Dereceli oyun bitince (`act` başarılı ve `status = finished`) fonksiyon iki tarafın `ratings` satırını ve oyunun
  `white/black_rating`, `white/black_delta` alanlarını yazar. Oyun yalnızca bir kez bittiği için tek sefer çalışır.
  İptal (`abort`, ilk iki yarım hamle) puanı etkilemez. Davet oyunları puansız.
- **Bot yedeği (Emir, 2026-12-09):** 30 sn içinde rakip çıkmazsa (ya da "Hemen botla oyna") uygulama kuyruktan çıkar ve
  çevrimiçi puana en yakın 50'lik güçte (`botEloFor`, 400–3000) özel botla **yerel, puansız** oyun başlatır (`/play`).
  Rakibin bot olduğu adında görünür ("Bot 1500"); çevrimiçi puanı etkilemez çünkü sunucu yerel oyunu doğrulayamaz.
- **Profil:** `/online/player/:id` — üç kategoride puan (RD > 110 ise "?"), son 20 biten oyun.

## Maç izleme (aşama 4)

- `/online/watch`: `status = active` oyunlar (RLS: bekleyen davetler hariç herkes okuyabilir), 15 sn'de bir yenilenir.
- `/online/game/:id` oyuncu değilsen izleyici kipinde açılır: tahta salt okunur, düğme yok, kütüphaneye kaydedilmez.
- İzleyici sayısı Realtime Presence (`game:<id>` kanalı, anahtar = kullanıcı kimliği); oyuncular sayılmaz.

## Rövanş, arkadaşlar, liderlik, paylaşım (2026-12-10, migration 5)

- **Rövanş:** `games.rematch_offer` (`w`/`b` = isteyen, `no` = reddedildi) ve `rematch_id`. `live-game` `op: rematch`
  (kurallar `supabase/functions/_shared/social.ts → rematchStep`): ilk istek kaydedilir; rakip de isterse renkler değişmiş
  yeni oyun açılır (dereceliyse yine dereceli), eski oyunun `rematch_id`'si ona bağlanır ve iki ekran da oraya geçer.
  10 dakika sonra istenemez. `op: declineRematch`. Uygulama biten oyunu bu süre boyunca yoklamaya devam eder.
- **Arkadaşlar:** `friendships` (tek satır = istek, kabulde `accepted`; çift başına tek satır). Yazma yalnızca security definer
  fonksiyonlarla: `friend_request(kullanıcı adı)` (karşı taraf zaten istediyse doğrudan kabul), `friend_respond`, `friend_remove`.
  Misafirler arkadaş ekleyemez/eklenemez. Kim çevrimiçi: Realtime Presence `lobby` kanalı (anahtar = kullanıcı kimliği),
  giriş yapmış her uygulama gelen davetleri sorarken katılır.
- **Meydan okuma:** `op: challenge` (yalnızca kabul edilmiş arkadaşa; `are_friends`) bekleyen oyun açar, `games.challenged_id`.
  RLS bekleyen oyunu davet edilene de gösterir. Davet edilen `op: join` + `gameId` ile kabul eder ya da
  `op: declineChallenge` (sonlanma `declined`). Gelen davetler her ekranda sağ altta kart (`ChallengeInbox`, 15 sn yoklama).
- **Liderlik:** `leaderboard(kategori, 'all' | 'week', limit)` SQL fonksiyonu: genel = güncel puan (en az 5 dereceli oyun),
  haftalık = son 7 günde dereceli oyunlardaki toplam puan kazancı; ilk 50 + çağıranın kendi sırası. Ekran `/online/leaderboard`.
- **Paylaşılan oyun:** `https://pawnup.net/play/#/online/game/<id>` (`gameLink`). Web'de giriş yapmamış biri bu adresi
  açınca giriş ekranı yerine izleyici kipi + üstte "Sen de ücretsiz oyna" şeridi (`WebAuthGate`). Okuma anonim anahtarla (RLS izin veriyor).
- Testler: kurallar `tests/social.test.ts`; tarayıcıda uçtan uca `e2e/social.spec.ts` (sahte Supabase `e2e/fakeSupabase.ts`).

## Lig, puan geçmişi, arkadaş durumu, profil görünümü (1.4.0, 2026-12-13)

- **Puan geçmişi** (profil grafiği): ek tablo yok. Biten dereceli oyunun satırı başlangıç puanını (`white_rating`) ve değişimi
  (`white_delta`) tutar; uygulama oyuncunun son 500 dereceli oyunundan tür başına seriyi çıkarır (`ratingHistory`, `src/main/cloud/live.ts`).
- **Haftalık lig** (migration `20261213000103_leagues.sql`): `league_members(week, user_id, tier 0..5, grp, joined_at, points, wins,
  final_rank, next_tier)`. Hafta Pazartesi 00:00 Europe/Istanbul. Oyuncu lig ekranını ilk açışında `league_standings()` ile o haftaya katılır
  (kademe = son haftanın `next_tier`'ı, yoksa Bronz) ve kademesindeki 30'dan az kişilik ilk gruba girer (danışma kilidi). Puan canlı hesaplanır
  (`league_points`: dereceli bitmiş oyunlar, G 3 / B 1). `league_rollover()` biten haftaları kapatır: sıralar, ilk `min(5, max(1, n/3))`
  (puanı > 0) çıkar, son (`n < 6` ise 0, değilse `min(5, n/3)`) iner; 12 haftadan eski kayıtları siler. pg_cron işi
  `pawnup-league-rollover` (Pazar 21:05 UTC); cron çalışmasa da `league_standings` kapanmamış haftayı görünce kapatır.
  Kurallar ayrıca `supabase/functions/_shared/leagues.ts` (ekrandaki bölgeler, testler). Misafir lige giremez. `league_last_result()`.
- **Arkadaş durumu:** lobi Presence yükü `{ at, game }`; `game` = oynadığım aktif oyun (arkadaş listesinde "Oyunda" + İzle).
  "Son görülme" herkese açık `profiles`'a konmaz: `presence_seen` (RLS açık, politika yok) + `touch_seen()` (en çok 30 sn'de bir yazar) +
  `friends_seen()` (yalnızca kabul edilmiş arkadaşların zamanları).
- **Profil görünümü** (migration `20261213000102_profile_style_presence.sql`): `profiles.avatar_color`, `profiles.flair` yalnızca hazır listeden
  (check kısıtı; liste `supabase/functions/_shared/profileStyle.ts`), sütun izni `grant update (avatar_color, flair)`; mevcut "kendi profilini
  güncelle" politikası satırı sınırlar. Serbest metin yok → denetim gerekmez.
- `live-game` fonksiyonu değişmedi.
## Arena turnuvaları (1.5.0, migration `20261213000104_tournaments.sql`)
- Kurallar tek kaynak: `supabase/functions/_shared/tournament.ts` (`@shared/tournament`). Galibiyet 2, beraberlik 1, yenilgi 0;
  üst üste 2 galibiyetten sonra ("seri") puan × 2, beraberlik/yenilgi seriyi bitirir. Bitişten önce başlayan oyunlar sayılır,
  son 30 sn'de yeni eşleşme yok. `tests/coach150.test.ts` SQL dosyasındaki sabitleri de denetler.
- Tablolar: `tournaments` (herkes okur), `tournament_players` (sıralama; herkes okur), `tournament_queue` (politika yok),
  `games.tournament_id`. Katıl/ara ver: `tournament_join(uuid)` / `tournament_leave(uuid)` (security definer, misafir katılamaz).
- Eşleşme: `live-game` `op: tseek` (turnuva kuyruğu, `tournament_seek` SQL fonksiyonu, danışma kilidi, puanca en yakın,
  son rakiple 15 sn içinde yeniden eşleşmez) / `op: tunseek`. Kod `supabase/functions/live-game/tournament.ts`; index.ts yalnızca yönlendirir.
  Oyunlar dereceli (normal Glicko-1 puanı da değişir).
- Puan: `games` üzerinde `games_tournament_score` tetikleyicisi (durum `finished` olunca, tek UPDATE ile) — `settleRatings`'e dokunmaz.
- Düzenli turnuvalar: pg_cron işi `pawnup-tournament-schedule` (10 dk'da bir `tournament_schedule()`): her saat başı 45 dk,
  süre kontrolü UTC saat % 4 → 3+0, 3+2, 5+0, 10+0; 24 saat ilerisi hazır, 30 günden eski turnuvalar silinir.
- Uygulama: `src/main/cloud/tournaments.ts` (masaüstü IPC `cloud:tour:*`, web `src/web/cloud.ts`), ekranlar `/online/tournaments`,
  `/online/tournament/:id` (`features/online/TournamentScreens.tsx`). Turnuva sayfası açıkken 2 sn'de bir `tseek`; eşleşince oyun açılır,
  oyun bitince "Turnuvaya dön".
- Yayın sırası: önce `supabase db push` (göç; pg_cron eklentisini de açar), sonra `supabase functions deploy live-game`, sonra uygulama.

## Hesap silme

- Çevrimiçi ekranında "Hesabı sil" (onaylı). `live-game` `op: deleteAccount`: süren oyunlar terk/iptal sayılır, sonra
  `auth.admin.deleteUser`. Profil, puanlar, kuyruk kaydı zincirleme silinir; eski oyunlarda oyuncu alanı boşalır.
  Yerel profil ve yerel oyunlar kalır. Gizlilik politikası (Store dalı, `store/privacy-policy.html`) bunu anlatır.

## Sıradaki aşamalar

5. Yayın: Store paketine `internetClient`, gizlilik metni güncellemesi

## Kararlılık (1.3.3, 2026-12-13; migration `20261213000001_live_stability.sql` + `20261213000101_stability.sql`)

- **Sonuç + puan tek işlemde:** `live_finish(id, ply, patch, seen, draw)` (yalnızca service_role): oyunu `ply` + `status='active'` koşuluyla
  kilitler, eski terk/beraberlik talebini (görülme damgası / teklif değiştiyse) reddeder, dereceli oyunda iki puan satırını sırayla kilitleyip
  Glicko-1'i SQL'de hesaplar (`live_rating_at` = `ratingOf`, `live_rate_one`) ve sonucu, puanları, farkları birlikte yazar. `live-game`
  → `commitAction` bitiren her hamlede bunu çağırır.
- **Sürüm sayacı:** `games.revision` (`live_revision` tetikleyicisi; görülme damgaları geri gitmez). Uygulama HTTP cevabı / Realtime / yoklama
  arasında küçük `revision`'lı satırı yok sayar (`isNewer` + `deliver` + `LiveGameScreen`). Sorgular `select('*')`.
- **Zamanlanmış temizlik:** pg_cron `pawnup-live-expire` (her dakika) → `live_expire()` (danışma kilidi): başlamayan (60 sn), süresi biten,
  sırası gelen oyuncusu 5 dk görünmeyen oyunları `live_finish` ile bitirir (`expirePatch` ile aynı). `live-game` `op: sweep` de bunu çağırır.
  Turnuva puanı `games_tournament_score` tetikleyicisiyle, hangi yoldan biterse bitsin.
- SQL denemesi: `supabase/tests/live_stability.sql` (yerel veritabanında, bütün migration'lardan sonra).
- **Misafir saklama:** pg_cron `pawnup-cleanup-guests` (03:30 UTC) → `cleanup_guests()`: 7 gün giriş yapmayan ve süren oyunu olmayan anonim
  hesaplar silinir; iki oyuncusu da silinmiş oyunlar ve 30 günden eski, bildirilmemiş, misafirli puansız oyunlar silinir.
- **Yayın sırası:** `supabase db push` (pg_cron eklentisini de açar) → `supabase functions deploy live-game` → site/uygulama.
- **Yerelde göç denemesi:** Postgres 16 + küçük bir Supabase taklidi (auth.users, auth.uid(), roller, cron.schedule) ile bütün göçler sırayla
  ve ikinci kez çalıştırılarak denendi; Glicko-1 SQL sonuçları TypeScript ile aynı (ör. 1200/350 vs 800/350, 0-1 → 892,61 / 1107,39).
