import type { Lang } from './lang'

export type Notation = 'letters' | 'figurine'

/** SAN taş harfleri (İngilizce) → dile göre harf. Piyon harfsizdir. */
const LETTERS: Record<Lang, Record<string, string>> = {
  tr: { K: 'Ş', Q: 'V', R: 'K', B: 'F', N: 'A' },
  en: { K: 'K', Q: 'Q', R: 'R', B: 'B', N: 'N' },
  de: { K: 'K', Q: 'D', R: 'T', B: 'L', N: 'S' }
}
const FIGURINE: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' }

/**
 * Bir SAN hamlesini (ya da boşlukla ayrılmış hamle dizisini) görüntü biçimine çevirir.
 * Yalnızca taş harfleri değişir: baştaki taş harfi ve terfi (=Q). Kare adları, rok (O-O) ve işaretler aynen kalır.
 */
export function formatSan(san: string, lang: Lang, mode: Notation): string {
  const map = mode === 'figurine' ? FIGURINE : LETTERS[lang] ?? LETTERS.en
  if (mode === 'letters' && lang === 'en') return san
  return san.replace(/(^|[\s.])([KQRBN])(?=[a-h1-8x])|=([QRBN])/g, (_m, pre: string | undefined, piece: string | undefined, promo: string | undefined) =>
    promo ? `=${map[promo]}` : `${pre}${map[piece as string]}`
  )
}

