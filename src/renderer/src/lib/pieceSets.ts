import type { Lang } from '@shared/lang'
import cburnettCss from 'chessground/assets/chessground.cburnett.css?raw'
import type { PieceSetId } from '@/store/settings'

/**
 * Taş setleri. Her set, "rol.renk" → CSS `url(...)` eşlemesidir; hem tahta için
 * (`.cg-wrap piece.<rol>.<renk>`) hem de tahta dışı küçük taş simgeleri için (`.pc.<rol>.<renk>`)
 * tek bir <style> etiketi üretilir. Hiçbir görsel dosya yok, her şey kodda üretilir:
 *  - cburnett: chessground'un CSS'indeki gömülü SVG'ler (Colin M.L. Burnett, GPL-2.0+; bkz. LICENSES/)
 *  - wood:     aynı çizimlerin sıcak renklere boyanmış türevi (GPL-2.0+)
 *  - glyph:    Unicode satranç simgeleri, sistem yazı tipiyle çizilir (özgün)
 *  - pawnup:   PawnUp'ın kendi seti: kalın kontur + sağ/alt kenarda iç gölge (özgün, varsayılan)
 *  - simple:   PawnUp'ın ilk seti: sade, geometrik siluetler (özgün)
 *  - merida:   Armando Hernandez Marroquin, GPL-2.0+ (SVG'ler `assets/pieces/merida`, Lichess'ten)
 *  - celtic:   Maurizio Monge, MIT (SVG'ler `assets/pieces/celtic`, Lichess'ten; LICENSES/chess-art-MIT.txt)
 *  - letter:   dile göre taş harfli pullar — TR Ş V K F A P, EN K Q R B N P, DE K D T L S B (özgün)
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

/** Dosyadan gelen setler: `assets/pieces/<set>/<wK|bQ…>.svg` */
const FILE_SVGS = import.meta.glob('../assets/pieces/*/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const ROLE_LETTER: Record<string, string> = { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P' }

function fileSet(dir: string): Urls {
  const out: Urls = {}
  for (const role of ROLES)
    for (const color of COLORS) {
      const svg = FILE_SVGS[`../assets/pieces/${dir}/${color[0]}${ROLE_LETTER[role]}.svg`]
      if (svg) out[`${role}.${color}`] = svgUrl(svg)
    }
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

/** Dile göre notasyon harfleri (TR: Şah Vezir Kale Fil At Piyon; DE: König Dame Turm Läufer Springer Bauer) */
export const LETTERS: Record<Lang, Record<string, string>> = {
  tr: { king: 'Ş', queen: 'V', rook: 'K', bishop: 'F', knight: 'A', pawn: 'P' },
  en: { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P' },
  de: { king: 'K', queen: 'D', rook: 'T', bishop: 'L', knight: 'S', pawn: 'B' }
}

const letterSvg = (lang: Lang) => (role: string, color: string): string => {
  const LETTER = LETTERS[lang] ?? LETTERS.tr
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


/**
 * PawnUp taş seti (özgün çizim, 2026-12-11). viewBox 100×100; her taş, arkadan öne çizilen
 * parçalardan oluşur. Her parça: gölge rengiyle dolgu → kendi şekline kırpılmış, sola-yukarı
 * kaydırılmış ana renk (sağ/alt kenarda konturu izleyen iç gölge kalır) → kalın kontur.
 */
const pr = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
  `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
const pc = (cx: number, cy: number, r: number): string =>
  `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`
const P_BASE = pr(21, 78, 58, 12, 5)
const P_FOOT = 'M36 66C35 72 32 76 29 80H71C68 76 65 72 64 66Z'

const PRO: Record<string, { parts: string[]; detail?: (ink: string) => string }> = {
  pawn: { parts: ['M39 50C40 62 34 71 29 80H71C66 71 60 62 61 50Z', pr(34, 44, 32, 8, 4), pc(50, 30, 13), pr(26, 78, 48, 11, 5)] },
  rook: {
    parts: ['M33 46 31 80H69L67 46Z', 'M26 16H37V25H45V16H55V25H63V16H74V36L67 46H33L26 36Z', pr(29, 42, 42, 8, 3), P_BASE]
  },
  bishop: {
    parts: [
      'M41 58C41 68 36 74 31 80H69C64 74 59 68 59 58Z',
      pc(50, 12, 5.5),
      'M50 17C65 28 70 42 63 54H37C30 42 35 28 50 17Z',
      pr(34, 51, 32, 9, 4),
      P_BASE
    ],
    detail: (ink) => `<path d="M57 29 48 41" stroke="${ink}" stroke-width="4.2" stroke-linecap="round"/>`
  },
  knight: {
    parts: [
      'M30 80C31 70 37 63 46 58C40 59 34 61 29 62C24 63 20 60 19 55C18 51 21 47 25 44L39 27C41 23 44 20 48 17L50 8L57 15' +
        'C70 18 78 31 79 47C80 61 77 72 75 80Z',
      P_BASE
    ],
    detail: (ink) =>
      `<circle cx="43" cy="31" r="3.4" fill="${ink}"/><circle cx="25.5" cy="53" r="2" fill="${ink}"/>` +
      `<path d="M60 21C69 28 73 40 72 56" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`
  },
  queen: {
    parts: [
      P_FOOT,
      'M32 62 23 32 34 46 37 23 45 42 50 19 55 42 63 23 66 46 77 32 68 62Z',
      pc(23, 29, 4.4),
      pc(37, 21, 4.4),
      pc(50, 16, 4.4),
      pc(63, 21, 4.4),
      pc(77, 29, 4.4),
      pr(30, 58, 40, 9, 4),
      P_BASE
    ]
  },
  king: {
    parts: [
      P_FOOT,
      'M46.5 6H53.5V13H60V20H53.5V28H46.5V20H40V13H46.5Z',
      'M31 60C22 47 26 31 38 31C44 31 48 35 50 40C52 35 56 31 62 31C74 31 78 47 69 60Z',
      pr(29, 57, 42, 9, 4),
      P_BASE
    ],
    detail: (ink) => `<path d="M50 40V58" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/>`
  }
}

const PRO_COLORS = {
  white: { base: '#fbfaff', shade: '#d6cfe6', ink: '#2a2438' },
  black: { base: '#5d5769', shade: '#444050', ink: '#1b1822' }
}

function pawnupSvg(role: string, color: string): string {
  const c = PRO_COLORS[color === 'white' ? 'white' : 'black']
  const piece = PRO[role]
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 2 92 92"><defs>`
  piece.parts.forEach((d, i) => (svg += `<clipPath id="c${i}"><path d="${d}"/></clipPath>`))
  svg += '</defs>'
  piece.parts.forEach((d, i) => {
    svg +=
      `<path d="${d}" fill="${c.shade}"/>` +
      `<g clip-path="url(#c${i})"><path d="${d}" fill="${c.base}" transform="translate(-5 -2)"/></g>` +
      `<path d="${d}" fill="none" stroke="${c.ink}" stroke-width="3.6" stroke-linejoin="round"/>`
  })
  return svg + (piece.detail?.(c.ink) ?? '') + '</svg>'
}

/**
 * İlk PawnUp seti ("Sade"). viewBox 45×45; her taş: gövde + yaka + ortak kaide.
 * Beyaz: açık leylak dolgu + koyu mor kontur; siyah: koyu mor dolgu + açık ayrıntı.
 */
const PU_BASE = '<rect x="10.5" y="35.5" width="24" height="5" rx="2.2"/>'
const PU_SHAPES: Record<string, (detail: string) => string> = {
  pawn: () =>
    '<path d="M16.5 36C18 30.5 19.4 26.5 19.9 23h5.2c.5 3.5 1.9 7.5 3.4 13z"/>' +
    '<rect x="16.8" y="20.6" width="11.4" height="3" rx="1.5"/>' +
    '<circle cx="22.5" cy="14.6" r="5.6"/>',
  rook: () =>
    '<path d="M15.5 36 17 19h11l1.5 17z"/>' +
    '<path d="M13.8 10.5h3.9v3h3v-3h3.6v3h3v-3h3.9V19H13.8z"/>',
  bishop: (d) =>
    '<path d="M18 36c1-5 2-7.5 2.3-10h4.4c.3 2.5 1.3 5 2.3 10z"/>' +
    '<rect x="17.3" y="25" width="10.4" height="2.8" rx="1.4"/>' +
    '<path d="M22.5 7.8c5 4.6 7.2 9.2 6.7 13.5-.4 2.7-2.9 4.2-6.7 4.2s-6.3-1.5-6.7-4.2c-.5-4.3 1.7-8.9 6.7-13.5z"/>' +
    '<circle cx="22.5" cy="6" r="2.1"/>' +
    `<path d="M25 13.2l-4.4 5.6" fill="none" stroke="${d}" stroke-width="1.8" stroke-linecap="round"/>`,
  knight: (d) =>
    '<path d="M15.2 36c-.3-6.3 1.8-10.4 5.2-13.2-2.6-.5-5 .4-6.8 2.1l-2.4-3.1c2.6-5 6.7-9.4 11-11.4l.4-3.3 3.3 2.7c5.4 1.6 8.2 7.3 8.2 14.6 0 4.6-.7 8.6-1.4 11.6z"/>' +
    `<circle cx="21.6" cy="14.3" r="1.5" fill="${d}" stroke="none"/>` +
    `<path d="M27.6 12.6c2.2 2.6 3.2 6.2 3.1 10.2" fill="none" stroke="${d}" stroke-width="1.5" stroke-linecap="round"/>`,
  queen: () =>
    '<path d="M14.2 36c1-5.6 2-9 3-12h10.6c1 3 2 6.4 3 12z"/>' +
    '<rect x="16" y="21.8" width="13" height="3" rx="1.5"/>' +
    '<path d="M12.6 13.2 16.6 22.5h11.8l4-9.3-5.5 5.2-4.4-7.6-4.4 7.6z"/>' +
    '<circle cx="12.4" cy="12" r="2.1"/><circle cx="22.5" cy="9" r="2.1"/><circle cx="32.6" cy="12" r="2.1"/>',
  king: () =>
    '<path d="M14.2 36c1-5.6 2-9 3-12h10.6c1 3 2 6.4 3 12z"/>' +
    '<rect x="16" y="21.8" width="13" height="3" rx="1.5"/>' +
    '<path d="M15.6 22.2c-1.2-5.4 2-9.9 6.9-9.9s8.1 4.5 6.9 9.9z"/>' +
    '<path d="M21.3 3.6h2.4v2.6h2.6v2.4h-2.6v3.6h-2.4V8.6h-2.6V6.2h2.6z"/>'
}

function simpleSvg(role: string, color: string): string {
  const [fill, stroke, detail] = color === 'white' ? ['#faf8ff', '#2b1f47', '#2b1f47'] : ['#2b1f47', '#0f0a1c', '#d9cff5']
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45">` +
    `<g fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round">` +
    PU_SHAPES[role](detail) +
    PU_BASE +
    `</g></svg>`
  )
}

const generated = (fn: (role: string, color: string) => string): Urls => {
  const out: Urls = {}
  for (const role of ROLES) for (const color of COLORS) out[`${role}.${color}`] = svgUrl(fn(role, color))
  return out
}

const SETS: Record<PieceSetId, (lang: Lang) => Urls> = {
  pawnup: () => generated(pawnupSvg),
  merida: () => fileSet('merida'),
  celtic: () => fileSet('celtic'),
  simple: () => generated(simpleSvg),
  cburnett: () => mapSvgs((_key, svg) => svg),
  wood: () => mapSvgs((key, svg) => recolor(svg, key.endsWith('.white') ? WOOD_WHITE : WOOD_BLACK)),
  glyph: () => generated(glyphSvg),
  letter: (lang) => generated(letterSvg(lang))
}

const urlCache = new Map<string, Urls>()

/** Taş seti görselleri; yalnızca `letter` seti dile bağlıdır. */
export function pieceSetUrls(id: PieceSetId, lang: Lang = 'tr'): Urls {
  const key = id === 'letter' ? `${id}:${lang}` : id
  let urls = urlCache.get(key)
  if (!urls) {
    urls = (SETS[id] ?? SETS.pawnup)(lang)
    urlCache.set(key, urls)
  }
  return urls
}

/** Ayarlar ekranındaki önizleme için tek taşın görseli */
export function pieceUrl(id: PieceSetId, role: string, color: 'white' | 'black', lang: Lang = 'tr'): string {
  return pieceSetUrls(id, lang)[`${role}.${color}`] ?? ''
}

export function pieceSetCss(id: PieceSetId, lang: Lang = 'tr'): string {
  return Object.entries(pieceSetUrls(id, lang))
    .map(([key, url]) => `.cg-wrap piece.${key}, .pc.${key} { background-image: ${url}; }`)
    .join('\n')
}

export function applyPieceSet(id: PieceSetId, lang: Lang = 'tr'): void {
  let el = document.getElementById('hamle-piece-set') as HTMLStyleElement | null
  if (!el) {
    el = document.createElement('style')
    el.id = 'hamle-piece-set'
    document.head.appendChild(el)
  }
  el.textContent = pieceSetCss(id, lang)
  document.documentElement.dataset.pieceSet = id
}

/** Test/önizleme için ham SVG */
export const pawnupPieceSvg = pawnupSvg

export const ROLE_OF: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
