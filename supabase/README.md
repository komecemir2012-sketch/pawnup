# Supabase kurulumu

Proje: `pawnup` (Frankfurt). Bu klasör veritabanı şemasını (`migrations/`) ve e-posta şablonlarını (`templates/`) tutar.

## 1. Şemayı uygula (Supabase CLI)

PowerShell'de proje klasöründe:

```powershell
npx supabase login            # tarayıcıda giriş; anahtar yazmana gerek yok
npx supabase link --project-ref rcdlcuzkqwauixuyugff   # veritabanı şifresini sorar
npx supabase db push          # migrations/ klasöründeki SQL'leri uygular
npx supabase functions deploy live-game   # canlı oyun fonksiyonu
```

## 2. E-posta şablonları (kodla doğrulama)

Supabase panelinde **Authentication → Emails → Templates**:

- **Confirm signup**: konu "PawnUp code / kod / Code", gövde `templates/confirmation.html`
- **Reset password**: konu "PawnUp password reset / şifre sıfırlama", gövde `templates/recovery.html`
- Gövdeler dili `user_metadata.lang`'tan (`.Data.lang`: tr/de, diğerleri İngilizce) seçer. Uygulama kayıtta `lang`'ı yazar,
  girişte uygulama diliyle eşitler (`src/main/cloud/auth.ts` → `emailLang`).

Şablonlarda bağlantı değil `{{ .Token }}` (6 haneli kod) kullanılır; uygulama kodu ister.

## 3. Ayarlar

- **Authentication → Sign In / Providers → Email**: "Confirm email" açık kalsın.
- **Authentication → URL Configuration**: Site URL `https://pawnup.net` (e-postalardaki bağlantılar için; uygulama kullanmaz).
- Gerçek kullanıcılar gelmeden önce **SMTP** (Authentication → Emails → SMTP Settings) `noreply@pawnup.net` ile
  bir e-posta servisine bağlanmalı. Supabase'in kendi e-posta servisi saatte birkaç e-postayla sınırlı.

## Güvenlik

- Uygulamaya yalnızca **publishable** anahtar girer (`src/main/cloud/config.ts`).
- **Secret / service_role anahtarını ve veritabanı şifresini depoya, sohbete ya da uygulamaya koyma.**
