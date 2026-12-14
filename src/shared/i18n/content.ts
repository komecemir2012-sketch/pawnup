/**
 * İçerik çevirisi (dersler, açılış kursları, sözlük, oyun sonları, rozetler…).
 * Kaynak metin Türkçedir ve veri dosyalarında durur; çeviriler `content/<dil>.ts` kataloglarında,
 * Türkçe metnin özet anahtarıyla (`contentKey`) tutulur. Böylece veri dosyaları değişmeden kalır,
 * Türkçe metin değişirse anahtar da değişir ve `tests/contentI18n.test.ts` eksik çeviriyi yakalar.
 * Katalogda olmayan metin olduğu gibi (Türkçe) gösterilir: kullanıcının yazdığı notlar da böyle.
 */
import type { Lang } from '../lang'

type CatalogLang = Exclude<Lang, 'tr'>

/**
 * Kataloglar ihtiyaç olunca yüklenir (1.3.3: web'in ana JS dosyası 2,2 MB'tı; Türkçe kullanan EN/DE kataloglarını
 * indirmez). Yüklenene kadar metin Türkçe kaynağıyla görünür; ekran `loadContentCatalog` bitince yeniden çizilir.
 */
const CATALOGS: Partial<Record<CatalogLang, Record<string, string>>> = {}
const LOADERS: Record<CatalogLang, () => Promise<Record<string, string>>> = {
  en: () => import('./content/en').then((m) => m.EN),
  de: () => import('./content/de').then((m) => m.DE)
}
const pending: Partial<Record<CatalogLang, Promise<void>>> = {}

/** Dilin içerik kataloğu yüklü mü (Türkçe her zaman hazır) */
export const hasContentCatalog = (lang: Lang): boolean => lang === 'tr' || !!CATALOGS[lang]

/** Dilin içerik kataloğunu yükler (bir kez). */
export function loadContentCatalog(lang: Lang): Promise<void> {
  if (lang === 'tr' || CATALOGS[lang]) return Promise.resolve()
  pending[lang] ??= LOADERS[lang]().then((dict) => {
    CATALOGS[lang] = dict
  })
  return pending[lang]!
}

/** Metnin katalog anahtarı: boşlukları sadeleştirilmiş metnin FNV-1a özeti (8 onaltılık hane). */
export function contentKey(text: string): string {
  const s = text.replace(/\s+/g, ' ').trim()
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** Tek bir içerik metnini çevirir; çeviri yoksa kaynağı döndürür. */
export function tx(text: string, lang: Lang): string {
  if (lang === 'tr' || !text) return text
  return CATALOGS[lang]?.[contentKey(text)] ?? text
}

/** Hamle satırlarındaki { yorum } bloklarını çevirir (hamleler aynen kalır). */
export function txComments(pgn: string, lang: Lang): string {
  if (lang === 'tr') return pgn
  return pgn.replace(/\{([^}]*)\}/g, (_m, c: string) => `{${tx(c.trim(), lang)}}`)
}

/** Bir dizinin her metnini çevirir. */
export const txAll = (list: readonly string[], lang: Lang): string[] => list.map((s) => tx(s, lang))

const memo = new WeakMap<object, Partial<Record<Lang, unknown>>>()

/**
 * Bir içerik nesnesinin (ders, kurs, alıştırma…) belirtilen alanlarını derinlemesine çevirir.
 * `fields` içindeki adlara sahip metin ya da metin dizisi alanları çevrilir; diğerleri (FEN, SAN, kimlik) korunur.
 * Sonuç nesne başına önbelleğe alınır, React'te her çizimde yeniden hesaplanmaz.
 */
export function localize<T>(obj: T, lang: Lang, fields: readonly string[] = CONTENT_FIELDS): T {
  if (lang === 'tr' || obj === null || typeof obj !== 'object') return obj
  const cache = memo.get(obj as object)
  if (cache?.[lang]) return cache[lang] as T
  const out = walk(obj, lang, new Set(fields)) as T
  // katalog henüz yüklenmediyse önbelleğe alma (yüklenince çeviriyle yeniden hesaplansın)
  if (hasContentCatalog(lang)) memo.set(obj as object, { ...cache, [lang]: out })
  return out
}

function walk(v: unknown, lang: Lang, fields: Set<string>): unknown {
  if (Array.isArray(v)) return v.map((x) => walk(x, lang, fields))
  if (v === null || typeof v !== 'object') return v
  const out: Record<string, unknown> = {}
  for (const [k, x] of Object.entries(v)) {
    if (fields.has(k) && typeof x === 'string') out[k] = k === 'lines' ? txComments(x, lang) : tx(x, lang)
    else if (fields.has(k) && Array.isArray(x) && x.every((y) => typeof y === 'string'))
      out[k] = k === 'lines' ? x.map((y: string) => txComments(y, lang)) : txAll(x, lang)
    else out[k] = walk(x, lang, fields)
  }
  return out
}

/** İçerik verisinde çevrilen alan adları. */
export const CONTENT_FIELDS = [
  'title',
  'summary',
  'text',
  'success',
  'hint',
  'options',
  'name',
  'desc',
  'intro',
  'tips',
  'def',
  'term',
  'event',
  'white',
  'black',
  'badge',
  'lines'
] as const
