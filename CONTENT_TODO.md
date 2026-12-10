# İçerik yapılacaklar listesi

Uygulamanın kodu hazır olsa bile bazı bölümler içerik ister. Bu dosya eksik içeriği ve
hangi biçimde ekleneceğini listeler. İçerik **kod yazmadan** eklenebilir: JSON, Markdown
ve PGN dosyalarını `content/` altına koymak yeterlidir (biçimler `PLAN.md` §3.3'te).

Kural: Yalnızca özgün veya açık lisanslı (CC0, kamu malı, GPL/CC-BY uyumlu) içerik.
Kitaplardan, ücretli kurslardan veya başka sitelerden metin/diyagram kopyalanmaz.
Her satranç satırı chess.js ile test içinde doğrulanır.

## Mevcut durum (sürüm 1.0.0)

| İçerik | Durum | Not |
|---|---|---|
| Bot açılış kitabı (28 ana satır + 10 gambit) | ✅ var | `src/renderer/src/engine/book.ts`, test ile doğrulanıyor |
| Bot kişilikleri (15 bot, TR/EN biyografi) | ✅ var | Kurgusal karakterler, `personalities.ts` |
| Taş seti | ✅ 4 set | Klasik (cburnett), Ahşap (türev), Simge, Harf — hepsi `lib/pieceSets.ts` içinde kodla üretilir |
| Sesler | ✅ kodla üretiliyor | İstenirse CC0 ses dosyalarıyla değiştirilebilir |
| Bulmacalar | ✅ ~220 bin (Lichess CC0) | `npm run build:puzzles`; ölçütler betiğin başında |
| Tema adları/açıklamaları | ✅ ~60 tema TR/EN | `features/puzzles/themes.ts`; listede olmayan tema adı otomatik üretilir |
| Açılış adları + ECO | ✅ 3.865 satır (CC0) | `npm run build:openings`; Türkçe adlar kelime sözlüğüyle kısmen çevriliyor (`src/shared/openings.ts`) |
| Hata açıklamaları (inceleme) | ✅ şablon metinler | `i18n/parts/review.ts`; daha zengin açıklamalar (plan, yapı) eklenebilir |

## Sonraki aşamalarda gelecek içerik

### Aşama 2 — Bulmacalar (tamam)
- [ ] İsteğe bağlı: bulmaca açılış adlarının (Lichess etiketleri İngilizce) Türkçe karşılıkları —
  Aşama 4'te chess-openings verisiyle birlikte ele alınacak.
- [ ] İsteğe bağlı: nadir mat kalıpları (Balestra, Opera, Morphy …) için Türkçe açıklama;
  şu an yalnızca adları otomatik gösteriliyor.

### Aşama 3 — İnceleme (tamam)
- [ ] İsteğe bağlı: açılış adlarının tam Türkçe çevirisi (şu an sık kelimeler çevriliyor, gerisi İngilizce kalıyor).

### Aşama 4 — Açılışlar
- [x] lichess-org/chess-openings TSV dosyaları (CC0) → `src/shared/data/openings.json`.
- [x] Başlangıç repertuvarları: 4 paket, 28 satır (`src/shared/data/repertoirePacks.ts`).
- [ ] Daha fazla paket (ör. Beyaz: Vezir Gambiti; Siyah: Sicilya, Şah Hint, 1...e5) ve var olan paketlere
  daha derin satırlar. Biçim: paket nesnesine `lines` dizisine 1. hamleden başlayan PGN satırı eklemek yeterli;
  `npm test` yasallığı ve "her pozisyonda tek cevap" kuralını denetler.
- [x] Tipik açılış tuzakları için ayrı "tuzaklar" paketi (7 kurs, `courses/traps.ts`).

### Aşama 5 — Dersler ve oyun sonları
- [x] 20 özgün ders (4 seviye × 5): `src/shared/data/lessons/level1.ts` … `level4.ts`.
- [x] 10 oyun sonu alıştırması: `src/shared/data/endgames.ts`.
- [ ] Daha fazla ders (hedef: seviye başına 8-10). Öneriler: geçerken alma tuzakları, çifte şah matları, kale
  sonlarında aktif kale, azınlık saldırısı, fil çifti, değişim kararları, zaman yönetimi.
  Yeni ders eklemek için ilgili `level<n>.ts` dizisine nesne ekle; `npm test` FEN/hamle/mat doğrulamasını ve
  (`free` olmayan adımlarda) motor denetimini yapar.
- [ ] Daha fazla oyun sonu: at + fil ile mat, vezir – 7. yataydaki piyon, kale – piyon (Vancura), karşıt renkli
  filler, kısa taraf savunması. `ENDGAME_DRILLS` dizisine eklenen her pozisyon testte motor–motor oynatılır.
- [x] Derslerde konuyla ilgili bulmaca temasına doğrudan bağlantı ("bu konuda 10 bulmaca çöz", `LESSON_PUZZLE_THEME`).

### Aşama 6 — Ek araçlar
- [x] 8 kamu malı klasik oyun (1620–1912): `src/shared/data/modelGames.ts` (tanıtım metinleri özgün).
- [x] 61 terimlik sözlük (TR/EN, özgün tanımlar): `src/shared/data/glossary.ts`.
- [ ] Daha fazla model oyun (hedef 25-30): Capablanca, Rubinstein, Alekhine'in 1930 öncesi oyunları, konuya göre
  gruplanmış (saldırı, oyun sonu, konumsal). `MODEL_GAMES` dizisine eklenen her PGN testte chess.js ile doğrulanır.
- [ ] Model oyunlarda hamle hamle özgün açıklama (şu an yalnızca giriş metni var).
- [ ] Sözlükte terimden ilgili derse/bulmaca temasına bağlantı.
- [ ] Görüş alıştırmalarına "at kaç hamlede gider?" ve "hangi taşlar saldırı altında?" türleri.

### Aşama 7 — Görünüm
- [ ] İsteğe bağlı: açık lisanslı (CC0 / GPL uyumlu) başka çizim taş setleri. SVG'ler `pieceSets.ts` içindeki
  `SETS` eşlemesine "rol.renk → url(...)" olarak eklenir; lisansı `LICENSES/README.md`'ye yazılır.
- [ ] İsteğe bağlı: İngilizce arayüz çevirisinin tamamlanması (`i18n/en.ts`; Aşama 3'ten sonraki metinler yalnızca Türkçe).

## Ekleme kontrol listesi
1. Dosyayı doğru klasöre, şemaya uygun koy.
2. `npm test` çalıştır — FEN/hamle doğrulama testleri geçmeli.
3. Kaynak ve lisansı dosyanın başlığına veya `LICENSES/README.md`'ye yaz.
