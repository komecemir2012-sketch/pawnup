# Store ekran görüntüleri

Microsoft Store (masaüstü): PNG, en az 1366×768 (önerilen 1920×1080), dil başına en çok 10 adet.
İlk 4 görüntü mağaza sayfasında en önde görünür; sıralama buna göre seçildi.

Görüntüler `npm run store:shots` ile üç dilde otomatik alınır → `store/screenshots/<dil>/NN-ad.png`
(1920×1080, koyu tema, örnek verili bir profil). Elle almak istersen aynı ekranları kullan.

| # | Ekran | Uygulamadaki yer | Neyi göstermeli |
|---|---|---|---|
| 1 | Ana ekran | Açılış → profil seçildikten sonra | Oyna / Antrenman / Açılışlar / Profil / Ayarlar, günlük plan |
| 2 | Bota karşı oyun | Oyna → Seviye seçip başlat, birkaç hamle oyna | Mor tahta teması, saat, hamle listesi (figür notasyonu) |
| 3 | Bulmaca | Antrenman → Dereceli bulmaca | Çözülmekte olan bulmaca, puan |
| 4 | Oyun incelemesi | Bitmiş bir oyun → İncele | Hamle sınıflandırması, isabet, değerlendirme grafiği |
| 5 | Açılış kütüphanesi | Açılışlar | Açılış kartları, arama |
| 6 | Repertuvar eğitmeni | Açılışlar → bir açılış → Öğren | Ezber modunda tahta |
| 7 | Dersler | Antrenman → Dersler | Seviyeli ders yolu |
| 8 | Profil ve istatistik | Profil | ELO grafiği, rozetler, profil kartı |
| 9 | Profil seçimi | Uygulama açılışı | Birden fazla profil + "Misafir olarak devam et" |
| 10 | Açık tema + ayarlar | Ayarlar (açık tema) | Tahta temaları, taş setleri, dil seçimi |

Notlar
- Başka bir sitenin adı, logosu veya kullanıcı adı görüntüde yer almamalı.
- Gerçek kişisel bilgi (gerçek ad, e-posta) içeren profil adı kullanma; örnek: "Deniz".
- Store, görüntülerin uygulamanın gerçek hâlini göstermesini ister; üzerine yazı/çerçeve eklemek serbest ama gerekli değil.
