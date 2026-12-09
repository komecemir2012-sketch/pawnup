import type { Lang } from '@shared/lang'
import type { BookId } from './book'

/**
 * Seviyeli botlar (Seviye 1–15). Kullanıcıya yalnızca seviye, ELO ve kısa bir tarz notu gösterilir.
 * Kimlikler (`id`) eski kayıtlarla uyum için değişmez; görünür değildir.
 *
 * Bir bot profili üç şeyi değiştirir:
 *  1) `style` ağırlıkları: motorun en iyi hamlesine yakın (pencere içindeki) adaylar arasında, tarza uyan
 *     hamlelere santipiyon cinsinden bonus verilir (ör. saldırgan bot için şah çeken hamleye +30).
 *  2) `eloShift`: oyunun evresine göre etkin ELO kayması (ör. oyun sonu uzmanı oyun sonunda +300).
 *  3) `book`: açılış kitabından kaç ply boyunca oynayacağı.
 */

export interface StyleWeights {
  /** şah çeken hamle */
  check: number
  /** taş alan hamle */
  capture: number
  /** piyon alan hamle (piyon avcısı) */
  pawnCapture: number
  /** hamle sonrası taşın rakip şaha yakınlığı (kare başına, 3 kare ve daha yakınsa) */
  kingPressure: number
  /** kendi tarafına geri çekilme */
  retreat: number
  /** taşın kendi şahına yakın kalması */
  kingShelter: number
  /** rok */
  castle: number
  /** ilk 12 ply'da vezirle oynama (acemi alışkanlığı) */
  earlyQueen: number
  /** piyon sürme */
  pawnPush: number
  /** eşit değerli taş değişimi (pozitif: değişimi sever, negatif: kaçınır) */
  trade: number
}

export const NO_STYLE: StyleWeights = {
  check: 0,
  capture: 0,
  pawnCapture: 0,
  kingPressure: 0,
  retreat: 0,
  kingShelter: 0,
  castle: 0,
  earlyQueen: 0,
  pawnPush: 0,
  trade: 0
}

export type Phase = 'opening' | 'middlegame' | 'endgame'

export interface BotPersonality {
  id: string
  /** 1–15 arası seviye numarası (özel ELO botu için 0) */
  level: number
  name: string
  elo: number
  color: string
  style: Partial<StyleWeights>
  eloShift?: Partial<Record<Phase, number>>
  book?: BookId
  /** kitaptan en fazla kaç ply (yarım hamle) oynanacak */
  bookPlies?: number
  /** insan benzeri bekleme çarpanı (1 = normal) */
  delayScale?: number
  /** kısa, nesnel oyun tarzı notu */
  note: Record<Lang, string>
}

/** Tüm botlar için tek, nötr avatar rengi. */
export const BOT_COLOR = '#5d6670'

export const PERSONALITIES: readonly BotPersonality[] = [
  {
    id: 'cem',
    level: 1,
    name: 'Seviye 1',
    elo: 400,
    color: BOT_COLOR,
    style: { earlyQueen: 90, capture: 40, check: 25 },
    delayScale: 0.7,
    note: { tr: 'Erken vezir çıkışı, sık taş kaybı', en: 'Early queen moves, frequent blunders', de: 'Frühe Damenzüge, häufige Patzer' }
  },
  {
    id: 'pinar',
    level: 2,
    name: 'Seviye 2',
    elo: 600,
    color: BOT_COLOR,
    style: { pawnCapture: 70, capture: 15 },
    note: { tr: 'Piyon almaya öncelik verir', en: 'Prioritises winning pawns', de: 'Schlägt bevorzugt Bauern' }
  },
  {
    id: 'ali',
    level: 3,
    name: 'Seviye 3',
    elo: 800,
    color: BOT_COLOR,
    style: { check: 35, capture: 15, kingPressure: 10, retreat: -20 },
    note: { tr: 'Saldırgan: şah ve hücum odaklı', en: 'Aggressive: checks and king attacks', de: 'Aggressiv: Schachs und Königsangriff' }
  },
  {
    id: 'tuna',
    level: 4,
    name: 'Seviye 4',
    elo: 1000,
    color: BOT_COLOR,
    style: { retreat: 12, kingShelter: 8, castle: 40, trade: 15, check: -5 },
    note: { tr: 'Savunmacı: erken rok, değişim', en: 'Defensive: early castling, trades', de: 'Defensiv: frühe Rochade, Abtausch' }
  },
  {
    id: 'ece',
    level: 5,
    name: 'Seviye 5',
    elo: 1100,
    color: BOT_COLOR,
    style: { castle: 15 },
    book: 'main',
    bookPlies: 16,
    eloShift: { opening: 500, middlegame: -100, endgame: -150 },
    note: { tr: 'Açılışta güçlü, orta oyunda zayıf', en: 'Strong in the opening, weaker later', de: 'Stark in der Eröffnung, danach schwächer' }
  },
  {
    id: 'hakan',
    level: 6,
    name: 'Seviye 6',
    elo: 1200,
    color: BOT_COLOR,
    style: { capture: 12, check: 15, kingPressure: 5 },
    delayScale: 0.3,
    note: { tr: 'Hızlı oynar, taktik odaklı', en: 'Fast, tactical', de: 'Schnell, taktisch' }
  },
  {
    id: 'kerem',
    level: 7,
    name: 'Seviye 7',
    elo: 1300,
    color: BOT_COLOR,
    style: { trade: 20, kingShelter: 4 },
    eloShift: { opening: -100, middlegame: -150, endgame: 350 },
    note: { tr: 'Oyun sonunda güçlü', en: 'Strong in the endgame', de: 'Stark im Endspiel' }
  },
  {
    id: 'selin',
    level: 8,
    name: 'Seviye 8',
    elo: 1450,
    color: BOT_COLOR,
    style: { castle: 25, kingShelter: 5, pawnPush: -5 },
    book: 'main',
    bookPlies: 8,
    note: { tr: 'Pozisyonel, sağlam yapı', en: 'Positional, solid structure', de: 'Positionell, solide Struktur' }
  },
  {
    id: 'firat',
    level: 9,
    name: 'Seviye 9',
    elo: 1600,
    color: BOT_COLOR,
    style: { check: 30, kingPressure: 14, capture: 5, retreat: -15, trade: -15 },
    note: { tr: 'Saldırgan, materyal feda eder', en: 'Aggressive, sacrifices material', de: 'Aggressiv, opfert Material' }
  },
  {
    id: 'gizem',
    level: 10,
    name: 'Seviye 10',
    elo: 1700,
    color: BOT_COLOR,
    style: { check: 20, kingPressure: 10, retreat: -10 },
    book: 'gambit',
    bookPlies: 14,
    note: { tr: 'Gambit açılışları oynar', en: 'Plays gambit openings', de: 'Spielt Gambit-Eröffnungen' }
  },
  {
    id: 'peri',
    level: 11,
    name: 'Seviye 11',
    elo: 1850,
    color: BOT_COLOR,
    style: { castle: 10 },
    book: 'main',
    bookPlies: 20,
    note: { tr: 'Klasik ilkeler, geniş açılış bilgisi', en: 'Classical principles, wide opening book', de: 'Klassische Prinzipien, breites Eröffnungswissen' }
  },
  {
    id: 'ugur',
    level: 12,
    name: 'Seviye 12',
    elo: 2000,
    color: BOT_COLOR,
    style: {},
    book: 'main',
    bookPlies: 12,
    note: { tr: 'Dengeli', en: 'Balanced', de: 'Ausgewogen' }
  },
  {
    id: 'duvar',
    level: 13,
    name: 'Seviye 13',
    elo: 2200,
    color: BOT_COLOR,
    style: { retreat: 6, kingShelter: 6, trade: 12, castle: 20 },
    eloShift: { endgame: 150 },
    note: { tr: 'Sağlam savunma, güçlü oyun sonu', en: 'Solid defence, strong endgame', de: 'Solide Verteidigung, starkes Endspiel' }
  },
  {
    id: 'bora',
    level: 14,
    name: 'Seviye 14',
    elo: 2500,
    color: BOT_COLOR,
    style: {},
    book: 'main',
    bookPlies: 16,
    note: { tr: 'Dengeli, derin hesap', en: 'Balanced, deep calculation', de: 'Ausgewogen, tiefe Berechnung' }
  },
  {
    id: 'makine',
    level: 15,
    name: 'Seviye 15',
    elo: 3000,
    color: BOT_COLOR,
    style: {},
    note: { tr: 'Tam güç', en: 'Full strength', de: 'Volle Stärke' }
  }
]

export const CUSTOM_BOT_ID = 'custom'

export function getPersonality(id: string | null | undefined): BotPersonality | undefined {
  return PERSONALITIES.find((p) => p.id === id)
}

/** Kaydırıcıyla seçilen özel ELO için tarzsız bot. */
export function customBot(elo: number): BotPersonality {
  return {
    id: CUSTOM_BOT_ID,
    level: 0,
    name: `Bot ${elo}`,
    elo,
    color: BOT_COLOR,
    style: {},
    note: { tr: 'Tarzsız, seçilen ELO gücünde', en: 'No particular style, at the chosen Elo', de: 'Ohne besonderen Stil, in der gewählten Elo-Stärke' }
  }
}

export const styleOf = (p: BotPersonality): StyleWeights => ({ ...NO_STYLE, ...p.style })
