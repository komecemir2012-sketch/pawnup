import cburnettCss from 'chessground/assets/chessground.cburnett.css?raw'
import type { PieceSetId } from '@/store/settings'

/**
 * Taş setleri. chessground'un cburnett CSS'indeki gömülü SVG'ler okunur ve hem tahta için
 * (`.cg-wrap piece.<rol>.<renk>`) hem de tahta dışı küçük taş simgeleri için (`.pc.<rol>.<renk>`)
 * tek bir <style> etiketi üretilir. cburnett: Colin M.L. Burnett, GPL-2.0+ (bkz. LICENSES/).
 */
type Urls = Record<string, string>

function extract(css: string): Urls {
  const out: Urls = {}
  const re = /\.cg-wrap piece\.(\w+)\.(white|black)\s*\{\s*background-image:\s*(url\([^)]*\))/g
  let m: RegExpExecArray | null
  while ((m = re.exec(css))) out[`${m[1]}.${m[2]}`] = m[3]
  return out
}

const SETS: Record<PieceSetId, () => Urls> = {
  cburnett: () => extract(cburnettCss)
}

const cache = new Map<PieceSetId, string>()

export function pieceSetCss(id: PieceSetId): string {
  const hit = cache.get(id)
  if (hit) return hit
  const urls = (SETS[id] ?? SETS.cburnett)()
  const css = Object.entries(urls)
    .map(([key, url]) => `.cg-wrap piece.${key}, .pc.${key} { background-image: ${url}; }`)
    .join('\n')
  cache.set(id, css)
  return css
}

export function applyPieceSet(id: PieceSetId): void {
  let el = document.getElementById('hamle-piece-set') as HTMLStyleElement | null
  if (!el) {
    el = document.createElement('style')
    el.id = 'hamle-piece-set'
    document.head.appendChild(el)
  }
  el.textContent = pieceSetCss(id)
}

export const ROLE_OF: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
