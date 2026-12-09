import { useCallback } from 'react'
import { useSettings, type Lang } from '@/store/settings'
import { en } from './en'
import { tr, type TKey } from './tr'

export type { TKey }
export type TParams = Record<string, string | number>
export type TFunction = (key: TKey, params?: TParams) => string

const DICTS: Record<Lang, Partial<Record<TKey, string>>> = { tr, en }

export function translate(lang: Lang, key: TKey, params?: TParams): string {
  let s: string = DICTS[lang]?.[key] ?? tr[key] ?? key
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v))
  return s
}

/** React bileşenlerinde: const t = useT(); t('nav.play') */
export function useT(): TFunction {
  const lang = useSettings((s) => s.language)
  return useCallback((key: TKey, params?: TParams) => translate(lang, key, params), [lang])
}

/** React dışı kod için (store eylemleri vb.) */
export function getT(): TFunction {
  const lang = useSettings.getState().language
  return (key, params) => translate(lang, key, params)
}

export const useLang = (): Lang => useSettings((s) => s.language)

const SUPPORTED: readonly Lang[] = ['tr', 'en']

/** Kayıtlı tercih yoksa sistem dilinden seçer; desteklenmeyen dillerde İngilizce. */
export function pickLanguage(saved: string | null | undefined, systemLocale: string): Lang {
  if (saved && (SUPPORTED as readonly string[]).includes(saved)) return saved as Lang
  const base = (systemLocale || 'en').toLowerCase().split(/[-_]/)[0]
  return (SUPPORTED as readonly string[]).includes(base) ? (base as Lang) : 'en'
}
