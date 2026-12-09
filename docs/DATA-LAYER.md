# Veri katmanı ve profiller

Bu belge, uygulamanın verilerine nasıl ulaştığını ve ileride çevrimiçi hesap / eşleştirme eklemek
için nereye dokunulacağını anlatır.

## Katmanlar

```
Arayüz (React, src/renderer)
   │  yalnızca iki sözleşmeyi bilir:
   │    api()       → HamleApi    (src/shared/api.ts)      oyunlar, puanlar, bulmacalar, ayarlar …
   │    accounts()  → AccountApi  (src/shared/account.ts)  profiller, giriş, misafir
   ▼
Taşıma: preload (src/preload/index.ts) → IPC kanalları ("games:save", "account:signIn" …)
   ▼
Ana süreç (src/main)
   account.ts   AccountApi'nin yerel uygulaması + oturum tutucu (hangi profil açık)
   profiles.ts  profil kaydı: profiles.json, şifre özetleri (scrypt), klasörler   [testli]
   session.ts   açık profilin veritabanı + servisleri; `live()` vekilleri
   repo.ts, puzzleService.ts, extraStore.ts, statsStore.ts, backupStore.ts   profil verisi [testli]
   ▼
Disk (Electron userData)
   profiles.json
   profiles/<id>/hamle.db      bir profilin her şeyi: puan, istatistik, açılış ilerlemesi, ayarlar
   profiles/<id>/backups/      otomatik güvenlik kopyaları
   (misafir: bellek içi veritabanı, kapanınca silinir)
```

IPC uçları bir kez kaydedilir ve `live(() => session.repo)` gibi **vekil** nesneler kullanır. Profil
değişince oturum tutucu yeni veritabanını açar; uçlar otomatik olarak yeni profile gider. Arayüz,
profil değişiminden sonra temiz durum için sayfayı yeniden yükler (`reloadApp`).

## Kurallar

- Arayüz kodu `window.hamle` ya da IPC'yi doğrudan çağırmaz; `api()` ve `accounts()` kullanır.
- Yeni bir veri işlemi = `HamleApi`'ye bir metot + preload satırı + ana süreçte servis metodu.
  Profil başına veri `hamle.db`'ye (göçler `db.ts`), profilden bağımsız uygulama tercihi `profiles.json` → `prefs`.
- Şifre asla düz metin saklanmaz ve arayüze geri dönmez; yalnızca `hasPassword` bilinir.

## İleride: çevrimiçi hesap ve eşleştirme

Sunucu geldiğinde uygulamanın geri kalanı değişmeden şu adımlar yeterli:

1. **Hesap sağlayıcısı.** `AccountApi`'yi uygulayan `OnlineAccountProvider` yaz (ör. `src/renderer/src/store/onlineAccounts.ts`;
   giriş, belirteç saklama). `ProfileSummary.kind = 'online'` döner. `accounts()` fonksiyonu yerel ve çevrimiçi
   listeleri birleştiren bir sağlayıcı döndürecek şekilde değiştirilir; giriş ekranı aynı kalır.
2. **Veri eşitleme.** Çevrimiçi profil de yerelde kendi `hamle.db`'sine sahip olur (çevrimdışı çalışmaya devam eder).
   Eşitleme ana süreçte ayrı bir servis olur: `games`, `rating_history`, `kv` gibi tablolar zaman damgalı olduğundan
   "son yazan kazanır" + sunucu tarafı puan hesabıyla başlanabilir. Arayüzdeki `api()` çağrıları değişmez.
3. **Eşleştirme / çevrimiçi oyun.** `HamleApi`'ye yeni bir bölüm (`online: { findMatch, onMove, sendMove … }`) eklenir;
   oyun ekranı zaten hamleleri `playStore` üzerinden alıyor, rakip olarak bot yerine uzak oyuncu bağlanır.
4. **İzinler ve politika.** MSIX manifestine `internetClient` yeteneği (electron-builder.yml → `appx.capabilities`),
   ana süreçteki ağ bekçisine (`networkGuard.ts`) sunucu adresi için izin, ve `store/privacy-policy.html` güncellemesi.
5. **Microsoft hesabıyla giriş** (isteğe bağlı): Azure'da uygulama kaydı + MSAL (Node) ile ana süreçte giriş;
   sonuç yine `AccountApi.signIn` üzerinden arayüze döner.
