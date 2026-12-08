import type { BookId } from './book'

/**
 * Kişilikli botlar. Tüm isimler ve tanıtımlar kurgusaldır.
 *
 * Bir kişilik üç şeyi değiştirir:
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
  tagline: { tr: string; en: string }
  bio: { tr: string; en: string }
}

export const PERSONALITIES: readonly BotPersonality[] = [
  {
    id: 'cem',
    name: 'Çaylak Cem',
    elo: 400,
    color: '#7cb342',
    style: { earlyQueen: 90, capture: 40, check: 25 },
    delayScale: 0.7,
    tagline: { tr: 'Satranca yeni başladı', en: 'Just started playing' },
    bio: {
      tr: 'Cem taşların nasıl gittiğini yeni öğrendi. Vezirini erkenden oyuna sokmayı ve gördüğü her taşı almayı çok sever. Sık sık taş bırakır — ilk galibiyetin için harika bir rakip.',
      en: 'Cem has just learned how the pieces move. He loves bringing his queen out early and grabbing anything in sight. He often hangs pieces — a great opponent for your first win.'
    }
  },
  {
    id: 'pinar',
    name: 'Piyon Pınar',
    elo: 600,
    color: '#26a69a',
    style: { pawnCapture: 70, capture: 15 },
    tagline: { tr: 'Piyon toplayıcı', en: 'Pawn collector' },
    bio: {
      tr: 'Pınar için her piyon bir hazinedir. Piyon almak uğruna taşlarını geliştirmeyi ve şahını korumayı unutabilir. Açılış ilkelerine uyarsan onu cezalandırabilirsin.',
      en: 'To Pınar every pawn is treasure. She will forget development and king safety to grab one. Follow opening principles and you can punish her.'
    }
  },
  {
    id: 'ali',
    name: 'Atak Ali',
    elo: 800,
    color: '#ef5350',
    style: { check: 35, capture: 15, kingPressure: 10, retreat: -20 },
    tagline: { tr: 'Hep saldırır', en: 'Always attacking' },
    bio: {
      tr: 'Ali geri adım atmayı sevmez. Şah çekebileceği her fırsatı dener, taşlarını rakip şaha doğru yığar. Savunman sağlamsa saldırıları kendi başına dert olur.',
      en: 'Ali hates stepping back. He tries every check he can find and piles his pieces toward your king. If your defence holds, his attacks backfire.'
    }
  },
  {
    id: 'tuna',
    name: 'Temkinli Tuna',
    elo: 1000,
    color: '#5c6bc0',
    style: { retreat: 12, kingShelter: 8, castle: 40, trade: 15, check: -5 },
    tagline: { tr: 'Önce güvenlik', en: 'Safety first' },
    bio: {
      tr: 'Tuna erken rok yapar, taşlarını şahının yakınında tutar ve değişimden hoşlanır. Ona karşı kazanmak için sabırlı plan kurmayı öğrenmen gerekir.',
      en: 'Tuna castles early, keeps pieces near the king and happily trades. Beating her teaches you to build a patient plan.'
    }
  },
  {
    id: 'ece',
    name: 'Ezberci Ece',
    elo: 1100,
    color: '#ab47bc',
    style: { castle: 15 },
    book: 'main',
    bookPlies: 16,
    eloShift: { opening: 500, middlegame: -100, endgame: -150 },
    tagline: { tr: 'Açılışları ezbere bilir', en: 'Knows her openings by heart' },
    bio: {
      tr: 'Ece ana açılış hatlarını ezbere bilir ve ilk 8 hamlede neredeyse hiç hata yapmaz. Ama kitap bitince ne yapacağını pek bilemez — orta oyunda fırsatları kaçırır.',
      en: 'Ece knows the main opening lines by heart and rarely errs in the first 8 moves. Once the book ends she gets lost and misses chances in the middlegame.'
    }
  },
  {
    id: 'hakan',
    name: 'Hızlı Hakan',
    elo: 1200,
    color: '#ffa726',
    style: { capture: 12, check: 15, kingPressure: 5 },
    delayScale: 0.3,
    tagline: { tr: 'Düşünmeden oynar', en: 'Moves on instinct' },
    bio: {
      tr: 'Hakan hamlelerini neredeyse anında yapar. Taktik sezgisi iyidir ama acele ettiği için bazen basit tuzaklara düşer.',
      en: 'Hakan moves almost instantly. His tactical instinct is decent, but his haste makes him fall for simple traps.'
    }
  },
  {
    id: 'kerem',
    name: 'Kale Kerem',
    elo: 1300,
    color: '#8d6e63',
    style: { trade: 20, kingShelter: 4 },
    eloShift: { opening: -100, middlegame: -150, endgame: 350 },
    tagline: { tr: 'Oyun sonu uzmanı', en: 'Endgame specialist' },
    bio: {
      tr: 'Kerem oyunu sadeleştirip oyun sonuna götürmeyi sever; orada çok güçlüdür. Orta oyunda zayıftır — onu yenmek için taşlar tahtadayken saldır.',
      en: 'Kerem simplifies toward the endgame, where he is very strong. He is weak in the middlegame — attack while the pieces are still on the board.'
    }
  },
  {
    id: 'selin',
    name: 'Sabırlı Selin',
    elo: 1450,
    color: '#29b6f6',
    style: { castle: 25, kingShelter: 5, pawnPush: -5 },
    book: 'main',
    bookPlies: 8,
    tagline: { tr: 'Pozisyonel oyuncu', en: 'Positional player' },
    bio: {
      tr: 'Selin acele etmez: sağlam piyon yapısı kurar, taşlarını en iyi karelere yerleştirir ve hatanı bekler. Taktiksel hamlelerle dengesini bozmayı dene.',
      en: 'Selin never rushes: solid pawn structure, pieces on their best squares, waiting for your mistake. Try to unbalance her with tactics.'
    }
  },
  {
    id: 'firat',
    name: 'Fedai Fırat',
    elo: 1600,
    color: '#e53935',
    style: { check: 30, kingPressure: 14, capture: 5, retreat: -15, trade: -15 },
    tagline: { tr: 'Taş feda etmeyi sever', en: 'Loves to sacrifice' },
    bio: {
      tr: 'Fırat için en güzel hamle bir fedadır. Şahına yönelik saldırılarda materyali önemsemez. Soğukkanlı savunursan fazla taşla oyun sonuna geçersin.',
      en: 'For Fırat the most beautiful move is a sacrifice. He ignores material when attacking your king. Defend calmly and you reach an endgame a piece up.'
    }
  },
  {
    id: 'gizem',
    name: 'Gambitçi Gizem',
    elo: 1700,
    color: '#ec407a',
    style: { check: 20, kingPressure: 10, retreat: -10 },
    book: 'gambit',
    bookPlies: 14,
    tagline: { tr: 'Gambit tutkunu', en: 'Gambit enthusiast' },
    bio: {
      tr: 'Gizem Evans, Danimarka ve Şah gambitlerini oynar; siyahla Englund ve Budapeşte\'yi dener. Gambiti kabul edip doğru savunmayı bilmek zorundasın.',
      en: 'Gizem plays the Evans, Danish and King\'s Gambits, and tries the Englund and Budapest with Black. You must know how to accept and defend.'
    }
  },
  {
    id: 'peri',
    name: 'Profesör Peri',
    elo: 1850,
    color: '#7e57c2',
    style: { castle: 10 },
    book: 'main',
    bookPlies: 20,
    tagline: { tr: 'Klasik okul', en: 'Classical school' },
    bio: {
      tr: 'Peri klasik ilkelerle oynar: merkez, gelişim, rok ve plan. Açılış teorisini iyi bilir ve hatalarını hemen cezalandırır.',
      en: 'Peri plays by classical principles: centre, development, castling and a plan. She knows opening theory well and punishes mistakes at once.'
    }
  },
  {
    id: 'ugur',
    name: 'Usta Uğur',
    elo: 2000,
    color: '#43a047',
    style: {},
    book: 'main',
    bookPlies: 12,
    tagline: { tr: 'Dengeli usta', en: 'Balanced master' },
    bio: {
      tr: 'Uğur her alanda dengeli, kulüp birincisi seviyesinde bir oyuncudur. Ona karşı oynamak ciddi bir sınavdır.',
      en: 'Uğur is a balanced club-champion level player. Playing him is a serious test.'
    }
  },
  {
    id: 'duvar',
    name: 'Demir Duvar',
    elo: 2200,
    color: '#607d8b',
    style: { retreat: 6, kingShelter: 6, trade: 12, castle: 20 },
    eloShift: { endgame: 150 },
    tagline: { tr: 'Aşılmaz savunma', en: 'Impenetrable defence' },
    bio: {
      tr: 'Demir Duvar neredeyse hiç taş bırakmaz ve en küçük avantajı oyun sonunda kazanca çevirir. Ondan beraberlik almak bile başarıdır.',
      en: 'The Iron Wall almost never drops material and converts the slightest edge in the endgame. Even a draw against it is an achievement.'
    }
  },
  {
    id: 'bora',
    name: 'Büyükusta Bora',
    elo: 2500,
    color: '#fdd835',
    style: {},
    book: 'main',
    bookPlies: 16,
    tagline: { tr: 'Büyükusta gücü', en: 'Grandmaster strength' },
    bio: {
      tr: 'Bora derin hesap yapar, pozisyonu çok iyi anlar. Ondan bir şey öğrenmek için oyunlarını analiz etmeyi unutma.',
      en: 'Bora calculates deeply and understands positions very well. Analyse your games against him to learn from them.'
    }
  },
  {
    id: 'makine',
    name: 'Makine',
    elo: 3000,
    color: '#90a4ae',
    style: {},
    tagline: { tr: 'Merhamet yok', en: 'No mercy' },
    bio: {
      tr: 'Uygulamadaki en güçlü bot. İnsan seviyesinin çok üstündedir; kazanmak değil, ne kadar dayanabildiğini görmek için oyna.',
      en: 'The strongest bot in the app, far above human level. Play not to win but to see how long you can last.'
    }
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
    name: `Bot ${elo}`,
    elo,
    color: '#81b64c',
    style: {},
    tagline: { tr: 'Ayarlanabilir güç', en: 'Adjustable strength' },
    bio: {
      tr: 'Tarzı olmayan, yalnızca seçtiğin ELO seviyesinde oynayan bot.',
      en: 'A bot with no particular style, playing at the Elo level you choose.'
    }
  }
}

export const styleOf = (p: BotPersonality): StyleWeights => ({ ...NO_STYLE, ...p.style })
