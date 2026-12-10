/**
 * Uygulama kimliği — Store'a göndermeden önce doldurulacak alanlar (bkz. store/PARTNER_CENTER.md).
 *
 * SOURCE_URL: GPL-3.0 gereği bu sürümün kaynak kodunun herkese açık olduğu adres.
 *   Kaynak kodu bir GitHub/GitLab/Codeberg deposuna yükleyip adresi buraya yaz.
 * PRIVACY_URL: store/privacy-policy.html dosyasını yayınladığın adres (Partner Center'a da girilir).
 */
export const APP_META = {
  name: 'PawnUp',
  // DOLDUR: kaynak kodu deposu
  SOURCE_URL: 'https://github.com/komecemir2012-sketch/pawnup',
  /** Uygulamanın sitesi */
  WEBSITE: 'https://pawnup.net',
  // store/privacy-policy.html bu adreste yayınlanmalı
  PRIVACY_URL: 'https://pawnup.net/privacy',
  /** Microsoft Store ürün kimliği (Partner Center → Ürün kimliği → Store ID); boşsa mağaza araması açılır */
  STORE_ID: '9PMF2GCRSSBM',
  /** Herkese açık destek adresi (Emir, 2026-12-09) — geri bildirim gönderilemezse gösterilir */
  SUPPORT_EMAIL: 'pawnupdestek@gmail.com',
  license: 'GPL-3.0-or-later'
} as const

/** Web sürümündeki "Uygulamayı indir" düğmelerinin adresi */
export const STORE_URL: string = APP_META.STORE_ID
  ? `https://apps.microsoft.com/detail/${APP_META.STORE_ID}`
  : 'https://apps.microsoft.com/search?query=PawnUp'
