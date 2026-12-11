# Üçüncü taraf bileşenler ve lisansları

Hamle'nin kendi kodu **GPL-3.0-or-later** lisanslıdır (kökteki `LICENSE`). Bunun nedeni, uygulamanın
GPL-3 lisanslı Stockfish motorunu ve chessground tahtasını içermesidir. Store'da yayınlama koşulları:
`store/PARTNER_CENTER.md` → "Lisans" bölümü.

Tam döküm `THIRD-PARTY.txt` dosyasındadır ve `npm run licenses` ile üretilir (uygulama içindeki
"Lisanslar / Hakkında" ekranı da aynı veriyi gösterir). npm dışı varlıklar `assets.json` içinde elle tutulur.

## Denetim (2026-12-09)

| Bileşen | Kullanım | Lisans | Durum |
|---|---|---|---|
| Stockfish 19 (WASM, npm `stockfish`) | Satranç motoru | GPL-3.0 | Uyumlu; kaynak kodu açık tutulmalı |
| chessground 9 | Etkileşimli tahta | GPL-3.0-or-later | Uyumlu |
| cburnett taş seti (Colin M. L. Burnett) | "Klasik" taşlar + renkleri değiştirilmiş türevi "Ahşap" | GPL-2.0-or-later | Uyumlu (GPL-3 altında kullanılır) |
| Merida taş seti (Armando Hernandez Marroquin, Lichess'ten) | "Merida" taşları (`assets/pieces/merida`) | GPL-2.0-or-later | Uyumlu (GPL-3 altında kullanılır) |
| Celtic taş seti (Maurizio Monge, chess-art) | "Kelt" taşları (`assets/pieces/celtic`) | MIT | Uyumlu; metin `chess-art-MIT.txt` |
| "PawnUp" ve "Sade" taş setleri | Varsayılan taşlar | Özgün (GPL-3.0-or-later) | `lib/pieceSets.ts` içinde kodla çizilir |
| chess.js 1.4 | Kurallar, FEN/PGN | BSD-2-Clause | Uyumlu |
| React, React Router, zustand, better-sqlite3, electron-updater ve alt bağımlılıkları | Arayüz, durum, veritabanı, güncelleme | MIT / ISC / BlueOak-1.0.0 / Python-2.0 | Uyumlu (izin verici) |
| Electron / Chromium | Masaüstü kabuğu | MIT + Chromium lisansları | Uygulama klasöründe `LICENSE.electron.txt`, `LICENSES.chromium.html` |
| Arayüz simgeleri (`components/Icon.tsx`) | Menü ve düğme simgeleri | Özgün (GPL-3.0-or-later) | Proje için çizildi |
| Sesler (`lib/sound.ts`) | Hamle/alma/şah sesleri | Özgün | WebAudio ile kodda üretilir; ses dosyası yok |
| "Simge" ve "Harf" taş setleri | Unicode simge / harf | Özgün | Sistem yazı tipiyle kodda çizilir |
| Tahta temaları | Renkler | Özgün | CSS renk değerleri |
| Uygulama logosu | Simge | Özgün | `build/icon.svg` |
| Bulmacalar | `resources/data/puzzles.db` | CC0-1.0 (Lichess) | Kamu malı |
| Açılış adları / ECO | `src/shared/data/openings.json` | CC0-1.0 (lichess-org/chess-openings) | Kamu malı |
| Klasik oyunlar | 1620–1912 hamle dizileri | Kamu malı; tanıtım metinleri özgün | Uyumlu |
| Dersler, alıştırmalar, sözlük, repertuvar paketleri | İçerik | Özgün (GPL-3.0-or-later) | Proje için yazıldı |

Başka bir siteden alınmış, lisansı belirsiz görsel, ses veya yazı tipi **yoktur**. Yazı tipi şu an sistem
yazı tipidir (Segoe UI); gömülü bir yazı tipi eklenirse buraya ve `assets.json`'a yazılmalıdır.
