# Hamle

İnternet, hesap veya API gerektirmeden çalışan satranç oyun ve eğitim uygulaması.
Kurulduktan sonra tamamen çevrimdışı çalışır; motor (Stockfish) uygulamanın içindedir.

> Durum: **sürüm 1.0.0 — planlanan 7 aşamanın tamamı bitti.** Oyun, bulmaca, oyun incelemesi, analiz tahtası,
> kütüphane, açılış eğitmeni, dersler, oyun sonu alıştırmaları, istatistikler, ek araçlar, görünüm seçenekleri
> ve yedekleme hazır. Eklenebilecek içerik `CONTENT_TODO.md` dosyasında listelenir.

## Neler var

### Oyna

- **Bota karşı oyun:** 400–3000 ELO arası 15 seviyeli bot (Seviye 1–15, her birinin
  kısa bir tarz notu var) veya istediğin ELO'da özel bot.
- **Süre kontrolleri:** süresiz, 1+0, 3+0, 3+2, 5+0, 10+0, 15+10, 30+0 ve özel süre.
- **Dereceli / antrenman modu:** Antrenmanda geri alma, ipucu oku ve değerlendirme
  çubuğu açık; derecelide oyun puanın (Glicko-2) değişir.
- Beraberlik teklifi (bot pozisyona göre kabul/ret eder), teslim olma, rövanş.
- **Arkadaşla oyna:** aynı bilgisayarda iki kişi; istersen tahta her hamlede döner.
- **FEN'den başlatma:** herhangi bir pozisyondan oyuna başla.
- Oyunlar otomatik kaydedilir; PGN olarak dosyaya kaydet veya panoya kopyala.
- Tahta: sürükle-bırak veya tıkla-tıkla, son hamle vurgusu, yasal hamle noktaları,
  sağ tıkla ok/kare işaretleme, terfi seçici.
- Arayüz Türkçedir; koyu/açık tema ve sesler ayarlanabilir. (Ayarlarda İngilizce seçeneği de var,
  ama yalnızca ilk bölümlerin metinleri çevrildi; çevrilmemiş metinler Türkçe görünür.)

### Bulmacalar
Lichess'in açık (CC0) veritabanından seçilmiş yaklaşık 220.000 bulmaca; 400'den 3000'e her
zorlukta ve her temada dengeli dağıtılmıştır.

- **Dereceli bulmaca:** Bulmaca puanın (Glicko-2) çözdükçe değişir; sana uygun zorlukta
  bulmaca gelir. Kolay / normal / zor seçilebilir.
- **Tema çalış:** Çatal, açmaz, şiş, keşif şahı, savunucuyu uzaklaştırma, 1-2-3 hamlede mat,
  arka sıra matı, fedâ, korumasız taş, oyun sonu ve daha fazlası; açılışa göre filtre.
- **Puzzle Rush** (3 ve 5 dakika) ve **Survival** (süresiz, 3 hata hakkı); rekorlar saklanır.
- **Günün bulmacası:** Pazartesi en kolay, pazar en zor; günlük seri sayacı.
- **Tekrar kutusu:** Yanlış çözdüğün bulmacalar otomatik buraya girer ve aralıklı tekrarla
  (SM-2: 1, 6, 15… gün) yeniden sorulur.
- **Kademeli ipucu:** önce tema, sonra oynanacak taş, sonra hamle. Çözümden sonra çözüm
  satırı ve temaların kısa açıklaması gösterilir.

### Oyun incelemesi ve analiz
- **Oyun incelemesi:** Stockfish oyunun her hamlesini değerlendirir ve sınıflandırır
  (Parlak, Harika, En iyi, Mükemmel, İyi, Kitap, Kusurlu, Hata, Kaçırılan fırsat, Büyük hata).
  İki tarafın isabet oranı, değerlendirme grafiği, kritik anlar ve her hatanın Türkçe açıklaması
  (ör. "mat kaçtı", "fil korumasız kaldı") gösterilir. İnceleme arka planda sürer.
- **Kendini test et:** Oyundaki hatalı hamlelerin pozisyonu bulmaca olarak sorulur.
- **Kendi hatalarım:** İncelenen oyunlardaki net hatalar otomatik bulmacaya dönüşür ve aralıklı
  tekrarla yeniden sorulur (Bulmacalar → Kendi hatalarım).
- **Analiz tahtası:** 1–3 motor satırı, varyantlı hamle ağacı, PGN/FEN yapıştırma, kütüphaneye kaydetme.
- **Kütüphane:** Tüm oyunların; arama, filtre, etiket, çoklu PGN içe/dışa aktarma.
  Açılış adı ve ECO kodu otomatik bulunur.

### Açılışlar
- **Açılış kütüphanesi (77 açılış):** İtalyan, İspanyol, Şah Gambiti, Sicilya (Najdorf, Ejderha,
  Sveşnikov…), Fransız, Caro-Kann, Vezir Gambiti, Slav, Şah Hint, Nimzo-Hint, Grünfeld, Hollanda,
  İngiliz, Réti ve daha fazlası; Beyaz ve Siyah için. Her birinde 2–4 ana satır ve Türkçe açıklamalar.
- **Arama:** Türkçe ya da İngilizce ad, ECO kodu (C42) veya hamlelerle (1.e4 c6) ara; renge ve gruba göre süz.
- **Öğren:** Açılışın kartındaki "Öğren" düğmesi onu repertuvarına ekler ve hemen ezber moduna geçer.
- **Hazır karma paketler:** Beyaz için İtalyan Oyunu ve Londra Sistemi, Siyah için Caro-Kann ve Vezir
  Gambiti Reddi; birkaç açılış bir arada, tek tıkla eklenir.
- **Kendi repertuvarın:** Tahtada hamle oynayarak ya da PGN yapıştırarak kur; not ekle, dışa aktar.
- **Ezberle / Tekrar et / Quiz:** Önce oklarla öğren, sonra ipucusuz tekrar et. Her satır aralıklı
  tekrarla (1, 6, 15… gün) yeniden sorulur.
- **ECO gezgini:** 3.800'den fazla adlandırılmış açılış satırında gezin, ada ya da koda göre ara,
  beğendiğin pozisyondan bota karşı oyna.
- **Hata raporu:** Oyunlarında repertuvarından hangi hamlede çıktığını ve açılışlara göre
  sonuçlarını gösterir.

### Dersler
Sıfırdan ileri seviyeye dört basamakta 20 özgün Türkçe ders.

- Her ders: kısa anlatım (oklar ve vurgulu karelerle), tahtada alıştırmalar ve mini sınav (geçmek için %70).
- **Rehberli yol:** sıradaki dersi gösterir, seviye ilerlemesini izler. **Kütüphane:** arama ve seviye filtresi.
- Takıldığında ipucu ya da "çözümü göster"; her seviyeyi bitirince bir rozet (Çırak, Taktikçi, Stratejist, Usta adayı).
- Konular: taşlar ve kurallar, ilk matlar, açılış ilkeleri, çatal/açmaz/şiş, mat kalıpları, açarak saldırı,
  piyon yapısı, şah güvenliği, piyon ve kale sonları, zayıf kareler, açık hatlar, hesaplama, plan yapma.

### Oyun sonu
Temel oyun sonlarını tam güçteki Stockfish'e karşı oynayarak öğren.

- Hedef **Kazan** (mat et ya da piyonu güvenle terfi ettir) veya **Berabere tut** (savunmayı ayakta tut).
- 10 alıştırma: iki kale, vezir, kale ve iki fil ile mat; şah + piyon (kazanç ve savunma); Lucena ve Philidor;
  yanlış renkli fil; dış geçer piyon.
- Her alıştırmada yöntem ipuçları, motor ipucu oku ve en az hamle rekoru.

### İstatistik

- **Puan grafiği:** oyun ve bulmaca puanının zaman içindeki değişimi.
- **Sonuçlar:** beyaz/siyah, açılış, süre kontrolü ve oyun evresine (açılış / oyun ortası / oyun sonu
  isabeti) göre nasıl oynadığın.
- **En zayıf 3 tema:** en çok yanlış yaptığın bulmaca temaları; tek tıkla o temayı çalış.
- **Bugünkü plan:** vadesi gelen tekrarlara ve zayıf yönlerine göre otomatik hazırlanır; ana sayfada da görünür.
- **Günlük hedef, seri, haftalık özet ve 20 rozet.**

### Araçlar

- **Koordinat antrenörü:** adı söylenen kareyi 30 saniyede olabildiğince çok bul (beyaz ya da siyah tarafından).
- **Görüş ve hesap:** "bu kare açık mı koyu mu?" ve "hamleleri kafanda oyna, taş nereye gitti?" alıştırmaları.
- **Hamleyi tahmin et:** 8 klasik oyunda (Morphy, Anderssen, Réti, Lasker, Steinitz…) ustanın hamlesini bul;
  farklı bir hamle oynarsan motor ne kadar iyi olduğunu söyler.
- **Sözlük:** 61 satranç terimi, Türkçe ve İngilizce karşılığıyla, aranabilir.
- **Tahta editörü:** istediğin pozisyonu kur, FEN yükle/kopyala, analiz et ya da bota karşı oyna.
- **Odak modu:** menüyü gizler, yalnızca tahta kalır (çıkmak için Esc).

### Görünüm ve ayarlar

- **Tema:** koyu ya da açık.
- **Tahta rengi:** yeşil, kahverengi, mavi, gri, mor, gül.
- **Taş seti:** Klasik, Ahşap, Simge, Harf (Ş V K F A P — notasyonu öğrenirken işe yarar).
- **Animasyon hızı:** kapalı, hızlı, normal, yavaş.
- **Hamle onayı:** açıksa oyunlarda hamle, "Onayla"ya (ya da Enter'a) basınca oynanır; "Vazgeç" (Esc) geri alır.
  Yanlış tıklamaya karşıdır.
- Koordinatlar, yasal hamle noktaları, otomatik vezir terfisi, ön hamle, ses düzeyi, inceleme derinliği.

### Yedekleme

Ayarlar → **Veri** bölümünde:

- **Yedekle:** oyunların, puanların, bulmaca geçmişin, tekrar kartların, repertuvarların, ders/araç ilerlemen ve
  ayarların tek bir `.json` dosyasına yazılır. Dosyayı USB bellekle başka bir bilgisayara taşıyabilirsin.
- **Geri yükle:** seçtiğin yedek, şu anki verilerin yerine geçer. Bozuk ya da başka bir dosya seçersen
  hiçbir şey değişmez.
- **Tüm verileri sıfırla:** her şeyi siler ve uygulamayı ilk günkü hâline döndürür.

Geri yükleme ve sıfırlamadan önce mevcut verilerin otomatik bir kopyası alınır:
`%APPDATA%\Hamle\backups` klasöründe son 5 kopya durur. Yanlışlıkla sıfırlarsan oradaki en yeni dosyayı
"Geri yükle" ile seçmen yeterli.

## Kurulum (Windows)

1. `dist/Hamle-Kurulum-1.0.0.exe` dosyasını çalıştır.
2. Uygulama imzasız olduğu için Windows SmartScreen uyarı verebilir:
   **Ek bilgi → Yine de çalıştır**.
3. Kurulum klasörünü seç ve bitir. Masaüstünde ve Başlat menüsünde **Hamle** kısayolu oluşur.

Verilerin (oyunlar, puan, ayarlar) yeri: `%APPDATA%\Hamle\hamle.db`.
Kaldırma: Ayarlar → Uygulamalar → Hamle → Kaldır. Kaldırmadan önce Ayarlar → Veri → **Yedekle** ile
yedek almanı öneririm.

Kurulumdan sonra internet gerekmez: uygulama dışarıya hiçbir istek göndermez (Ayarlar → Hakkında →
"Çevrimdışı durumu" bunu gösterir; otomatik testler de ağ kapalıyken çalışır).

## Kaynaktan çalıştırma (geliştirici)

Gerekenler: Node.js 22 veya üstü, Windows 10/11 (macOS ve Linux için de derlenebilir).

```powershell
npm install
```

```powershell
npm run build:puzzles
```

```powershell
npm run dev
```

`npm run build:puzzles` Lichess bulmaca dosyasını (~311 MB) bir kez indirir ve
`resources/data/puzzles.db` dosyasını üretir (yaklaşık 6 dakika). Bu dosya olmadan
uygulama açılır ama Bulmacalar bölümü "veritabanı bulunamadı" der.

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme modunda açar (kod değişince yenilenir) |
| `npm test` | Birim testleri (kurallar, Glicko-2, saat, kalibrasyon, gerçek Stockfish ile bot, ders ve oyun sonu testleri, yedekleme) |
| `npm run test:e2e` | Uygulamayı ağ kapalıyken açıp bütün bölümleri uçtan uca dener |
| `npm run test:all` | Tip kontrolü + birim + uçtan uca |
| `npm run dist` | Kurulum dosyası üretir: Windows `.exe`, macOS `.dmg`, Linux `AppImage` |

`npm install` ve `npm run build:puzzles` sırasında Electron, Stockfish ve bulmaca dosyaları
bir kez internetten iner; kurulu uygulama hiçbir şey indirmez.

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
- Taş görselleri: cburnett seti (Colin M. L. Burnett, GPL-2.0-or-later) ve onun boyanmış türevi "Ahşap";
  "Simge" ve "Harf" setleri bu proje için kodla üretilir.
- Bulmacalar Lichess'in **CC0** (kamu malı) bulmaca veritabanından, açılış adları
  lichess-org/chess-openings (CC0) verisinden gelir; klasik oyunlar (1620–1912) kamu malıdır.
  Dersler, alıştırmalar, sözlük ve açıklamalar bu proje için özgün yazılmıştır.
- Uygulama adı ve logosu özgündür; başka bir satranç sitesinin adı, logosu veya
  içeriği kullanılmamıştır.

Tüm üçüncü taraf lisans metinleri `LICENSES/` klasöründedir (özet: `LICENSES/README.md`).
