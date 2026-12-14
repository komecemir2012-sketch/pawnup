# PawnUp web sürümü (pawnup.net/play)

Masaüstü uygulamasının **aynı arayüzü ve aynı veri kodu**, tarayıcıda. Hesaplar, "Oyun bul" eşleştirmesi ve
puanlar masaüstüyle ortaktır (aynı Supabase projesi), yani web ve masaüstü oyuncuları birbiriyle eşleşir.

## Nasıl çalışıyor

| Masaüstü (Electron) | Web |
|---|---|
| `src/main/*` ana süreç + `src/preload` IPC | `src/web/api.ts` aynı servisleri doğrudan çağırır (`window.hamle`) |
| better-sqlite3, `userData/profiles/<id>/hamle.db` | sql.js (SQLite WASM) — `src/web/sqlite.ts` better-sqlite3 yerine geçer (Vite takma adı); dosya baytları IndexedDB'de (`db:<profil>`) |
| `profiles.json`, scrypt | `localStorage['pawnup.profiles']`, PBKDF2-SHA256 (WebCrypto) — `src/web/runtime.ts` |
| Supabase istemcisi ana süreçte, oturum DPAPI ile şifreli dosyada | Supabase istemcisi tarayıcıda (`src/web/cloud.ts`), oturum `localStorage['pawnup.cloud.<profil>.*']` |
| `resources/data/puzzles.db` (~220 bin) | `data/puzzles.db.gz` (30 bin, ~2,6 MB; ilk bulmaca isteğinde indirilir) |
| Dosya pencereleri | İndirme / dosya seçici |
| Otomatik güncelleme | Yok (site her yüklemede günceldir) |

- Göçler, repo, istatistik, yedek, bulmaca seçimi: `src/main/*` dosyaları **değişmeden** kullanılır.
- Yazmalar aynı görev içinde toplanıp hemen IndexedDB'ye kaydedilir (sekme kapanırken kayıp olmasın).
- Aynı tarayıcıda uygulama tek sekmede açık kalır (Web Locks); ikinci sekme "Burada aç" sorar.
- Dar ekranda (≤ 760 px) menü üst çubukta bir çekmece olur, tahta ile panel alt alta dizilir (`styles/pro.css` sonu).
  Masaüstü penceresi en az 1024 px olduğundan bu kurallar masaüstünü etkilemez.

## Her bölüm açık (Emir, 2026-12-14: "internette de tüm özellikleri aktif et")

Yayındaki web derlemesi (`__PAWNUP_WEB__ = 'site'`, varsayılan) masaüstündeki bütün bölümleri açar: bulmacalar, dersler,
açılışlar, oyun sonu, araçlar, analiz, kütüphane, istatistik, Koçum, oyun incelemesi (sınırsız). Yerel profil sistemi yine yok
(`HAS_PROFILES`, tek gizli profil), PawnUp hesabı giriş ekranı + misafir aynen; ilerleme tarayıcıda (IndexedDB) tutulur.
Bulmacalar 30 bin bulmacalık alt küme (`data/puzzles.db.gz`, ilk istekte iner). Telefon sekmeleri: Ana sayfa, Oyna, Bulmacalar,
Arkadaşlar, Menü. Hesapla girildiyse ana sayfa kullanıcı adıyla karşılar (`store/cloudUser.ts → name`).
Derleme kipleri: `PAWNUP_WEB_FULL=1` → `'full'` (testler: yerel profiller, giriş ekranı yok), `PAWNUP_WEB_MODE=locked` → aşağıdaki eski kilitli sürüm.

## Eski: yalnızca oyun (2026-12-09 – 12-14, `PAWNUP_WEB_MODE=locked`)

Yayındaki web sürümünde yalnızca **Oyna, Çevrimiçi, Ayarlar, Hakkında** açık; yerel profil sistemi yok (tarayıcı başına tek gizli profil, `HAS_PROFILES`), çevrimiçi için PawnUp hesabı aynen var (`lib/platform.ts → webAllows`).
Diğer bölümler menüde kilit simgesiyle durur ve açılınca "Bu bölüm PawnUp uygulamasında" ekranı + Microsoft Store
düğmesi gösterir (`features/web/AppOnly.tsx`, adres `APP_META.STORE_ID` → apps.microsoft.com/detail/9PMF2GCRSSBM).
Sebep: insanları uygulamayı indirmeye yönlendirmek; telefon uygulaması da gelecek. Testler bütün bölümleri denediği için
`npm run test:e2e:web` kilitsiz derler (`PAWNUP_WEB_FULL=1`).

## Tadımlık ve PWA (2026-12-10)

- Kilitli web'de de açık: **günün bulmacası** (`/puzzles/daily`, menüde "Günün bulmacası") ve **oyun incelemesi** günde 1 oyun
  (`/review/:id`, `features/web/taster.tsx`: hak `localStorage['pawnup.taster.review']`, aynı oyun gün içinde yeniden açılır).
  İkisinin altında "220 bin bulmaca, 77 açılış kursu… uygulamada" çağrısı (telefonda Store düğmesi yerine "telefon uygulaması yakında").
  Alt sayfalar (kendini test et, analiz, diğer bulmaca kipleri) kilitli kalır.
- **PWA:** `src/web/public/manifest.webmanifest`, `sw.js`, `icons/` (`npm run icons` üretir). Service worker yalnızca yayın
  derlemesinde kaydolur (`PAWNUP_WEB_FULL` değilken): sayfa önce ağdan, aynı adresteki dosyalar önce önbellekten, Supabase hiç
  önbelleğe alınmaz; her derlemede önbellek adı değişir. Telefonda Çevrimiçi ekranında "Ana ekrana ekle" kartı
  (Android: tarayıcının yükleme penceresi; iOS: Paylaş → Ana Ekrana Ekle anlatımı; "Daha sonra" kalıcı gizler).
- Önizleme / test: `PAWNUP_FAKE_PORT=54329 PAWNUP_SUPABASE_URL=http://127.0.0.1:54329 PAWNUP_SUPABASE_KEY=sb_publishable_test PAWNUP_WEB_FULL=0 npm run test:e2e:web -- e2e/social.spec.ts`
  (`SHOT_DIR=…` ile masaüstü + telefon ekran görüntüleri).

## Komutlar

| Ne | Komut |
|---|---|
| Web bulmaca alt kümesi (bir kez; önce `build:puzzles`) | `npm run build:web-puzzles` |
| Geliştirme sunucusu (http://localhost:5174) | `npm run dev:web` |
| Derleme → `out/web` | `npm run build:web` |
| Aynı e2e testleri tarayıcıda | `npm run test:e2e:web` (ek argümanlar Playwright'a gider) |

E2E web modunda `e2e/helpers.ts → launchWeb` kalıcı bir Chromium profili açar, `?autoProfile=<ad>` ile girer
ve sitenin kendi adresi dışındaki her isteği engeller. `app.evaluate` (Electron) gerektiren adımlar web'de
indirme/dosya seçiciyle yapılır; `online.spec.ts` yalnızca masaüstünde çalışır (sahte sunucu ana sürece bağlanır).

## Yayınlama (Emir'in onayıyla)

pawnup.net GitHub Pages ile `pages-site` dalından yayınlanıyor. Web sürümü bu dalın `play/` klasörüne konur:

1. `npm run build:web`
2. `out/web/*` → `pages-site` dalında `play/` (eski içerik silinerek)
3. `/privacy` ve kök sayfa aynen kalır; kök sayfada "Tarayıcıda oyna" bağlantısı.

Sunucu tarafı: `supabase/functions/live-game` tarayıcıdan çağrılabilmesi için CORS'a (yalnızca pawnup.net ve
localhost) açıktır. Bu değişiklik bir kez `npx.cmd supabase functions deploy live-game` ile yüklenmelidir; masaüstü
uygulamasını etkilemez. Auth / REST / Realtime için Supabase'de ek ayar gerekmez (OTP kodla doğrulama, bağlantı yok).
