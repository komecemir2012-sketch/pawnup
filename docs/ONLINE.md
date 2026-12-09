# Çevrimiçi (Supabase)

PawnUp'ın çevrimiçi kısmı Supabase üzerinde çalışır. Oyun yalnızca masaüstü uygulamasından oynanır;
web istemcisi yoktur. Çevrimdışı özelliklerin hepsi internetsiz çalışmaya devam eder.

## Mimari

```
Arayüz (renderer)  ── api().cloud (src/shared/cloud.ts) ──►  IPC "cloud:*"
                                                              │
Ana süreç  src/main/cloud/                                    ▼
  index.ts    IPC uçları; açık yerel profile göre tembel kurulan Supabase istemcisi
  auth.ts     CloudApi uygulaması (girdi denetimi, hata eşleme)            [testli]
  storage.ts  oturum belirteçleri: profiles/<id>/cloud-session.bin, safeStorage ile şifreli [testli]
  config.ts   proje adresi + publishable anahtar; adres kuralı (isCloudUrl)  [testli]
              │  yalnızca https://<proje>.supabase.co  (guardedFetch)
              ▼
Supabase  supabase/migrations/*.sql  (Postgres + RLS), ileride Edge Functions + Realtime
```

- **Arayüz hiçbir zaman internete çıkmaz.** `networkGuard.ts` renderer'daki bütün dış istekleri engellemeye devam eder.
  Supabase istekleri ana süreçten gider; `guardedFetch` proje adresi dışındaki her isteği reddeder ve bekçinin
  listesine yazar.
- **Hesap yerel profile bağlıdır.** Her yerel profilin kendi `cloud-session.bin` dosyası olur; profil silinince oturum da
  silinir. Misafirde çevrimiçi hesap yoktur (`noProfile`).
- **Belirteçler düz metin diske yazılmaz.** Windows'ta `safeStorage` (DPAPI). Şifreleme yoksa oturum yalnızca bellekte tutulur.
- `HAMLE_FORCE_OFFLINE=1` → çevrimiçi kapalı (`disabled`), hiçbir istemci kurulmaz.
- Uygulamada yalnızca **publishable (anon)** anahtar bulunur. Yetkiyi RLS belirler. `service_role` / secret anahtar
  asla uygulamaya ya da depoya girmez.
- Testte/yerel Supabase'de `PAWNUP_SUPABASE_URL` ve `PAWNUP_SUPABASE_KEY` ile başka projeye bağlanılabilir.

## Hesaplar

E-posta + şifre. Kayıt ve şifre sıfırlama, e-postaya gelen **6 haneli kodla** doğrulanır (bağlantı yok; uygulama
tarayıcı açmaz). Kullanıcı adı `auth.users.raw_user_meta_data.username` ile gelir; `handle_new_user` tetikleyicisi
`profiles` ve üç `ratings` satırını açar. Ad alınmışsa kayıt "Database error saving new user" ile düşer → `usernameTaken`.

## Veritabanı

`supabase/migrations/20261209000001_init.sql`: `profiles`, `ratings` (blitz/rapid/classical, Glicko-2),
`games` (UCI hamle dizisi, sunucu saati alanları, davet kodu), `match_queue`. İstemciler yalnızca okur;
oyun/puan/kuyruk yazımları ileride Edge Function'larla (service_role) yapılacak, bu yüzden bu tablolarda yazma politikası yok.
`games` Realtime yayınına ekli (hamleler + izleyiciler).

## Kurulum (bir kez, Emir'in bilgisayarında)

Bkz. `supabase/README.md`.

## Sıradaki aşamalar

2. Arkadaşla canlı oyun (davet kodu, `hamle-yap` Edge Function, sunucu saati, yeniden bağlanma)
3. Eşleşme + çevrimiçi puan + profil/oyun geçmişi
4. İzle bölümü (canlı liste, Presence ile izleyici sayısı, tekrar)
5. Yayın: Store paketine `internetClient`, gizlilik metni güncellemesi
