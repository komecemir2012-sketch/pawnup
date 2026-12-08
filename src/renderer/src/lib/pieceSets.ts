import cburnettCss from 'chessground/assets/chessground.cburnett.css?raw'
import type { PieceSetId } from '@/store/settings'

/**
 * Taş setleri. Her set, "rol.renk" → CSS `url(...)` eşlemesidir; hem tahta için
 * (`.cg-wrap piece.<rol>.<renk>`) hem de tahta dışı küçük taş simgeleri için (`.pc.<rol>.<renk>`)
 * tek bir <style> etiketi üretilir. Hiçbir görsel dosya yok, her şey kodda üretilir:
 *  - cburnett: chessground'un CSS'indeki gömülü SVG'ler (Colin M.L. Burnett, GPL-2.0+; bkz. LICENSES/)
 *  - wood:     aynı çizimlerin sıcak renklere boyanmış türevi (GPL-2.0+)
 *  - glyph:    Unicode satranç simgeleri, sistem yazı tipiyle çizilir (özgün)
 *  - letter:   Türkçe taş harfli pullar — Ş V K F A P (özgün)
 */
type Urls = Record<string, string>

const ROLES = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'] as const
const COLORS = ['white', 'black'] as const

/** cburnett CSS'inden "rol.renk" → ham SVG metni */
function cburnettSvgs(): Record<string, string> {
  const out: Record<string, string> = {}
  const re = /\.cg-wrap piece\.(\w+)\.(white|black)\s*\{\s*background-image:\s*url\(['"]?data:image\/svg\+xml;base64,([^'")]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(cburnettCss))) out[`${m[1]}.${m[2]}`] = atob(m[3])
  return out
}

const svgUrl = (svg: string): string => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`

const mapSvgs = (fn: (key: string, svg: string) => string): Urls =>
  Object.fromEntries(Object.entries(cburnettSvgs()).map(([key, svg]) => [key, svgUrl(fn(key, svg))]))

const WOOD_WHITE: Record<string, string> = { '#fff': '#f6e6c8', '#000': '#5a3519' }
const WOOD_BLACK: Record<string, string> = { '#000': '#3d2210', '#ececec': '#e3c492', '#fff': '#e3c492' }

function recolor(svg: string, map: Record<string, string>): string {
  return svg.replace(/#[0-9a-fA-F]{3,6}\b/g, (c) => map[c.toLowerCase()] ?? c)
}

const GLYPH: Record<string, string> = { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' }
const GLYPH_FONT = "'Segoe UI Symbol','Noto Sans Symbols 2','DejaVu Sans','Arial Unicode MS',sans-serif"

function glyphSvg(role: string, color: string): string {
  const [fill, stroke] = color === 'white' ? ['#fbfbf7', '#1b1b1b'] : ['#1f1f1f', '#e9e9e2']
  // U+FE0E: emoji yerine metin biçimi
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45">` +
    `<text x="22.5" y="36.5" text-anchor="middle" font-size="38" font-family="${GLYPH_FONT}" ` +
    `fill="${fill}" stroke="${stroke}" stroke-width="${color === 'white' ? 1.5 : 0.9}" stroke-linejoin="round" paint-order="stroke">` +
    `${GLYPH[role]}︎</text></svg>`
  )
}

/** Türkçe notasyon harfleri: Şah, Vezir, Kale, Fil, At, Piyon */
export const LETTER: Record<string, string> = { king: 'Ş', queen: 'V', rook: 'K', bishop: 'F', knight: 'A', pawn: 'P' }

function letterSvg(role: string, color: string): string {
  const [disc, ink, ring] = color === 'white' ? ['#fbfaf5', '#232323', '#232323'] : ['#2b2b2b', '#f4f2ea', '#f4f2ea']
  const r = role === 'pawn' ? 14 : 17.5
  const size = role === 'pawn' ? 18 : 24
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45">` +
    `<circle cx="22.5" cy="22.5" r="${r}" fill="${disc}" stroke="${ring}" stroke-width="1.6"/>` +
    `<text x="22.5" y="${22.5 + size * 0.36}" text-anchor="middle" font-size="${size}" font-weight="700" ` +
    `font-family="'Segoe UI',Arial,sans-serif" fill="${ink}">${LETTER[role]}</text></svg>`
  )
}

const generated = (fn: (role: string, color: string) => string): Urls => {
  const out: Urls = {}
  for (const role of ROLES) for (const color of COLORS) out[`${role}.${color}`] = svgUrl(fn(role, color))
  return out
}

const SETS: Record<PieceSetId, () => Urls> = {
  cburnett: () => mapSvgs((_key, svg) => svg),
  wood: () => mapSvgs((key, svg) => recolor(svg, key.endsWith('.white') ? WOOD_WHITE : WOOD_BLACK)),
  glyph: () => generated(glyphSvg),
  letter: () => generated(letterSvg)
}

const urlCache = new Map<PieceSetId, Urls>()

export function pieceSetUrls(id: PieceSetId): Urls {
  let urls = urlCache.get(id)
  if (!urls) {
    urls = (SETS[id] ?? SETS.cburnett)()
    urlCache.set(id, urls)
  }
  return urls
}

/** Ayarlar ekranındaki önizleme için tek taşın görseli */
export function pieceUrl(id: PieceSetId, role: string, color: 'white' | 'black'): string {
  return pieceSetUrls(id)[`${role}.${color}`] ?? ''
}

export function pieceSetCss(id: PieceSetId): string {
  return Object.entries(pieceSetUrls(id))
    .map(([key, url]) => `.cg-wrap piece.${key}, .pc.${key} { background-image: ${url}; }`)
    .join('\n')
}

export function applyPieceSet(id: PieceSetId): void {
  let el = document.getElementById('hamle-piece-set') as HTMLStyleElement | null
  if (!el) {
    el = document.createElement('style')
    el.id = 'hamle-piece-set'
    document.head.appendChild(el)
  }
  el.textContent = pieceSetCss(id)
  document.documentElement.dataset.pieceSet = id
}

export const ROLE_OF: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
