/**
 * Açılış adları (Lichess chess-openings, CC0) — `scripts/build-openings.mjs` ile üretilen
 * `data/openings.json` üzerinden arama.
 *  - Ad: oyunun ulaştığı en derin adlandırılmış pozisyon (EPD ile; transpozisyonlar da yakalanır).
 *  - Kitap hamlesi: oyunun başından itibaren hamle dizisi bir açılış satırının öneki olduğu sürece
 *    ya da varılan pozisyon adlandırılmış bir açılış pozisyonu olduğu sürece.
 */
import { Chess } from 'chess.js'
import RAW from './data/openings.json'

export interface OpeningEntry {
  eco: string
  name: string
  /** Başlangıçtan itibaren UCI hamleler */
  uci: string[]
  epd: string
}

export interface OpeningMatch {
  eco: string
  name: string
  /** Eşleşen pozisyona kadar oynanan yarım hamle sayısı */
  ply: number
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

type Row = [string, string, string, string]

let entries: OpeningEntry[] | null = null
let byEpd: Map<string, OpeningEntry> | null = null
let prefixes: Set<string> | null = null

export function openingEntries(): OpeningEntry[] {
  if (!entries) {
    entries = (RAW as Row[]).map(([eco, name, uci, epd]) => ({ eco, name, uci: uci.split(' '), epd }))
  }
  return entries
}

function index(): { byEpd: Map<string, OpeningEntry>; prefixes: Set<string> } {
  if (!byEpd || !prefixes) {
    byEpd = new Map()
    prefixes = new Set()
    for (const e of openingEntries()) {
      byEpd.set(e.epd, e)
      let key = ''
      for (const m of e.uci) {
        key = key ? `${key} ${m}` : m
        prefixes.add(key)
      }
    }
  }
  return { byEpd, prefixes }
}

/** FEN'in ilk dört alanı (taşlar, sıra, rok, geçerken alma) — chess.js ile üretilmiş FEN beklenir. */
export const epdOf = (fen: string): string => fen.split(' ').slice(0, 4).join(' ')

export function openingAt(fen: string): OpeningEntry | null {
  return index().byEpd.get(epdOf(fen)) ?? null
}

/**
 * Bir hamle dizisinin açılış bilgisi. `fens[i]` = i. hamleden SONRAKİ pozisyon (chess.js FEN'i).
 * Başlangıç pozisyonu standart değilse kitap/ad aranmaz.
 */
export function classifyOpening(
  startFen: string | null | undefined,
  uci: string[],
  fens: string[]
): { opening: OpeningMatch | null; bookPlies: number } {
  if (startFen && epdOf(startFen) !== epdOf(START_FEN)) return { opening: null, bookPlies: 0 }
  const { byEpd, prefixes } = index()
  let opening: OpeningMatch | null = null
  let bookPlies = 0
  let inBook = true
  let key = ''
  for (let i = 0; i < uci.length && i < 40; i++) {
    key = key ? `${key} ${uci[i]}` : uci[i]
    const named = byEpd.get(epdOf(fens[i]))
    if (named) opening = { eco: named.eco, name: named.name, ply: i + 1 }
    if (inBook && (prefixes.has(key) || named)) bookPlies = i + 1
    else inBook = false
    if (!inBook && i > bookPlies + 12) break
  }
  return { opening, bookPlies }
}

/** UCI dizisinden pozisyonları üretip açılışı bulur (kayıt sırasında kullanılır). */
export function detectOpening(startFen: string | null | undefined, uci: string[]): OpeningMatch | null {
  const chess = new Chess(startFen ?? undefined)
  const fens: string[] = []
  for (const m of uci.slice(0, 40)) {
    try {
      chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
    } catch {
      break
    }
    fens.push(chess.fen())
  }
  return classifyOpening(startFen, uci.slice(0, fens.length), fens).opening
}

// ---------------------------------------------------------------------------
// Türkçe ad: yaygın aile adları ve terimler çevrilir, özel adlar (Najdorf, Morphy…) korunur.

const PHRASES: [string, string][] = [
  ["Queen's Gambit Declined", 'Vezir Gambiti Reddi'],
  ["Queen's Gambit Accepted", 'Vezir Gambiti Kabulü'],
  ["Queen's Gambit", 'Vezir Gambiti'],
  ["King's Gambit Accepted", 'Şah Gambiti Kabulü'],
  ["King's Gambit Declined", 'Şah Gambiti Reddi'],
  ["King's Gambit", 'Şah Gambiti'],
  ["King's Indian Defense", 'Kral Hint Savunması'],
  ["King's Indian Attack", 'Kral Hint Saldırısı'],
  ["Queen's Indian Defense", 'Vezir Hint Savunması'],
  ["Queen's Pawn Game", 'Vezir Piyonu Oyunu'],
  ["King's Pawn Game", 'Şah Piyonu Oyunu'],
  ["King's Pawn Opening", 'Şah Piyonu Açılışı'],
  ["Bishop's Opening", 'Fil Açılışı'],
  ["Petrov's Defense", 'Petrov Savunması'],
  ['Nimzo-Indian Defense', 'Nimzo-Hint Savunması'],
  ['Bogo-Indian Defense', 'Bogo-Hint Savunması'],
  ['Old Indian Defense', 'Eski Hint Savunması'],
  ['Indian Defense', 'Hint Savunması'],
  ['Sicilian Defense', 'Sicilya Savunması'],
  ['French Defense', 'Fransız Savunması'],
  ['Caro-Kann Defense', 'Caro-Kann Savunması'],
  ['Scandinavian Defense', 'İskandinav Savunması'],
  ['Dutch Defense', 'Hollanda Savunması'],
  ['Semi-Slav Defense', 'Yarı Slav Savunması'],
  ['Slav Defense', 'Slav Savunması'],
  ['Pirc Defense', 'Pirc Savunması'],
  ['Alekhine Defense', 'Alekhine Savunması'],
  ['Modern Defense', 'Modern Savunma'],
  ['Philidor Defense', 'Philidor Savunması'],
  ['Two Knights Defense', 'İki At Savunması'],
  ['Four Knights Game', 'Dört At Oyunu'],
  ['Three Knights Opening', 'Üç At Açılışı'],
  ['Italian Game', 'İtalyan Oyunu'],
  ['Scotch Game', 'İskoç Oyunu'],
  ['Vienna Game', 'Viyana Oyunu'],
  ['Russian Game', 'Rus Oyunu (Petrov)'],
  ['Center Game', 'Merkez Oyunu'],
  ['Ruy Lopez', 'İspanyol Açılışı'],
  ['English Opening', 'İngiliz Açılışı'],
  ['Catalan Opening', 'Katalan Açılışı'],
  ['London System', 'Londra Sistemi'],
  ['Colle System', 'Colle Sistemi'],
  ['Stonewall Attack', 'Taş Duvar Saldırısı'],
  ['Torre Attack', 'Torre Saldırısı'],
  ['Trompowsky Attack', 'Trompowsky Saldırısı'],
  ['Benoni Defense', 'Benoni Savunması'],
  ['Benko Gambit', 'Benko Gambiti'],
  ['Budapest Defense', 'Budapeşte Savunması'],
  ['Grünfeld Defense', 'Grünfeld Savunması'],
  ['Tarrasch Defense', 'Tarrasch Savunması'],
  ['Owen Defense', 'Owen Savunması'],
  ['Nimzowitsch Defense', 'Nimzowitsch Savunması'],
  ['Bird Opening', 'Bird Açılışı'],
  ['Réti Opening', 'Réti Açılışı'],
  ['Zukertort Opening', 'Zukertort Açılışı'],
  ['Polish Opening', 'Polonya Açılışı'],
  ['Hungarian Opening', 'Macar Açılışı'],
  ['Danish Gambit', 'Danimarka Gambiti'],
  ['Latvian Gambit', 'Letonya Gambiti'],
  ['Englund Gambit', 'Englund Gambiti'],
  ['Evans Gambit', 'Evans Gambiti'],
  ['Ponziani Opening', 'Ponziani Açılışı'],
  ['Elephant Gambit', 'Fil Gambiti (Elephant)'],
  ['Exchange Variation', 'Değişim Varyantı'],
  ['Advance Variation', 'İlerleme Varyantı'],
  ['Classical Variation', 'Klasik Varyant'],
  ['Closed Variation', 'Kapalı Varyant'],
  ['Open Variation', 'Açık Varyant'],
  ['Main Line', 'Ana Hat'],
  ['Fianchetto Variation', 'Fiyanketo Varyantı']
]

const WORDS: [RegExp, string][] = [
  [/\bVariation\b/g, 'Varyantı'],
  [/\bAttack\b/g, 'Saldırısı'],
  [/\bGambit\b/g, 'Gambiti'],
  [/\bDefense\b/g, 'Savunması'],
  [/\bOpening\b/g, 'Açılışı'],
  [/\bGame\b/g, 'Oyunu'],
  [/\bSystem\b/g, 'Sistemi'],
  [/\bLine\b/g, 'Hattı'],
  [/\bAccepted\b/g, 'Kabulü'],
  [/\bDeclined\b/g, 'Reddi'],
  [/\bDeferred\b/g, 'Ertelenmiş'],
  [/\bRefused\b/g, 'Reddi']
]

export function openingNameTr(name: string): string {
  let s = name
  for (const [en, tr] of PHRASES) s = s.split(en).join(tr)
  for (const [re, tr] of WORDS) s = s.replace(re, tr)
  return s
}

export function openingName(name: string, lang: string): string {
  return lang === 'tr' ? openingNameTr(name) : name
}
