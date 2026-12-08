# Hamle

İnternet, hesap veya API gerektirmeden çalışan satranç oyun ve eğitim uygulaması.
Kurulduktan sonra tamamen çevrimdışı çalışır; motor (Stockfish) uygulamanın içindedir.

> Durum: **Aşama 1 / 7 tamamlandı** — bota karşı ve arkadaşla oyun hazır. Bulmacalar,
> Game Review, açılış eğitmeni, dersler ve istatistikler sonraki aşamalarda geliyor
> (bkz. `PLAN.md`).

## Neler var (Aşama 1)

- **Bota karşı oyun:** 400–3000 ELO arası 15 kişilikli bot (her birinin tarzı ve
  biyografisi var) veya istediğin ELO'da özel bot.
- **Süre kontrolleri:** süresiz, 1+0, 3+0, 3+2, 5+0, 10+0, 15+10, 30+0 ve özel süre.
- **Dereceli / antrenman modu:** Antrenmanda geri alma, ipucu oku ve değerlendirme
  çubuğu açık; derecelide oyun puanın (Glicko-2) değişir.
- Beraberlik teklifi (bot pozisyona göre kabul/ret eder), teslim olma, rövanş.
- **Arkadaşla oyna:** aynı bilgisayarda iki kişi; istersen tahta her hamlede döner.
- **FEN'den başlatma:** herhangi bir pozisyondan oyuna başla.
- Oyunlar otomatik kaydedilir; PGN olarak dosyaya kaydet veya panoya kopyala.
- Tahta: sürükle-bırak veya tıkla-tıkla, son hamle vurgusu, yasal hamle noktaları,
  sağ tıkla ok/kare işaretleme, terfi seçici, 4 tahta rengi.
- Türkçe (varsayılan) ve İngilizce arayüz, koyu/açık tema, sesler.

## Kurulum (Windows)

1. `dist/Hamle-Kurulum-0.1.0.exe` dosyasını çalıştır.
2. Uygulama imzasız olduğu için Windows SmartScreen uyarı verebilir:
   **Ek bilgi → Yine de çalıştır**.
3. Kurulum klasörünü seç ve bitir. Masaüstünde ve Başlat menüsünde **Hamle** kısayolu oluşur.

Verilerin (oyunlar, puan, ayarlar) yeri: `%APPDATA%\Hamle\hamle.db`.
Kaldırma: Ayarlar → Uygulamalar → Hamle → Kaldır.

## Kaynaktan çalıştırma (geliştirici)

Gerekenler: Node.js 22 veya üstü, Windows 10/11 (macOS ve Linux için de derlenebilir).

```powershell
npm install
```

```powershell
npm run dev
```

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme modunda açar (kod değişince yenilenir) |
| `npm test` | Birim testleri (kurallar, Glicko-2, saat, kalibrasyon, gerçek Stockfish ile bot testleri) |
| `npm run test:e2e` | Uygulamayı ağ kapalıyken açıp tüm ekranları ve bir bot oyununu dener |
| `npm run dist` | Kurulum dosyası üretir: Windows `.exe`, macOS `.dmg`, Linux `AppImage` |

`npm install` sırasında Electron ve Stockfish dosyaları bir kez internetten iner;
sonrasında hiçbir şey indirilmez.

### Sorun giderme

- **Windows Defender dosya karantinaya aldı / uygulama açılmıyor:** Defender bazen
  `node_modules\electron\dist\ffmpeg.dll` dosyasını siliyor. Proje klasörünü Defender
  dışlamalarına ekle, sonra Electron'u yeniden kur:
  ```powershell
  Remove-Item -Recurse -Force node_modules\electron\dist, node_modules\electron\path.txt; node node_modules\electron\install.js
  ```
- **Electron sürümü:** Proje Electron 44.12.1'e sabitlendi. Electron 45.6.1 bu
  geliştirme makinesinde (Windows 11 build 26300) pencere içeriğini açar açmaz çöküyor.

## Lisans

Hamle **GPL-3.0-or-later** lisanslıdır, çünkü GPL-3 lisanslı Stockfish motorunu ve
chessground tahtasını içerir.

- **Kişisel kullanım** için hiçbir kısıtlama yok.
- Uygulamayı **başkalarına dağıtırsan** (kurulum dosyasını paylaşmak dahil), kaynak kodunu
  da aynı lisansla erişilebilir yapman gerekir.
- Taş görselleri: cburnett seti (Colin M. L. Burnett, GPL-2.0-or-later).
- Sonraki aşamalarda eklenecek bulmaca ve açılış verileri Lichess'in **CC0** (kamu malı)
  veritabanlarından gelecek; klasik oyunlar kamu malıdır.
- Uygulama adı ve logosu özgündür; başka bir satranç sitesinin adı, logosu veya
  içeriği kullanılmamıştır.

Tüm üçüncü taraf lisans metinleri `LICENSES/` klasöründedir (özet: `LICENSES/README.md`).
