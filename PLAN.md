# Hamle — Geliştirme Planı

Hamle; kurulduktan sonra internet, hesap veya API gerektirmeden çalışan bir satranç
eğitim ve oyun uygulamasıdır. Hedef kullanıcı: başlangıç-orta seviyede, hem beyaz hem
siyahla gelişmek isteyen bir öğrenci. Arayüz koyu tema, yeşil tahta, sol menü ve kart
düzeniyle tanıdık bir satranç sitesi hissi verir; ancak başka bir markanın adı, logosu,
görseli veya içeriği kullanılmaz. Ad ve logo özgündür ("Hamle", piyon + ileri ok).

## 1. Teknik kararlar

| Konu | Karar | Not |
|---|---|---|
| Kabuk | Electron 44.12.1 (sabit) + electron-vite 6 (Vite 8) | main / preload / renderer tek yapılandırmada. Electron 45.6.1, Windows 11 build 26300 üzerinde her renderer sürecini başlangıçta çökertiyor (0x80000003); 44 ve 38 sorunsuz. 45.x düzelince yeniden denenecek. |
| Arayüz | React 19 + TypeScript 5.9, react-router (HashRouter), zustand | |
| Kurallar | chess.js 1.x | hamle üretimi, FEN/PGN, oyun sonu tespiti |
| Tahta | chessground 9 (Lichess'in tahtası, GPL-3) | sürükle-bırak, tıkla-tıkla, animasyon, son hamle, yasal nokta, sağ tık ok/kare |
| Motor | Stockfish 19 "lite-single" WASM, Web Worker, UCI | npm `stockfish` paketinden kurulumda kopyalanır, uygulamaya gömülür |
| Veri | better-sqlite3 (main süreç) | kullanıcı verisi `userData/hamle.db`; bulmacalar ayrı, salt okunur `puzzles.db` |
| Dil | Kendi küçük i18n katmanı (TR varsayılan, EN) | sözlükler tipli; EN, TR'nin tüm anahtarlarını içermek zorunda |
| Ses | WebAudio ile kodla üretilen sesler | dosya/lisans gerekmez |
| Test | Vitest (birim), Playwright `_electron` (çevrimdışı uçtan uca) | |
| Paket | electron-builder: Windows → NSIS `.exe`, macOS → `.dmg`, Linux → AppImage | geliştirme makinesi Windows 11 → varsayılan çıktı `.exe` |

Güvenlik/çevrimdışı: renderer `app://` özel protokolünden yüklenir (Worker + WASM için),
`contextIsolation` açık, `nodeIntegration` kapalı, katı CSP. Main süreç tüm `http(s)/ws(s)`
isteklerini engeller ve sayar (geliştirme sunucusu hariç); çevrimdışı test bu sayacın 0
olduğunu ve ağ kapalıyken bütün ekranların açıldığını doğrular.

## 2. Klasör yapısı

```
hamle/
├─ PLAN.md, CLAUDE.md, README.md, CONTENT_TODO.md
├─ LICENSES/                 üçüncü taraf lisans metinleri (Stockfish, chessground, taşlar, Lichess verisi…)
├─ build/                    uygulama simgesi (icon.png / icon.ico)
├─ scripts/                  geliştirme zamanı betikleri
│  ├─ copy-engine.mjs        Stockfish WASM'ı node_modules'tan renderer/public/engine'e kopyalar
│  ├─ build-puzzles.mjs      (Aşama 2) Lichess CSV → dengeli örneklem → puzzles.db
│  └─ build-openings.mjs     (Aşama 4) chess-openings TSV → openings tablosu
├─ content/                  kod gerektirmeyen içerik (JSON / Markdown / PGN)
│  ├─ lessons/               dersler (seviye/konu)
│  ├─ repertoires/           öğretici repertuvar paketleri (+ PGN)
│  ├─ endgames/              drill pozisyonları
│  ├─ games/                 kamu malı klasik oyunlar (PGN)
│  └─ glossary.json          TR-EN terim sözlüğü
├─ resources/data/           paketlenen veri (puzzles.db) — extraResources
├─ src/
│  ├─ main/                  Electron ana süreç: pencere, app:// protokolü, ağ bekçisi, DB, IPC
│  ├─ preload/               contextBridge ile güvenli `window.hamle` API'si
│  ├─ shared/                main ve renderer'ın ortak kullandığı saf TS (tipler, Glicko-2, SRS)
│  └─ renderer/
│     ├─ index.html
│     ├─ public/engine/      stockfish.js + stockfish.wasm (kopyalanır, git'e girmez)
│     └─ src/
│        ├─ app/             yönlendirme, kabuk (sol menü), sayfa düzeni
│        ├─ components/      Board, EvalBar, Clock, MoveList, PlayerBar, Modal…
│        ├─ engine/          UCI sarmalayıcı, bot kalibrasyonu, kişilikler, açılış kitabı
│        ├─ chess/           saat, süre kontrolleri, PGN yardımcıları, oyun sonu kuralları
│        ├─ features/        play/, puzzles/, review/, openings/, lessons/, endgames/, insights/, tools/
│        ├─ i18n/            tr.ts, en.ts, sağlayıcı
│        ├─ lib/             ses, IPC istemcisi, yardımcılar
│        ├─ store/           ayarlar ve oyun durumu (zustand)
│        └─ styles/          tema değişkenleri, tahta renkleri
├─ tests/                    Vitest birim testleri
└─ e2e/                      Playwright Electron testleri (çevrimdışı kontrol)
```

## 3. Veri şeması

### 3.1 Kullanıcı verisi — `userData/hamle.db` (yazılabilir)

| Tablo | Alanlar | Aşama |
|---|---|---|
| `meta` | key PK, value | 1 (şema sürümü) |
| `settings` | key PK, value (JSON) | 1 |
| `ratings` | kind PK (`game`/`puzzle`), rating, rd, vol, count, updated_at | 1 |
| `rating_history` | id, kind, rating, rd, delta, ref_id, created_at | 1 |
| `games` | id, created_at, mode (`bot`/`friend`), rated, white, black, user_color, bot_id, bot_elo, time_control, start_fen, result, termination, plies, pgn, eco, opening, tags (JSON), review (JSON) | 1 (review: 3) |
| `puzzle_attempts` | id, puzzle_id, mode, success, time_ms, hints, rating_before, rating_after, created_at | 2 |
| `srs_cards` | id, deck (`puzzle`/`opening`/`mistake`), ref, payload JSON, ease, interval_days, reps, lapses, due_at, last_at — UNIQUE(deck, ref) | 2, 4 |
| `repertoires` | id, name, color, source (`builtin`/`user`), pgn, notes, created_at, updated_at | 4 |
| `lesson_progress` | lesson_id PK, status, score, completed_at, data JSON | 5 |
| `drill_progress` | drill_id PK, attempts, successes, best, last_at | 5 |
| `custom_puzzles` | id, game_id, fen, moves, themes, created_at ("ne yapardın" günlüğü) | 3 |
| `badges` | id PK, earned_at | 6 |
| `daily_log` | date PK, puzzles, games, lessons, drills, reviews, minutes, goal_met | 6 |

Şema `meta.schema_version` ile sürümlenir; her aşama yeni tabloları sıralı göçlerle (migration) ekler.
Yedekleme: tüm tablolar tek JSON dosyasına dökülür / geri yüklenir (Aşama 7).

### 3.2 Bulmaca veritabanı — `resources/data/puzzles.db` (salt okunur, uygulamayla gelir)

- `puzzles(id PK, fen, moves, rating, rd, popularity, plays, themes, opening_tags)`
- `puzzle_themes(theme, rating, puzzle_id)` PK(theme, rating, puzzle_id) — tema + puan aralığı sorguları için
- `openings(eco, name, pgn, uci, epd)` — chess-openings verisi (Aşama 4)

Örneklem (Aşama 2, `scripts/build-puzzles.mjs`): Lichess CSV'sinden popülerlik ≥ 75, oynanma ≥ 50,
RD ≤ 90 olanlar; 27 puan kovası (400…3000+) eşit kotalı, her kova × tema için en az 150 bulmaca
(nadir temalar için). Seçim bulmaca kimliğinin karmasıyla yapılır (tekrar üretilebilir); hedef 220.000.
Tüm seçilen bulmacaların hamleleri chess.js ile doğrulanır.

### 3.3 İçerik dosyaları (kod yazmadan genişletilebilir)

- Ders (gerçekleşen: TypeScript verisi `src/shared/data/lessons/level<n>.ts`, biçim `src/shared/lessons.ts`). İlk tasarım: `content/lessons/<seviye>/<id>.json` → `{ id, level, topic, title, intro(md), steps:[{text, fen, arrows, highlights}], exercises:[{fen, solution:[uci], prompt}], quiz:[{fen|question, choices|solution}] }`
- Repertuvar: `content/repertoires/<id>.json` (+ `.pgn`) → `{ id, color, name, ideas, plans, mistakes, lines: PGN, modelGames:[pgn] }`
- Drill: `content/endgames/drills.json` → `{ id, title, fen, goal: "win"|"draw", text, hints[] }`
- Tüm hamle dizileri bir testte `chess.js` ile doğrulanır (yasal olmayan hat = kırmızı test).

## 4. Ekranlar

| Yol | Ekran | Aşama |
|---|---|---|
| `/` | Ana sayfa: puanlar, hızlı başlat kartları, günlük plan | 1 (plan: 6) |
| `/play` | Oyun kurulumu: bot (ELO kaydırıcı / kişilikli botlar), arkadaş, FEN'den başlat | 1 |
| `/play/game` | Oyun ekranı: tahta, saatler, hamle listesi, değerlendirme çubuğu, ipucu, geri al, teslim, beraberlik | 1 |
| `/puzzles/*` | Dereceli, tema, Rush 3/5, Survival, günlük, tekrar kutusu | 2 |
| `/review/:id`, `/analysis` | Game Review, serbest analiz tahtası | 3 |
| `/library` | PGN kütüphanesi | 3 |
| `/openings/*` | Gezgin, repertuvarlar, ezber/quiz/SRS, botla devam | 4 |
| `/lessons/*` | Kütüphane + rehberli yol, ders oynatıcı, sınav | 5 |
| `/endgames/*` | Drill listesi ve drill oyunu | 5 |
| `/insights` | İstatistik, zayıf yönler, günlük plan, rozetler | 6 |
| `/tools/*` | Koordinat, görüş/hesap, model oyun tahmini, sözlük, tahta editörü, odak modu | 6 |
| `/settings` | Dil, tema, tahta/taş, ses, hamle tercihleri, yedekleme | 1 (temel), 7 (tam) |

## 5. Motor mimarisi

- `UciEngine` (renderer): her örnek ayrı bir Web Worker. Komut kuyruğu, `uciok/readyok` el sıkışması,
  "son istek kazanır" arama iptali (stop → bestmove bekle → yeni arama), `info` satırı ayrıştırma (MultiPV, cp/mate).
- İki örnek: **oyun motoru** (bot hamleleri) ve **analiz motoru** (değerlendirme çubuğu, ipucu; Aşama 3'te Game Review).
- Bot gücü (`engine/calibration.ts`): ELO ≥ 1320 → `UCI_LimitStrength` + `UCI_Elo`;
  altında `Skill Level` + derinlik sınırı + süre sınırı + kontrollü hata (MultiPV adayları arasından
  sıcaklıklı softmax ve düşük ELO'da rastgele hamle). Tablo ve gerekçesi kod içinde açıklanır.
- Kişilikler (`engine/personalities.ts`): ELO + tarz ağırlıkları (şah/yeme/şaha yakınlık/geri çekilme…),
  evreye göre hata çarpanı, isteğe bağlı açılış kitabı.

## 6. Aşamalar

Her aşama çalışır durumda biter, testleri geçer ve git'e commit'lenir. Her aşama sonunda
CLAUDE.md'deki "İlerleme" bölümü ve bu plan güncellenir.

### Aşama 1 — İskelet + Oyna (tamamlandı)
- [x] electron-vite iskeleti, `app://` protokolü, ağ bekçisi, CSP, SQLite + göçler, IPC
- [x] Sol menülü kabuk, Türkçe/İngilizce i18n, koyu tema, özgün logo
- [x] chessground tahtası (sürükle-bırak, tıkla-tıkla, animasyon, son hamle, yasal noktalar, oklar, terfi seçici)
- [x] Stockfish WASM worker + UCI sarmalayıcı
- [x] ELO kalibrasyonu (400-3000) + 15 kişilikli bot
- [x] Süre kontrolleri (süresiz, 1+0 … 30+0, özel), saat, zaman aşımı kuralı
- [x] Renk seçimi, dereceli / antrenman modu, geri al, ipucu oku, değerlendirme çubuğu, teslim, beraberlik teklifi
- [x] Glicko-2 oyun puanı, oyun sonu penceresi, PGN kaydı (DB + dosyaya kaydet/kopyala)
- [x] Arkadaşla aynı bilgisayarda, FEN'den başlatma
- [x] Temel ayarlar (dil, tahta rengi, ses, koordinat, yasal nokta, animasyon, otomatik vezir)
- [x] Vitest: Glicko-2, saat, kalibrasyon, UCI ayrıştırma, açılış kitabı yasallığı, oyun sonu kuralları
- [x] Playwright: ağ kapalıyken uygulama açılıyor, bot hamle yapıyor, dış istek sayısı 0

### Aşama 2 — Bulmacalar (tamamlandı)
- [x] Lichess CSV indirme + zstd açma + dengeli örneklem → `puzzles.db` (`npm run build:puzzles`, tekrar üretilebilir)
- [x] Glicko-2 bulmaca puanı, puana uyarlanan seçim (kolay/normal/zor); tema + açılış filtresi
- [x] Puzzle Rush 3/5 dk, Survival (3 hata), günlük bulmaca (hafta içinde zorlaşan), tekrar kutusu (SM-2)
- [x] Kademeli ipucu (tema → taş → hamle), çözüm sonrası açıklama (çözüm satırı + tema açıklamaları)
- [x] Vitest: SM-2, çözüm kontrolü (alternatif mat), servis (puan, kutu, günlük, rekor), veri kalitesi
- [x] Playwright: tüm bulmaca modları çevrimdışı; çöz → puan, yanlış → kutu → tekrar, rush, günlük

### Aşama 3 — Game Review + PGN kütüphanesi (tamamlandı)
- [x] Arka planda tüm oyun analizi (sıra, ilerleme çubuğu, ekrandan çıkınca sürer; hızlı/normal/derin), ayrı motor örneği, MultiPV 2
- [x] Kazanma yüzdesi tabanlı sınıflandırma (Parlak, Harika, En iyi, Mükemmel, İyi, Kitap, Kusurlu, Hata, Kaçırılan fırsat, Büyük hata), Lichess tipi isabet formülü
- [x] Değerlendirme grafiği, kritik anlar, tahtada sınıf rozeti, en iyi devam oku, Türkçe hata nedeni (mat kaçtı, taş asıldı, malzeme kaybı…), evre özeti
- [x] "Kendini test et" (oyundaki hatalar bulmaca olarak), hatalardan otomatik bulmaca destesi (SM-2)
- [x] Serbest analiz tahtası (1-3 motor satırı, varyant ağacı, ana varyant yapma/silme, PGN/FEN yükleme, kaydetme)
- [x] PGN kütüphanesi (arama, kaynak/sonuç/inceleme/etiket filtresi, etiketler, çoklu PGN içe/dışa aktarma, kopya ayıklama)
- [x] Açılış adı/ECO tespiti (lichess-org/chess-openings, CC0, 3.865 satır; `npm run build:openings`)
- [x] Vitest: PGN ayrıştırıcı (varyant/yorum/NAG), varyant ağacı, sınıflandırma ve isabet, gerçek motorla inceleme, kütüphane sorguları
- [x] Playwright: PGN yapıştır → inceleme → kendini test et → kendi bulmacam → analiz tahtası

### Aşama 4 — Açılış eğitmeni (tamamlandı)
- [x] ECO gezgini: 3.865 adlandırılmış satırda hamle hamle gezinme, ad/ECO araması (Türkçe adlarla), repertuvara ekleme
- [x] 4 hazır paket (Beyaz: İtalyan, Londra · Siyah: Caro-Kann, Vezir Gambiti Reddi), özgün Türkçe açıklamalı
- [x] Kullanıcı repertuvarı: tahtada hamle ekleme/silme, hamle notları, ana varyant, PGN birleştirme ve dışa aktarma
- [x] Ezber (oklarla), Tekrar (satır başına SM-2 kartı, ipucu/hata kaliteyi düşürür), Quiz (10 rastgele pozisyon)
- [x] Açılıştan botla oynama (oyun standart başlangıç + hazır hamlelerle, puansız başlar)
- [x] Hata raporu: oyunlarda repertuvardan çıkılan hamle (ben / rakip), açılışa göre +/=/−, başarı ve isabet
- [x] Vitest: paket satırlarının yasallığı ve çelişkisizliği, sapma bulma, birleştirme, ek depo (göç v4)
- [x] Playwright: paket → ezber → tekrar → quiz → düzenleme → gezgin → botla oyna → rapor

### Aşama 5 — Dersler + oyun sonu alıştırmaları (tamamlandı)
- [x] 4 seviye × 5 = 20 özgün Türkçe ders (`src/shared/data/lessons/`): anlatım (ok/kare vurgulu), tahtada hamle
  alıştırması, "n hamlede mat" (her doğru çözüm kabul), çoktan seçmeli soru, mini sınav (geçme %70)
- [x] Rehberli yol (sıradaki ders, seviye ilerlemesi) ve kütüphane (arama + seviye filtresi), 4 seviye rozeti
- [x] İpucu, çözümü göster, yanlışta tahtayı geri alma; ilerleme `kv` deposunda (`lesson:<id>`), etkinlik günlüğü
- [x] 10 oyun sonu alıştırması (`src/shared/data/endgames.ts`): temel matlar, piyon sonları, Lucena, Philidor,
  yanlış fil, dış geçer piyon; hedef "Kazan" (mat / güvenli terfi) ya da "Berabere tut" (beraberlik / N hamle dayan)
- [x] Rakip tam güçte Stockfish; ipucu oku, baştan, en az hamle rekoru (`endgame:<id>`)
- [x] Vitest: ders doğrulayıcı (FEN, hamle, mat arama), gerçek motorla "en iyi hamle" denetimi, alıştırmaların
  motor–motor oynanışla hedefe ulaşması
- [x] Playwright: ders baştan sona, ipucu/yanlış hamle, sınavdan kalma ve tekrar, rozet, üç oyun sonu senaryosu

### Aşama 6 — İstatistik + ek araçlar (tamamlandı)
- [x] İstatistik ekranı: oyun/bulmaca puan grafiği (SVG), renge, açılışa, oyun evresine (inceleme isabeti) ve
  süre kontrolüne göre sonuçlar; en zayıf 3 bulmaca teması (en az 5 deneme) ve doğrudan çalışma bağlantısı
- [x] Otomatik günlük plan (günün bulmacası, vadesi gelen tekrarlar, zayıf tema, dereceli bulmaca, kendi
  hataların, açılış tekrarı, sıradaki ders, bot oyunu) — ana sayfada ve istatistikte
- [x] Ayarlanabilir günlük hedef (`kv: goal.daily`), seri (güncel / en iyi), 20 rozet, haftalık özet (önceki haftayla)
- [x] Tek sorguyla ham veri: `src/main/statsStore.ts` → `stats.raw()`; tüm hesap `src/shared/insights.ts` (saf, testli)
- [x] Araçlar: koordinat antrenörü (30 sn, iki yön), görüş/hesap (kare rengi, hamleleri kafanda oyna 2/4/6 yarım
  hamle), hamleyi tahmin et (8 kamu malı klasik oyun, farklı hamle motorla puanlanır), 61 terimlik sözlük (TR/EN),
  tahta editörü (FEN, rok hakları, geçerlilik denetimi → analiz / botla oyna), odak modu (Esc ile çıkış)
- [x] Vitest: istatistik hesapları, plan, seri, rozet, araç mantığı, model oyunların ve sözlüğün doğrulaması
- [x] Playwright: boş ve verili istatistik, hedef düzenleme, plan, tüm araçlar uçtan uca

### Aşama 7 — Cila + paketleme (tamamlandı)
- [x] Açık tema tüm ekranlarda gözden geçirildi; 6 tahta rengi (yeşil, kahverengi, mavi, gri, mor, gül)
- [x] 4 taş seti, hepsi kodda üretilir (dosya yok): Klasik (cburnett), Ahşap (cburnett'in boyanmış türevi),
  Simge (Unicode satranç simgeleri), Harf (Ş V K F A P pulları) — `src/renderer/src/lib/pieceSets.ts`
- [x] Animasyon hızı (kapalı / hızlı / normal / yavaş) ve hamle onayı (Onayla / Vazgeç, Enter / Esc)
- [x] Yedekle / geri yükle / sıfırla (`src/main/backupStore.ts` + `backup.ts`): tek JSON dosyası, doğrulama,
  tek işlemde geri yükleme, geri yükleme ve sıfırlamadan önce otomatik güvenlik kopyası (`userData/backups`, son 5)
- [x] Performans: ölçüm ve bütçe testi (`e2e/perf.spec.ts`): soğuk açılış ≈ 0,9 sn, ekran geçişi ≤ 0,3 sn;
  istatistik sorgusu 3.000 oyun + 30.000 denemeyle bütçe içinde (`tests/statsStore.test.ts`)
- [x] Kurulum dosyası (NSIS) ve paketlenmiş uygulamada uçtan uca testler; Türkçe README son hâli
- [x] Vitest: yedek gidiş-dönüş, bozuk/yeni sürüm yedeği, sıfırlama; Playwright: görünüm, hamle onayı, yedekleme

## 7. Lisanslar
- Stockfish: GPL-3.0 → uygulama dağıtılırsa GPL-3.0 olmalı (kişisel kullanımda sorun yok). `package.json` lisansı GPL-3.0-or-later.
- chessground: GPL-3.0. chess.js: BSD-2-Clause. cburnett taşları: GPL-2.0+ (Colin M.L. Burnett).
- Lichess bulmaca veritabanı ve chess-openings: CC0.
- Klasik oyunlar: yalnızca kamu malı oyunların hamle dizileri (hamle dizileri telife konu değildir; açıklamalar özgün yazılır).

## 8. Riskler
- **İçerik hacmi**: dersler/repertuvarlar çok büyük; çekirdek set yazılır, eksikler `CONTENT_TODO.md`'ye.
- **Bot ELO doğruluğu**: 1320 altı kalibrasyon sezgiseldir, insan verisiyle doğrulanmamıştır; tablo kodda belgelenir ve ayarlanabilir.
- **WASM hızı**: tek iş parçacıklı motor, masaüstü yerel ikiliden yavaştır; Game Review derinliği ayarlanabilir tutulur.
- **better-sqlite3**: yerel modül Electron ABI'sine göre derlenir (`electron-builder install-app-deps`).
