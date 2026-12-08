# resources/data

Uygulamayla birlikte gelen salt okunur veriler bu klasöre konur ve kurulumda
`resources/data` olarak kopyalanır (`electron-builder.yml` → `extraResources`).

- `puzzles.db` — Aşama 2'de `scripts/build-puzzles.mjs` ile Lichess CC0 bulmaca
  veritabanından üretilecek (dengeli 150–300 bin bulmaca + açılış adları tablosu).

Büyük `.db` dosyaları git'e girmez; betikle yeniden üretilir.
