# Microsoft Store'a gönderim rehberi

## 1. Doldurman gereken alanlar

Partner Center → **Uygulamalar ve oyunlar** → PawnUp → **Ürün yönetimi → Ürün kimliği (Product identity)**
sayfasındaki değerleri birebir kopyala.

| Dosya | Alan | Nereden | Örnek |
|---|---|---|---|
| `electron-builder.yml` → `appx.identityName` | Package/Identity/Name | Ürün kimliği | `12345EmirK.PawnUp` |
| `electron-builder.yml` → `appx.publisher` | Package/Identity/Publisher | Ürün kimliği | `CN=1A2B3C4D-1111-2222-3333-444455556666` |
| `electron-builder.yml` → `appx.publisherDisplayName` | Package/Properties/PublisherDisplayName | Ürün kimliği | `Emir K.` |
| `electron-builder.yml` → `appx.displayName` | Ayırttığın uygulama adı | Ürün kimliği / ad rezervasyonu | `PawnUp` (alındıysa `PawnUp Chess` gibi) |
| `package.json` → `version` | Paket sürümü | Sen belirlersin; her gönderimde artır | `1.4.0` → paket `1.4.0.0` |
| `src/shared/appMeta.ts` → `SOURCE_URL` | Kaynak kodu adresi (GPL gereği) | Kodu yüklediğin depo | `https://github.com/.../hamle` |
| `src/shared/appMeta.ts` → `PRIVACY_URL` | Gizlilik politikası adresi | Yayınladığın sayfa | `https://....github.io/hamle/privacy-policy.html` |
| `store/privacy-policy.html` | `[YAYINCI ADI]`, `[E-POSTA ADRESİ]` (3 dilde) | Kendi bilgilerin | |

Yetenekler (capabilities): yalnızca `runFullTrust` (Electron için zorunlu, otomatik eklenir).
`internetClient` ekli: isteğe bağlı PawnUp hesabı ve arkadaşla çevrimiçi oyun için. Başka izin ekleme.

Değerleri girdikten sonra: `npm run dist:store` → `dist/PawnUp-Store-<sürüm>.appx`.
Gönderimden önce `dist/__appx-x64/AppxManifest.xml` (ya da paketi zip olarak açıp) Identity alanlarının
Partner Center ile aynı olduğuna bak. Store paketi imzasızdır; Microsoft gönderimde imzalar.

## 2. Store'a yüklemeden önce yapman gerekenler

1. **Partner Center geliştirici hesabı** aç (bireysel hesap). https://partner.microsoft.com/dashboard
2. **Uygulama adını ayırt** (Uygulamalar ve oyunlar → Yeni ürün → MSIX veya PWA uygulaması). "EXE/MSI" seçme.
3. **Kaynak kodunu herkese açık bir depoya yükle** ve `SOURCE_URL`'i güncelle (aşağıdaki GPL bölümü).
4. **Gizlilik politikasını yayınla:** `store/privacy-policy.html` dosyasını herkese açık bir adrese koy
   (https://pawnup.net/privacy), adresi Partner Center → Özellikler (Properties) → Gizlilik politikası URL'sine yaz.
5. **Yaş derecelendirmesi (IARC anketi):** Uygulamada şiddet, kumar, satın alma, konum paylaşımı yok. Arkadaşla çevrimiçi oyun var ama sohbet/mesajlaşma yok (yalnızca
   davet koduyla oyun ve beraberlik teklifi); ankette "kullanıcılar etkileşir" sorusuna buna göre cevap ver.
6. **Özellikler (Properties):** Kategori: *Oyunlar → Kart ve masa oyunları* veya *Eğitim*; antrenman internetsiz çalışır,
   çevrimiçi oyun için internet gerekir.
7. **Mağaza girişleri:** `store/listing.md` metinlerini TR/EN/DE girişlerine yapıştır; `store/screenshots/`
   görüntülerini yükle; Store logosu olarak `build/appx/StoreLogo.scale-400.png` veya 1:1 (300×300+) bir görsel kullan.
8. **Paketi yükle:** Paketler bölümüne `.appx` dosyasını sürükle. Fiyat: ücretsiz (önerilir) veya ücretli.
9. **Sertifikasyon notları:** "Hesap gerekmez: açılışta Misafir olarak devam edilebilir. Çevrimiçi oyun için test hesabı: [DOLDUR]."

## 3. Lisans (GPL-3.0) — Store'da yayınlamak için

PawnUp, GPL-3.0 lisanslı **Stockfish** motorunu ve **chessground** tahtasını içerir. Bu yüzden PawnUp'ın
tamamı GPL-3.0-or-later ile dağıtılır. Microsoft Store politikası açık kaynak uygulamalara izin verir;
uygulamayı yayınlayan kişinin (sen) lisansa uyması yeterlidir. Yapman gerekenler:

- **Kaynak kodunu herkese açık tut.** Store'daki her sürümün tam kaynak kodu (derleme betikleri dahil)
  `SOURCE_URL` adresinde bulunmalı. Sürüm etiketle: `git tag v1.4.0`.
- **Lisans bildirimini göster.** Uygulama içinde "Lisanslar / Hakkında" ekranı var (Ayarlar → Lisanslar / Hakkında):
  GPL bildirimi, kaynak kodu adresi ve tüm bileşenlerin lisans metinleri. Paket içinde `LICENSE` ve
  `resources/LICENSES/THIRD-PARTY.txt` da bulunur.
- **Ek kısıtlama koyma.** Ücretli satabilirsin, ama kullanıcıların kodu kopyalama/değiştirme hakkını
  kısıtlayan ek şartlar (ör. "tersine mühendislik yasak") yazma. Partner Center'da Microsoft'un standart
  lisans koşullarını kullan; açıklamada GPL olduğunu belirttik.
- **Logo ve ad senin.** GPL kodu kapsar; "PawnUp" adı ve logon için ayrıca hak iddia edebilirsin.
- Bağımlılık eklersen `npm run licenses` çalıştır; test (`tests/licenses.test.ts`) eksik lisansı yakalar.

Bileşen bazlı döküm: `LICENSES/README.md`.
