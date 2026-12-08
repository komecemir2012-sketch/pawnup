# Üçüncü taraf bileşenler ve lisansları

Hamle'nin kendi kodu **GPL-3.0-or-later** lisanslıdır. Bunun nedeni, uygulamanın
GPL-3 lisanslı Stockfish motorunu ve chessground tahtasını içermesidir.

| Bileşen | Kullanım | Lisans | Dosya |
|---|---|---|---|
| Stockfish 19 (WASM yapısı, npm `stockfish`) | Satranç motoru | GPL-3.0 | `Stockfish-GPL-3.0.txt` |
| chessground 9 | Etkileşimli tahta | GPL-3.0-or-later | `chessground-GPL-3.0.txt` |
| cburnett taş seti (Colin M. L. Burnett) | Taş görselleri (chessground paketiyle gelir) | GPL-2.0-or-later (GPL-3 altında kullanılır) | `chessground-GPL-3.0.txt` |
| chess.js 1.4 | Kurallar, FEN/PGN | BSD-2-Clause | `chess.js-BSD-2-Clause.txt` |
| React, React DOM, React Router, zustand, better-sqlite3 | Arayüz, durum, veritabanı | MIT | `MIT-dependencies.txt` |
| Electron / Chromium | Masaüstü kabuğu | MIT + Chromium lisansları | Kurulu uygulama klasöründe `LICENSE` ve `LICENSES.chromium.html` |

Sesler uygulama içinde WebAudio ile üretilir; ses dosyası kullanılmaz.
Logo ve simge bu proje için özgün olarak çizilmiştir (`build/icon.svg`).

Veriler:

| Veri | Kaynak | Lisans |
|---|---|---|
| Bulmacalar (`resources/data/puzzles.db`) | Lichess puzzle veritabanı — https://database.lichess.org/#puzzles | CC0 1.0 (kamu malı) |
| Bulmaca temalarının Türkçe/İngilizce açıklamaları | Bu proje için özgün yazıldı | GPL-3.0-or-later |
| Açılış adları / ECO (`src/shared/data/openings.json`) | lichess-org/chess-openings — https://github.com/lichess-org/chess-openings | CC0 1.0 (kamu malı) |
| Klasik oyunlar (Aşama 6) | 1900 öncesi ve benzeri kamu malı oyunlar | Kamu malı |
