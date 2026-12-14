# Hamle — proje notları (Claude için)

Çevrimdışı satranç eğitim/oyun masaüstü uygulaması. Ayrıntılı plan: `PLAN.md`.
Kullanıcı: Emir (Türk öğrenci, başlangıç–orta seviye). Arayüz dili varsayılan Türkçe.
Başka bir satranç sitesinin adı, logosu, görselleri veya içeriği kullanılmaz; sadece açık
lisanslı içerik (Lichess CC0 verisi, kamu malı PGN'ler, GPL/MIT bileşenler).

## Kararlar (gerekçesiz değiştirme)
- **Electron 44.12.1, sabit sürüm.** Electron 45.6.1 bu makinede (Windows 11 build 26300)
  her renderer sürecini açılışta `0x80000003` ile çökertiyor; en basit test uygulamasında da.
  44.12.1 ve 38.8.6 sorunsuz. 45'e geçmeden önce `scratchpad` benzeri en küçük bir
  `BrowserWindow` testiyle doğrula.
- electron-vite 6 + React 19 + TS 5.9, HashRouter, zustand.
- Tahta: chessground 9 (GPL-3). Kurallar: chess.js 1.4.
- Motor: npm `stockfish` 19 "lite-single" WASM, Web Worker içinde, UCI. Dosyalar
  `scripts/copy-engine.mjs` ile `src/renderer/public/engine/` altına kopyalanır (git'e girmez).
- Renderer `app://hamle` özel protokolünden yüklenir (Worker + WASM + CSP için). Ana süreç
  tüm http(s)/ws(s) isteklerini iptal eder ve `getBlockedRequests()` ile sayar.
- Veri: better-sqlite3 (N-API prebuild → Electron için yeniden derleme gerekmiyor),
  `userData/hamle.db`, göçler `src/main/db.ts` içinde (`meta.schema_version`).
- ELO < 1320: Skill Level + derinlik + süre + kontrollü hata (softmax) — tablo
  `src/renderer/src/engine/calibration.ts` başındaki yorumda belgeli. ≥ 1320: `UCI_LimitStrength`.
- Botlar nötr adlıdır: "Seviye 1–15" + ELO + kısa tarz notu (`personalities.ts`, avatar = seviye numarası, tek renk).
  Kişilik adı/biyografi yok (Emir'in kararı, 2026-12-09). Tarz ağırlıkları/kitap/`eloShift` aynen duruyor; `id`'ler
  (`cem`, `ali`…) eski kayıt ve ayarlarla uyum için değişmedi, kullanıcıya görünmez.
- Puan: Glicko-2 (`src/shared/rating/glicko2.ts`), bot RD = 60.
- Sesler WebAudio ile kodda üretiliyor (dosya/lisans yok): `lib/soundSynth.ts` modal sentez (gürültü darbesi + ahşap rezonatörler),
  her hamle türü ve mat için ayrı ses, zil/nota yok (Emir); `e2e/sounds.spec.ts` OfflineAudioContext ile seviye/süre denetler.
- **Dil (2026-12-09, Store için):** Arayüz TR/EN/DE. `tr.ts` kaynak; `en.ts` ve `de.ts` `Record<TKey,string>` (tip + `tests/i18n.test.ts`
  eksiksizliği ve yer tutucu eşliğini zorlar). İlk açılışta sistem dili seçilir, desteklenmiyorsa İngilizce.
  İçerik (dersler, kurslar, paketler, sözlük, oyun sonları, rozetler, örnek oyunlar) veri dosyalarında Türkçe kalır;
  çeviriler `src/shared/i18n/content/{en,de}/*.ts` kataloglarında Türkçe metnin FNV-1a özetiyle (`contentKey`) tutulur.
  `en.ts`/`de.ts` parça dosyalarını birleştirir. Ekranda `useLocalized(obj)` (nesne/dizi), `tc(text)` (tek metin; repertuvar adı,
  hamle yorumu) kullanılır; kullanıcı verisi DB'de Türkçe kaynak olarak kalır, görüntüde çevrilir. Türkçe içerik değişirse
  `npx tsx scripts/i18n-content.mts` eksikleri sayar (`--missing en` listeler); test de yakalar.
  Almanca: "du", "{n} %"; satranç terimleri TR Şah/Vezir/Kale/Fil/At/Piyon, DE König/Dame/Turm/Läufer/Springer/Bauer.
  Metin içindeki SAN dile göre (TR Af3, EN Nf3, DE Sf3). Hamle listeleri `fmtSan`/`useFmtSan` (`lib/notation.ts`, saf hali
  `src/shared/notation.ts`) ile ayara göre harf ya da simge (♘f3). Bulmaca temalarının Almancası `features/puzzles/themesDe.ts`.
  Açılış veritabanı adları (ECO) İngilizce kalır.
- Game Review (`src/shared/review.ts`): beyaz bakış açısı değerlendirmeler → oynayanın kazanma yüzdesi kaybı.
  Eşikler `THRESHOLDS`; Parlak = SEE ile fedâ + en iyi hamle; Harika = tek iyi hamle (2. satırla fark ≥ 10).
  İnceleme ayrı motor örneğinde (`getReviewEngine`), sırayla (`features/review/reviewQueue.ts`).
- Açılış verisi `src/shared/data/openings.json` (git'te, 645 KB) `npm run build:openings` ile üretilir.
- Repertuvar mantığı `src/shared/repertoire.ts` (satır = kökten yaprağa yol; SRS kartı satır başına, deste `rep:<id>`).
  Hazır paketler `src/shared/data/repertoirePacks.ts`: her satır 1. hamleden tam yazılır (iç içe varyant yok), testte doğrulanır.
- Açılış kütüphanesi: 77 kurs `src/shared/data/courses/` (grup başına bir dosya, `OpeningCourse`). `packById` kursları da bulur;
  "Öğren" kursu `packId` ile repertuvara ekler (zaten varsa onu kullanır) ve `?mode=learn`'e gider. `tests/openingCourses.test.ts`:
  yasallık, tek cevap, ≥2 satır, ≥8 yarım hamle ve ilk satırın `match` (açılış veritabanındaki İngilizce ad parçası) içeren
  bir pozisyondan geçmesi. Arama `searchCourses` (Türkçe harfler sadeleştirilir, hamle numaraları atılır).
- Göç v4: `repertoires`, genel `kv` (JSON deposu) ve `activity` (etkinlik günlüğü) tabloları; ana süreç kodu
  `src/main/extraStore.ts` (testli) + `src/main/extra.ts` (IPC). Renderer'dan yalnızca `rep:/lesson:/endgame:/tool:` desteleri yazılabilir.
- Dersler: biçim ve doğrulayıcı `src/shared/lessons.ts`, içerik `src/shared/data/lessons/level1-4.ts`. Adım türleri
  `info | play | mate | choice`. `play` adımında `free: true` = "en iyi hamle" iddiası yok; `free` olmayanlar
  `tests/lessonsEngine.test.ts` içinde gerçek motorla denetlenir (en iyiden en çok %8 kazanma yüzdesi kaybı).
  `mate` adımı kaba kuvvet aramayla (`canMateIn`) her doğru çözümü kabul eder (n ≤ 2). Sınav geçme eşiği %70.
- Oyun sonu alıştırmaları: karar mantığı `src/shared/endgame.ts` (`judgePosition` tahtadan, `judgeEval` beraberlik
  hedefinde motor skorundan). Her alıştırma `tests/endgame.test.ts` içinde motor–motor oynatılıp hedefe ulaştığı
  doğrulanır. Rakip ve ipucu `getAnalysisEngine()` (tam güç) kullanır.
- İstatistik: ana süreç yalnızca ham veri verir (`src/main/statsStore.ts` → `stats.raw()`); bütün hesap
  `src/shared/insights.ts` içinde saf fonksiyonlardır (renk/açılış/evre/süre, zayıf tema, seri, hedef, günlük plan,
  haftalık özet, rozetler). Yalnızca `mode='bot'` ve bitmiş oyunlar sayılır. Günlük hedef `kv: goal.daily`.
- Araçlar: mantık `src/shared/tools.ts`, veri `src/shared/data/modelGames.ts` ve `glossary.ts`, ekranlar
  `features/tools/`. Rekorlar `kv: tool:<id>`. Hamle tahmini: ustanın hamlesi 3 puan, motora göre kaybı
  ≤ %6 kazanma yüzdesi olan farklı hamle 1 puan. Odak modu `useFocus` (App kabuğu menüyü gizler).
- Görüş alıştırmaları (2026-12-10): "At kaç hamlede gider?" (`knightPath` BFS, `/tools/knight`, rekor `tool:vision-knight`) ve
  "Hangi taşlar saldırı altında?" (`attackedPieces` = chess.js `attackers`, pozisyonlar model oyunlardan, `/tools/attacked`).
  Model oyun notları `ModelGame.notes` (`ply` yarım hamle oynandıktan sonra gösterilir; EN/DE içerik kataloğunda `misc.ts`);
  notlu tam isabette tahmin ekranı Devam'a kadar bekler. Testler `tests/drills.test.ts`.
- Akıllı Koç (`src/shared/coach.ts`, saf + `tests/coach.test.ts`): incelemedeki hatalı hamleye kurallarla koç yorumu
  (çatal/açmaz/şiş, saldırı altına giden ya da savunucusu çekilen taş, f7/f2, arka sıra matı, kaçırılan mat/çatal/alma,
  erken vezir, rok hakkı). Girdi: önceki FEN + `MoveReview` + rakibin cevabı (= sonraki hamlenin `bestPv`'si); incelemede
  saklanmaz, ekranda hesaplanır. Ana sayfa `CoachCard` son 5 incelenmiş oyundan `coachFocus` ile konu seçer → tema bulmacası
  oturumu `/puzzles/train?theme=&session=N&lesson=` (TrainScreen ilerleme + bitiş paneli). Ders sonu köprüsü `LESSON_PUZZLE_THEME`
  (her ders için tanımlı olmalı, test). Açılış tuzakları: kurs grubu `traps` (`courses/traps.ts`), `tests/trapsEngine.test.ts`
  rakibin `?` hatasından sonra öğrencinin hamlelerini Stockfish ile denetler.
- 1.3.3 kararlılık (2026-12-13; sunucu tarafı migration `20261213000001_live_stability.sql`, üretimde 2026-12-14'te uygulandı, ayrıntı `docs/ONLINE.md`):
  oyun sonucu + iki puan `live_finish(...)` SQL işleminde tek seferde (Glicko-1 SQL'de de var; `_shared/glicko1.ts` değişirse ikisi birlikte,
  `tests/stability133.test.ts` sabitleri denetler). `games.revision` her güncellemede artar; istemci `isNewer`/`keepNewer` (`@shared/liveView`) ile
  gecikmiş cevabı yok sayar. Sunucu temizliği pg_cron `live_expire()` her dakika (kurallar `expirePatch` ile aynı) + `cleanup_guests()` her gece
  (`20261213000101_stability.sql`; 7 gün kullanılmayan misafir, 30 günlük misafir oyunları). Uygulanmış migration dosyaları değiştirilmez. Her ekranda "Maça dön" şeridi (`ResumeBanner`), hamle bağlantı
  hatasında yeniden gönderilir. Web: yakınlaştırma yalnızca tahtada kapalı (`src/web/noZoom.ts`), misafire dereceli seçeneği yok
  (`store/cloudUser.ts`). Ekranlar `lazyNamed` ile ihtiyaçla yüklenir (App.tsx; ana sayfa da), EN/DE içerik katalogları dil seçilince
  (`loadContentCatalog`; testte önce yükle). Web ana JS 2,17 MB → ~0,8 MB. Yerel Postgres ile göç denemesi: `docs/ONLINE.md`.
- 1.4.0 oyuncu tutma (2026-12-13): **Günlük görevler** `src/shared/quests.ts` (saf, `tests/quests.test.ts`): her gün bulmaca/oyun/çalışma
  yuvasından birer görev, tarihten FNV ile kararlı seçim; ilerleme `StatsRaw.days` + o günün bot oyunlarından (kv gerekmez, geçmiş günler de
  hesaplanır → `questSummary` tam gün/seri). Ana sayfa `QuestsCard`; rozetler `quests-1/7/streak-5` vb. (`insights.ts` BADGES, EN/DE `misc.ts`).
  **Puan grafiği** çevrimiçi profilde: bitmiş dereceli oyunlardan türetilir (`white_rating` = oyun başı, `+ white_delta`), göç yok; grafik `RatingChart`.
  **Haftalık lig** `supabase/functions/_shared/leagues.ts` (`@shared/leagues`) + migration `20261213000103_leagues.sql` (aynı kurallar SQL'de
  `league_rollover`; değişirse ikisi birlikte; pg_cron Pazar 21:05 UTC, ayrıca `league_standings` kapanmamış eski haftayı kendisi kapatır).
  **Arkadaş durumu**: lobi Presence yükü `{ at, game }` (oynadığım aktif oyun, `decorate` içinde izlenir) + `presence_seen` tablosu (yalnızca
  `friends_seen()` ile arkadaşlara; `touch_seen()` en çok dakikada bir). **Profil görünümü** `_shared/profileStyle.ts`: hazır avatar rengi + unvan,
  serbest metin yok; SQL check kısıtlarıyla aynı liste (`tests/profileStyle.test.ts`); sunucuda sütun yoksa istemci eski sorguya düşer.
  Yeni tahta renkleri `sand/mint/midnight/coral`. Metinler `i18n/parts/retention.ts`, stiller `styles/retention.css`. E2E: `e2e/retention.spec.ts`
  (web + sahte Supabase), `e2e/quests.spec.ts` (masaüstü).
- 1.5.0 Koç (2026-12-13): "Koça sor" (`src/shared/coachAsk.ts`, inceleme ekranında `AskCoach`): en iyi hamle ile oynanan hamle
  ilkelere göre karşılaştırılır (mat/tek hamlede mat tehdidi, alma, tehdit, savunma, gelişim, merkez, rok, şah güvenliği, taş etkinliği,
  satır sonu malzeme); metinler `ask.*`. Hata profili `src/shared/mistakes.ts` (son 20 incelenmiş oyun, kategori = koç konusu + `calc` +
  `positional`, eğilim yeni/eski yarı). Haftalık program `src/shared/studyPlan.ts` (Pzt–Paz, `kv: plan.week.<pazartesi>`, hafta içinde
  sabit; 5'ten az oyunla kurulan plan yeni incelemeyle yenilenir). Ekran `/coach` (Koçum) + ana sayfada "Bugünün çalışması".
  Otomatik bulmaca: inceleme bitince (`autoMyPuzzles`, varsayılan açık); çözüm tek olmalı (`MoveReview.gap` ≥ 8 ya da 2. satır neredeyse eşit
  → `alts`). `userColorOf` kayıttaki rengi önce kullanır (çevrimiçi oyunlar da sayılır). Metinler `i18n/parts/coach150.ts`, stil `styles/coach150.css`.
- Arena turnuvaları (1.5.0): ayrıntı `docs/ONLINE.md`; kurallar `supabase/functions/_shared/tournament.ts`.
- Bulmacada `theme` modu derecelidir (puan geçmişine yazar); testte buna dikkat.
- Görünüm (Faz 4, 2026-12-09): ana renk mor `#6D28D9` (`styles/pro.css` değişkenleri; koyu temada metin için `--accent-text`,
  doğru/kazanç anlamı için `--success` yeşil), yazı tipi Inter (`@fontsource-variable/inter`, OFL, pakete gömülü).
  Varsayılan tahta `pawnup` (leylak/mor), varsayılan taş seti `pawnup` (özgün geometrik çizim). Başka bir sitenin
  renklerini kullanma (eski `green` teması Chess.com renklerine çok benziyordu, değiştirildi).
- Taş setleri (`lib/pieceSets.ts`): `pawnup` (özgün, varsayılan, 2026-12-11: kalın kontur + konturu izleyen iç gölge, viewBox 100),
  `merida` (GPL-2.0+) ve `celtic` (MIT, Maurizio Monge) SVG dosyaları `assets/pieces/<set>/` (Lichess'ten, `import.meta.glob ?raw`),
  `cburnett` (chessground CSS'inden), `wood` (aynı SVG'lerin renkleri değiştirilmiş), `simple` (ilk PawnUp seti), `glyph` (Unicode simge),
  `letter` (dile göre: TR Ş V K F A P, EN K Q R B N P, DE K D T L S B). Yeni set = `SETS`'e "rol.renk → url(...)" eşlemesi + `PIECE_SETS` +
  `pieces.<id>` metni + (dış kaynaklıysa) `LICENSES/assets.json` ve `npm run licenses`. Lichess'teki setlerin çoğu CC BY-NC-SA (ticari değil)
  → Store'da kullanılamaz; lisansı `lila/COPYING.md`'den denetle. Chess.com "Neo" taşları telifli, kopyalanmaz.
- Hamle onayı (`confirmMove`) yalnızca Oyna ekranında (bot / arkadaş): hamle `PlayScreen` içinde "bekleyen"
  olarak tutulur, depoya (`userMove`) ancak onaylanınca gider; açıkken ön hamle kapalıdır.
- Yedekleme: `src/main/backupStore.ts` (saf, testli) + `backup.ts` (IPC + pencereler). Yeni bir kullanıcı tablosu
  eklenirse `USER_TABLES` listesine de eklenmeli (silme sırası çocuk → ebeveyn). Geri yükleme/sıfırlamadan sonra
  renderer `location.reload()` yapar; bildirim `sessionStorage['hamle.notice']` ile taşınır.
  E2E'de dosya pencereleri `app.evaluate(({ dialog }) => …)` ile değiştirilir.
- Performans bütçeleri `e2e/perf.spec.ts` içinde. 1.3.3'ten beri rota bazlı bölme var (web'de ilk yük küçülsün diye).
- Ekran görüntüsü aracı: `SHOT_DIR=… SHOTS="ad=#/yol;ad2=#/yol2" npx playwright test e2e/screenshots.spec.ts` (SHOTS yoksa atlanır;
  `SHOT_SETTINGS='{"theme":"light"}'` ile ayar verilebilir; Git Bash'te `MSYS2_ENV_CONV_EXCL='*'` ekle, yoksa `#/yol` bozulur).
- Ön hamle (2026-12-11, Emir): bot ve çevrimiçi oyunda (ayar `premoves`, varsayılan açık). Çevrimiçide sıra rakipteyken ya da kendi hamlemiz
  sunucuda beklerken taşlar tutulabilir; chessground ön hamlesi sıra gelince `Board` içinde oynanır, yasadışıysa düşer. Sağ tık / boş kareye tık iptal.
  Tahta kilitlenince (oyun bitti, geçmişe bakılıyor) sıradaki ön hamle iptal edilir.
- Açılıştan oyun: `GameConfig.preMoves` (UCI) — oyun bu hamleler oynanmış başlar, PGN standart kalır.
- Kendi bulmacaların: `user_puzzles` tablosu + SRS destesi `mine`; ilk hamle rakibin hamlesidir (Lichess biçimi).
- Bulmacalar: `resources/data/puzzles.db` (salt okunur, git'e girmez) `npm run build:puzzles` ile Lichess
  CC0 dökümünden üretilir (ham dosya `resources/data/raw/`, ~311 MB). Ana süreç ayrı bir salt okunur
  bağlantıyla açar; kullanıcı verisi (denemeler, SRS kartları, rekorlar, günlük) `hamle.db` göç v2'de.
- Bulmaca iş mantığı `src/main/puzzleService.ts` (Electron'dan bağımsız, testli). Yalnızca bir bulmacanın
  ilk puanlı denemesi puanı değiştirir; ipucu/çözümü görmek kayıp sayılır. Yanlış → SRS kartı (SM-2,
  `src/shared/srs.ts`).

## Web sürümü (2026-12-09, Emir: "internetten de oynansın")
- Ayrıntı `docs/WEB.md`. Aynı arayüz + `src/main` veri kodu tarayıcıda: `src/web/` (sql.js uyarlayıcısı `better-sqlite3` yerine,
  IndexedDB'de profil veritabanları, Supabase istemcisi tarayıcıda). `vite.web.config.ts` → `out/web`, `pawnup.net/play/` altına.
- `src/main` içindeki veri kodu Electron/Node'a bağımlı olmamalı (web de onu kullanır); `node:fs` gerekiyorsa ayrı dosyaya.
- Motor adresi `document.baseURI`'ye göre (`engines.ts`), alt klasörde de çalışsın.
- Web e2e: `npm run test:e2e:web`; testlerde masaüstüne özgü adımlar `isWeb` ile ayrılır.
- Yayın: `pages-site` dalının `play/` klasörü; Emir onaylamadan canlı siteye konmaz.
- 2026-12-14 (Emir): web'de **her bölüm açık** (`lib/platform.ts` kip `'site'`, `WEB_PUBLIC`); yerel profil yok, giriş ekranı + misafir aynı.
  Eski "yalnızca oyun" kilidi `PAWNUP_WEB_MODE=locked` ile derlenebilir ama yayında değil.

## Komutlar
| Ne | Komut |
|---|---|
| Geliştirme (sıcak yenileme) | `npm run dev` |
| Derleme | `npm run build` |
| Tip kontrolü | `npm run typecheck` |
| Birim testler (Vitest, gerçek Stockfish dahil) | `npm test` |
| Çevrimdışı uçtan uca (Playwright `_electron`) | `npm run test:e2e` |
| Hepsi | `npm run test:all` |
| Bulmaca veritabanını üret (bir kez, ~6 dk) | `npm run build:puzzles` |
| Açılış verisini yeniden üret | `npm run build:openings` |
| Kurulum dosyası (`dist/PawnUp-Setup-<sürüm>.exe`) | `npm run dist` (önce `build:puzzles`) |
| Paketsiz klasör (hızlı deneme) | `npm run dist:dir` |
| Paketlenmiş uygulamada e2e (PowerShell) | `$env:HAMLE_E2E_EXE='dist/win-unpacked/PawnUp.exe'; npx playwright test` |

Node 26 taşınabilir kurulumda (`%LOCALAPPDATA%`); Git Bash'te PATH'e ekli olmalı.

## Tuzaklar
- npm 11 `allowScripts`: bağımlılık kurulum betikleri onaysız çalışmaz. Onaylılar
  `package.json` → `allowScripts`. Electron ikilisi `scripts/postinstall.mjs` ile iner
  (`node_modules/electron/path.txt` yoksa).
- Windows Defender `node_modules/electron/dist/ffmpeg.dll` dosyasını karantinaya alabiliyor.
  Eksikse: `node node_modules/electron/install.js` (önce `dist/` ve `path.txt`'yi sil).
- better-sqlite3: aynı bağlantıda `.iterate()` sürerken yazma yapılamaz ("connection is busy").
- Playwright seçicilerinde `+` içeren test kimlikleri tırnaklanmalı: `[data-testid="tc-5+0"]`.
- Vitest yapılandırması `vitest.config.mts` (ESM); `.ts` uzantısı uyarı veriyor.
- Kök klasördeki `C:\Users\emirk\Desktop\cladue\CLAUDE.md` başka bir projeye (GTA modu) ait;
  bu projeyle ilgisi yok.

## Kod stili
- TypeScript `strict`; renderer'da `@/…`, ortak kodda `@shared/…` takma adları.
- Ağır iş UI iş parçacığında yapılmaz: motor Worker'da, DB ana süreçte (IPC).
- Kullanıcıya görünen her metin `src/renderer/src/i18n/tr.ts` anahtarıdır; `en.ts` ve `de.ts` aynı
  anahtarları içermek zorunda (tip ve test bunu zorlar). İçerik metinleri için yukarıdaki katalog.
- Yorumlar Türkçe; tanımlayıcılar İngilizce.
- Test kimlikleri `data-testid`; e2e testleri bunlara dayanır.
- Satranç bilgisi içeren her içerik (kitap satırları, repertuvar, drill) chess.js ile
  test içinde doğrulanır.

## İlerleme
- [x] **Aşama 1 — İskelet + Oyna** (2026-12-08): kabuk, i18n, tahta, Stockfish worker,
  15 kişilikli bot + ELO kalibrasyonu, süre kontrolleri, Glicko-2, PGN, arkadaşla oyun,
  FEN'den başlatma, ayarlar. 65 birim testi + 6 çevrimdışı e2e testi geçiyor.
- [x] **Aşama 2 — Bulmacalar** (2026-12-08): ~220 bin Lichess bulmacası, dereceli (Glicko-2), tema/açılış,
  Rush 3/5, Survival, günlük, tekrar kutusu (SM-2), kademeli ipucu, açıklama.
- [x] **Aşama 3 — Game Review + kütüphane** (2026-12-08): arka plan incelemesi, sınıflandırma + isabet,
  grafik, kendini test et, hatalardan bulmaca, analiz tahtası (varyant ağacı), PGN kütüphanesi, açılış tespiti.
- [x] **Aşama 4 — Açılış eğitmeni** (2026-12-08): ECO gezgini, 4 hazır paket, repertuvar düzenleyici,
  ezber/tekrar (SM-2)/quiz, açılıştan botla oynama, hata raporu.
- [x] **Aşama 5 — Dersler + oyun sonu** (2026-12-08): 20 özgün ders (4 seviye), mini sınav, rozetler,
  rehberli yol + kütüphane; 10 oyun sonu alıştırması (Stockfish'e karşı kazan / berabere tut).
- [x] **Aşama 6 — İstatistik + ek araçlar** (2026-12-08): istatistik ekranı, günlük plan/hedef/seri, 20 rozet,
  haftalık özet; koordinat, görüş/hesap, hamle tahmini (8 klasik oyun), sözlük, tahta editörü, odak modu.
  208 birim + 44 e2e testi geçiyor.
- [x] **Aşama 7 — Cila + paketleme** (2026-12-08): açık tema gözden geçirildi, 6 tahta rengi, 4 taş seti,
  hamle onayı, yedekle / geri yükle / sıfırla (+ otomatik güvenlik kopyası), performans bütçe testi, sürüm 1.0.0
  kurulum dosyası.
- [x] **1.1.0** (2026-12-08): açılış kütüphanesi (77 açılış), arama + renk/grup süzgeci, "Öğren" düğmesi.

## Microsoft Store (2026-12-09)
- Store paketi: `npm run dist:store` → `dist/PawnUp-Store-<sürüm>.appx` (electron-builder `appx`, imzasız; Store imzalar).
  `scripts/dist-store.mjs` kurulu Windows SDK'nın makeappx'ini kullanır (`ELECTRON_BUILDER_WINDOWS_KITS_PATH`), çünkü
  electron-builder'ın indirdiği makeappx bu makinede "yan yana yapılandırma" hatası veriyor.
- `electron-builder.yml` → `appx:` alanlarındaki `DOLDUR` yer tutucularını Emir Partner Center'dan dolduracak; rehber `store/`.
  Yetenekler `runFullTrust` + `internetClient` (isteğe bağlı PawnUp hesabı / çevrimiçi oyun için).
- Uygulama adı PawnUp (2026-12-09; eski adı Hamle). `appId net.pawnup.app`, `APP_META.name`; eski `%APPDATA%\Hamle` verisi ilk
  açılışta kopyalanır (`src/main/legacyData.ts`). İç adlar (`hamle.db`, `app://hamle`, `HAMLE_*` ortam değişkenleri) uyum için aynı kaldı.
- pawnup.net: GitHub Pages, `pages-site` dalı (`index.html`, `privacy/index.html`, `CNAME`). Gizlilik metninin kaynağı
  `store/privacy-policy.html`; değişince iki dosya birlikte güncellenir.
- Store sürümünde (`process.windowsStore`) otomatik güncelleyici kapalı; `AppInfo.store` / `AppInfo.updates`.
- Lisanslar: `npm run licenses` → `LICENSES/THIRD-PARTY.txt` + `src/shared/data/thirdParty.json` (Hakkında ekranı `/about`).
  npm dışı varlıklar `LICENSES/assets.json`. `tests/licenses.test.ts` güncelliği denetler.
- Logo/simgeler: `npm run icons` (`scripts/make-icons.mjs`) → `build/icon.{svg,png,ico}`, `build/appx/*`, `src/renderer/src/assets/logo.ts`.
  Logo: düz mor (#6D28D9) zemin + özgün beyaz şah silüeti.
- Profiller (Emir'in kararı, 2026-12-09: şimdilik yalnızca yerel; Microsoft hesabıyla giriş sonra): `docs/DATA-LAYER.md`.
  `userData/profiles.json` + `profiles/<id>/hamle.db`; eski tek `hamle.db` ilk açılışta ilk profile taşınır.
  Şifre scrypt + tuz. Misafir = bellek içi DB. IPC uçları `live()` vekilleriyle açık profile gider; profil değişince
  renderer `reloadApp()` yapar (`leaveProfile` önce ekranı kapatır). E2E: `launchApp()` varsayılan `HAMLE_AUTO_PROFILE=Oyuncu`
  ile giriş ekranını atlar; `launchApp({ profile: null })` giriş ekranıyla açar.
- Dil ve tema "son kullanılan" olarak `profiles.json → prefs`'te de tutulur (giriş ekranı ve yeni profil bununla açılır).

## Çevrimiçi (Supabase, 2026-12-09)
- Emir'in kararı: çevrimiçi Supabase üzerinde; oyun yalnızca masaüstü uygulamasından (web istemcisi yok). Ayrıntı `docs/ONLINE.md`.
- Supabase istemcisi **yalnızca ana süreçte** (`src/main/cloud/`); renderer `api().cloud` (IPC `cloud:*`) kullanır ve
  ağ bekçisi renderer'da her dış isteği engellemeye devam eder. Ana süreç `guardedFetch` ile yalnızca proje adresine gider.
- Oturum profil başına `profiles/<id>/cloud-session.bin` (safeStorage). Misafirde çevrimiçi yok. `HAMLE_FORCE_OFFLINE=1` → kapalı.
- Uygulamada yalnızca publishable anahtar; service_role asla. Şema `supabase/migrations/`, kurulum `supabase/README.md`.
- Kayıt/şifre sıfırlama e-postaya giden 6 haneli kodla (OTP), bağlantı yok.
- Canlı oyun: kurallar `supabase/functions/_shared/liveGame.ts` (uygulama `@shared/liveGame` ile aynı dosyayı kullanır),
  tek yazar `supabase/functions/live-game` Edge Function; koşullu yazım `ply` ile. Ekran `/online/game/:id`.
  Deno denetimi: `deno check --config supabase/functions/live-game/deno.json supabase/functions/live-game/index.ts`.
- Eşleşme: `match_seek` SQL fonksiyonu (migration 3, danışma kilidi) + `live-game` `op: seek/unseek`; uygulama 2 sn'de bir sorar.
  Dereceli puan fonksiyonda (`settleRatings`). Çevrimiçi puan chess.com gibi (Emir, 2026-12-09): Glicko-1 `supabase/functions/_shared/glicko1.ts`, türler Bullet/Blitz/Rapid
  (tahmini süre = başlangıç + 40 × artış; <3 dk, <10 dk), başlangıç kayıtta seçilen seviyeden (400/800/1200/1600, migration 4 tetikleyicisi),
  yeni türün ilk puanı en yakın oynanmış türden. Misafir (Supabase anonim, yalnızca web) oyunları puansız, puan satırı yok (`profiles.is_guest`).
  Yerel bot/bulmaca puanı Glicko-2 (`src/shared/rating/glicko2.ts`) olarak kaldı.
  Ekranlar: `/online/watch` (izleme), `/online/player/:id` (profil); oyuncu olmayan `/online/game/:id`'yi izleyici kipinde görür.
- Çevrimiçi oyun kalitesi (2026-12-10, migration `20261210000003_online_quality.sql`): kurallar `supabase/functions/_shared/community.ts`
  (`@shared/community`). Hazır sohbet = `games.chat` (yalnızca mesaj kimlikleri, serbest yazı yok; `live-game` `op: chat`, hız/adet sınırı,
  oyun bitince 3 dk açık; ayar `quickChat`). Bildir = `reports` (RLS: yalnızca kendi oyunundaki rakip, oyun başına bir kez; okuma yalnızca panelden).
  Geri bildirim = `feedback` (hesapsız da; saatlik sınır tetikleyicisi). Bulut yedeği = `cloud_backups` (yerel yedek JSON'u gzip+base64, hesap başına
  tek, misafir yok; `src/main/cloud/cloudBackup.ts` hem masaüstü hem web; geri yüklemeden önce yerel güvenlik kopyası; ayar `cloudAutoBackup`).
  E2E sahte sunucusu `online.spec.ts` içinde; telefon önizlemesi aynı dosyada (`PREVIEW_WEB`, `PREVIEW_DIR`, `PAWNUP_FAKE_PORT`).
- Büyüme (2026-12-10, migration 5, `docs/ONLINE.md`): rövanş (`games.rematch_offer/rematch_id`), arkadaşlar (`friendships` + security definer
  RPC'ler, Presence `lobby`), arkadaşa meydan okuma (`challenged_id`), liderlik (`leaderboard()` SQL), paylaşılan oyun bağlantısı
  (web'de girişsiz izleme). Saf kurallar `supabase/functions/_shared/social.ts`. Web'de tadımlık (günün bulmacası, günde 1 inceleme) ve PWA: `docs/WEB.md`.
