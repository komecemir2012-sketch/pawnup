import { hasContentCatalog, loadContentCatalog, localize, tx } from '@shared/i18n/content'
import { useCallback } from 'react'
import { create } from 'zustand'
import { useSettings, type Lang } from '@/store/settings'
import { de } from './de'
import { en } from './en'
import { tr, type TKey } from './tr'

export type { TKey }
export type TParams = Record<string, string | number>
export type TFunction = (key: TKey, params?: TParams) => string

const DICTS: Record<Lang, Record<TKey, string>> = { tr, en, de }

export function translate(lang: Lang, key: TKey, params?: TParams): string {
  let s: string = DICTS[lang]?.[key] ?? tr[key] ?? key
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v))
  return s
}

/**
 * İçerik kataloğu (EN/DE ders, kurs… çevirileri) ayrı dosyada, dil seçilince yüklenir (1.3.3, ana JS küçülsün).
 * Yüklenince `rev` artar: `useT`/`useLocalized` kullanan ekranlar çeviriyle yeniden çizilir.
 */
export const useContentCatalog = create<{ rev: number; ready: boolean }>(() => ({ rev: 0, ready: true }))
function ensureCatalog(lang: Lang): void {
  if (hasContentCatalog(lang)) {
    if (!useContentCatalog.getState().ready) useContentCatalog.setState({ ready: true })
    return
  }
  useContentCatalog.setState({ ready: false })
  void loadContentCatalog(lang)
    .then(() => {
      if (useSettings.getState().language === lang) useContentCatalog.setState((s) => ({ rev: s.rev + 1, ready: true }))
    })
    // ağ hatası (web): Türkçe kaynakla devam et, uygulama açılsın
    .catch(() => useContentCatalog.setState({ ready: true }))
}
// settings ↔ i18n döngüsel içe aktarma: modüller yüklendikten sonra bağlan
queueMicrotask(() => {
  // testlerde ayar deposu taklit edilmiş olabilir
  if (typeof useSettings?.getState !== 'function') return
  ensureCatalog(useSettings.getState().language)
  useSettings.subscribe((s, prev) => {
    if (s.language !== prev.language) ensureCatalog(s.language)
  })
})

/** React bileşenlerinde: const t = useT(); t('nav.play') */
export function useT(): TFunction {
  const lang = useSettings((s) => s.language)
  const rev = useContentCatalog((s) => s.rev)
  return useCallback((key: TKey, params?: TParams) => translate(lang, key, params), [lang, rev])
}

/** React dışı kod için (store eylemleri vb.) */
export function getT(): TFunction {
  const lang = useSettings.getState().language
  return (key, params) => translate(lang, key, params)
}

export const useLang = (): Lang => useSettings((s) => s.language)

export const SUPPORTED_LANGS: readonly Lang[] = ['tr', 'en', 'de']
const SUPPORTED = SUPPORTED_LANGS

/** Dil seçicide her dil kendi adıyla görünür */
export const LANG_NAMES: Record<Lang, string> = { tr: 'Türkçe', en: 'English', de: 'Deutsch' }

/** Tarih/sayı biçimi için BCP-47 yerel ayarı */
export const LOCALE: Record<Lang, string> = { tr: 'tr-TR', en: 'en-US', de: 'de-DE' }

/** Kayıtlı tercih yoksa sistem dilinden seçer; desteklenmeyen dillerde İngilizce. */
export function pickLanguage(saved: string | null | undefined, systemLocale: string): Lang {
  if (saved && (SUPPORTED as readonly string[]).includes(saved)) return saved as Lang
  const base = (systemLocale || 'en').toLowerCase().split(/[-_]/)[0]
  return (SUPPORTED as readonly string[]).includes(base) ? (base as Lang) : 'en'
}

/** Botun görünen adı: "Seviye 7" / "Level 7" / "Stufe 7"; özel ELO botu "Bot 1500". */
export function botName(bot: { level: number; elo: number }, t: TFunction): string {
  return bot.level ? t('bot.level', { n: bot.level }) : `Bot ${bot.elo}`
}

/** İçerik verisini (ders, kurs, alıştırma…) seçili dile çevirir; sonuç önbelleklidir. */
export function useLocalized<T>(obj: T): T {
  useContentCatalog((s) => s.rev)
  return localize(obj, useLang())
}

/**
 * Tek bir içerik metnini (repertuvar adı, hamle yorumu, rozet adı…) seçili dile çevirir; katalogda yoksa aynen döner.
 * Kanca değildir: çizim sırasında okunur; bileşen zaten `useT()` ile dile abone olduğu için dil değişince yeniden çizilir.
 */
export const tc = (text: string): string => tx(text, useSettings.getState().language)
