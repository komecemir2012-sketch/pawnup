// Lichess bulmaca temalarının Türkçe/İngilizce adları ve kısa, özgün açıklamaları.
// Listede olmayan bir tema gelirse adı otomatik üretilir (camelCase → kelimeler).
import type { Lang } from '@/store/settings'
import { THEMES_DE } from './themesDe'

export type ThemeGroup = 'motif' | 'mate' | 'phase' | 'goal' | 'length' | 'source'

interface ThemeInfo {
  group: ThemeGroup
  tr: string
  en: string
  descTr?: string
  descEn?: string
}

const T: Record<string, ThemeInfo> = {
  // --- taktik motifler ---
  fork: {
    group: 'motif',
    tr: 'Çatal',
    en: 'Fork',
    descTr: 'Bir taş aynı anda iki veya daha fazla rakip taşa saldırır; rakip hepsini kurtaramaz.',
    descEn: 'One piece attacks two or more enemy pieces at once; not all of them can be saved.'
  },
  pin: {
    group: 'motif',
    tr: 'Açmaz',
    en: 'Pin',
    descTr: 'Bir taş, arkasındaki daha değerli taş (çoğu zaman şah) açıkta kalacağı için hareket edemez ya da etmemelidir.',
    descEn: 'A piece cannot (or should not) move because a more valuable piece behind it would be exposed.'
  },
  skewer: {
    group: 'motif',
    tr: 'Şiş',
    en: 'Skewer',
    descTr: 'Açmazın tersi: önce değerli taşa saldırılır; o kaçınca arkasındaki taş alınır.',
    descEn: 'The reverse of a pin: the valuable piece is attacked first; when it moves, the piece behind falls.'
  },
  discoveredAttack: {
    group: 'motif',
    tr: 'Açarak saldırı',
    en: 'Discovered attack',
    descTr: 'Bir taş çekilerek arkasındaki fil, kale ya da vezirin saldırı hattını açar; iki tehdit birden doğar.',
    descEn: 'Moving one piece opens the line of a bishop, rook or queen behind it, creating two threats at once.'
  },
  discoveredCheck: {
    group: 'motif',
    tr: 'Keşif şahı',
    en: 'Discovered check',
    descTr: 'Çekilen taş arkadaki taşın şah çekmesini sağlar; çekilen taş bu sırada başka bir hedefe saldırabilir.',
    descEn: 'The moving piece uncovers a check from the piece behind it and is free to attack something else.'
  },
  doubleCheck: {
    group: 'motif',
    tr: 'Çifte şah',
    en: 'Double check',
    descTr: 'Şaha aynı anda iki taş şah çeker; araya girmek ya da almak işe yaramaz, şah kaçmak zorundadır.',
    descEn: 'Two pieces give check at once; blocking or capturing cannot help, the king must move.'
  },
  deflection: {
    group: 'motif',
    tr: 'Savunucuyu uzaklaştırma',
    en: 'Deflection',
    descTr: 'Önemli bir kareyi ya da taşı koruyan rakip taşı, görevini bırakmaya zorlamak.',
    descEn: 'Force a defending piece away from the square or piece it has to guard.'
  },
  attraction: {
    group: 'motif',
    tr: 'Çekme',
    en: 'Attraction',
    descTr: 'Bir rakip taşı (çoğu zaman şahı) fedayla kötü bir kareye çekmek.',
    descEn: 'Lure an enemy piece, often the king, onto a bad square, usually with a sacrifice.'
  },
  clearance: {
    group: 'motif',
    tr: 'Hat açma',
    en: 'Clearance',
    descTr: 'Bir kareyi ya da hattı, başka bir taşın kullanabilmesi için tempo kazanarak boşaltmak.',
    descEn: 'Vacate a square or line with tempo so that another piece can use it.'
  },
  interference: {
    group: 'motif',
    tr: 'Araya girme',
    en: 'Interference',
    descTr: 'İki rakip taşın arasına taş sokarak birbirini korumalarını kesmek.',
    descEn: 'Place a piece between two enemy pieces to cut their connection.'
  },
  collinearMove: {
    group: 'motif',
    tr: 'Aynı hatta hamle',
    en: 'Collinear move',
    descTr: 'Taş, kendisiyle aynı hatta duran başka bir taşın gücünü artıracak şekilde o hat üzerinde oynar.',
    descEn: 'A piece moves along a line it shares with another piece, so the two work together on that line.'
  },
  intermezzo: {
    group: 'motif',
    tr: 'Ara hamle',
    en: 'Intermezzo',
    descTr: 'Beklenen hamleyi (çoğu zaman geri almayı) yapmadan önce araya daha güçlü bir tehdit sokmak.',
    descEn: 'Before making the expected move (often a recapture), insert a stronger threat first.'
  },
  xRayAttack: {
    group: 'motif',
    tr: 'X-ışını',
    en: 'X-ray attack',
    descTr: 'Bir taş, arada başka bir taş olsa da hattın ötesindeki kareyi dolaylı olarak kontrol eder.',
    descEn: 'A piece indirectly controls a square beyond another piece on the same line.'
  },
  sacrifice: {
    group: 'motif',
    tr: 'Fedâ',
    en: 'Sacrifice',
    descTr: 'Mat, malzeme ya da güçlü bir saldırı için bilerek malzeme vermek.',
    descEn: 'Give up material on purpose for mate, more material or a strong attack.'
  },
  capturingDefender: {
    group: 'motif',
    tr: 'Savunucuyu alma',
    en: 'Capture the defender',
    descTr: 'Kilit bir taşı ya da kareyi koruyan taşı alarak savunmayı çökertmek.',
    descEn: 'Remove the piece that guards a key piece or square.'
  },
  hangingPiece: {
    group: 'motif',
    tr: 'Korumasız taş',
    en: 'Hanging piece',
    descTr: 'Korunmayan ya da yeterince korunmayan bir taş bedavaya alınabilir.',
    descEn: 'An undefended or insufficiently defended piece can be won for free.'
  },
  trappedPiece: {
    group: 'motif',
    tr: 'Hapsolmuş taş',
    en: 'Trapped piece',
    descTr: 'Kaçacak güvenli karesi kalmayan bir taş kazanılır.',
    descEn: 'A piece with no safe square to go to is won.'
  },
  quietMove: {
    group: 'motif',
    tr: 'Sessiz hamle',
    en: 'Quiet move',
    descTr: 'Şah çekmeyen, taş almayan ama karşı konulamaz bir tehdit hazırlayan sakin hamle.',
    descEn: 'A move without check or capture that prepares an unstoppable threat.'
  },
  defensiveMove: {
    group: 'motif',
    tr: 'Savunma hamlesi',
    en: 'Defensive move',
    descTr: 'Rakibin tehdidini karşılayıp kayıp vermeden dengeyi koruyan hamle.',
    descEn: 'A precise move that parries the threat and avoids losing material.'
  },
  zugzwang: {
    group: 'motif',
    tr: 'Zugzwang',
    en: 'Zugzwang',
    descTr: 'Rakip hamle yapmak zorunda olduğu için pozisyonu kötüleşir; sırası olmasa daha iyi olurdu.',
    descEn: 'The opponent must move, and every move makes their position worse.'
  },
  advancedPawn: {
    group: 'motif',
    tr: 'İlerlemiş piyon',
    en: 'Advanced pawn',
    descTr: 'Terfiye yaklaşmış bir piyonun gücüne dayanan çözüm.',
    descEn: 'The solution relies on a pawn close to promotion.'
  },
  promotion: {
    group: 'motif',
    tr: 'Terfi',
    en: 'Promotion',
    descTr: 'Piyonu son sıraya ulaştırıp terfi ettirmek.',
    descEn: 'Push a pawn to the last rank and promote it.'
  },
  underPromotion: {
    group: 'motif',
    tr: 'Alt terfi',
    en: 'Underpromotion',
    descTr: 'Piyonu vezir yerine at, kale ya da file terfi ettirmek doğru çözümdür.',
    descEn: 'Promoting to a knight, rook or bishop instead of a queen is correct.'
  },
  enPassant: {
    group: 'motif',
    tr: 'Geçerken alma',
    en: 'En passant',
    descTr: 'Çözüm geçerken alma kuralını kullanır.',
    descEn: 'The solution uses the en passant rule.'
  },
  castling: {
    group: 'motif',
    tr: 'Rok',
    en: 'Castling',
    descTr: 'Çözümde rok yapılır.',
    descEn: 'The solution involves castling.'
  },
  exposedKing: {
    group: 'motif',
    tr: 'Açıkta kalan şah',
    en: 'Exposed king',
    descTr: 'Piyon örtüsü zayıflamış, korumasız kalmış şaha saldırı.',
    descEn: 'Attack a king whose pawn shield has been weakened.'
  },
  kingsideAttack: {
    group: 'motif',
    tr: 'Şah kanadı saldırısı',
    en: 'Kingside attack',
    descTr: 'Kısa rok yapmış şaha saldırı.',
    descEn: 'Attack against a king that castled short.'
  },
  queensideAttack: {
    group: 'motif',
    tr: 'Vezir kanadı saldırısı',
    en: 'Queenside attack',
    descTr: 'Uzun rok yapmış şaha saldırı.',
    descEn: 'Attack against a king that castled long.'
  },
  attackingF2F7: {
    group: 'motif',
    tr: 'f2/f7 saldırısı',
    en: 'Attacking f2/f7',
    descTr: 'Oyunun başında yalnızca şahın koruduğu f2 ya da f7 piyonuna saldırı.',
    descEn: 'Attack the f2 or f7 pawn, defended only by the king early in the game.'
  },

  // --- mat ---
  mate: { group: 'mate', tr: 'Mat', en: 'Checkmate', descTr: 'Çözüm matla biter.', descEn: 'The solution ends in checkmate.' },
  mateIn1: { group: 'mate', tr: '1 hamlede mat', en: 'Mate in 1', descTr: 'Tek hamlede mat et.', descEn: 'Deliver mate in one move.' },
  mateIn2: { group: 'mate', tr: '2 hamlede mat', en: 'Mate in 2', descTr: 'İki hamlede mat et.', descEn: 'Deliver mate in two moves.' },
  mateIn3: { group: 'mate', tr: '3 hamlede mat', en: 'Mate in 3', descTr: 'Üç hamlede mat et.', descEn: 'Deliver mate in three moves.' },
  mateIn4: { group: 'mate', tr: '4 hamlede mat', en: 'Mate in 4', descTr: 'Dört hamlede mat et.', descEn: 'Deliver mate in four moves.' },
  mateIn5: { group: 'mate', tr: '5+ hamlede mat', en: 'Mate in 5+', descTr: 'Beş veya daha fazla hamlelik mat.', descEn: 'A mate in five or more.' },
  backRankMate: {
    group: 'mate',
    tr: 'Arka sıra matı',
    en: 'Back rank mate',
    descTr: 'Kendi piyonlarının önünde sıkışmış şaha, arka sırada kale ya da vezirle mat.',
    descEn: 'Mate on the back rank against a king boxed in by its own pawns.'
  },
  smotheredMate: {
    group: 'mate',
    tr: 'Boğmaca mat',
    en: 'Smothered mate',
    descTr: 'Kendi taşlarıyla çevrilmiş, kaçacak karesi olmayan şaha atla mat.',
    descEn: 'A knight mates a king surrounded by its own pieces.'
  },
  balestraMate: {
    group: 'mate',
    tr: 'Balestra matı',
    en: 'Balestra mate',
    descTr: 'Fil uzaktan mat verir, vezir şahın kaçış karelerini keser.',
    descEn: 'A bishop gives mate from a distance while the queen covers the escape squares.'
  },
  blindSwineMate: {
    group: 'mate',
    tr: 'Kör domuzlar matı',
    en: 'Blind swine mate',
    descTr: 'Yedinci (ya da ikinci) yatayı ele geçiren iki kale birlikte mat örer.',
    descEn: 'Two rooks on the seventh (or second) rank team up to mate.'
  },
  epauletteMate: {
    group: 'mate',
    tr: 'Apolet matı',
    en: 'Epaulette mate',
    descTr: 'Şahın iki yanındaki kendi taşları kaçışı kapatır; karşıdan gelen şah mat eder.',
    descEn: 'The king’s own pieces on both sides block its escape; a check from the front mates.'
  },
  morphysMate: {
    group: 'mate',
    tr: 'Morphy matı',
    en: 'Morphy’s mate',
    descTr: 'Köşedeki şaha fil mat verir, kale kaçış hattını tutar.',
    descEn: 'A bishop mates the cornered king while a rook holds the escape file.'
  },
  operaMate: {
    group: 'mate',
    tr: 'Opera matı',
    en: 'Opera mate',
    descTr: 'Arka sıradaki şaha kale mat verir; kaleyi fil korur.',
    descEn: 'A rook mates on the back rank, protected by a bishop.'
  },
  pillsburysMate: {
    group: 'mate',
    tr: 'Pillsbury matı',
    en: 'Pillsbury’s mate',
    descTr: 'Kale ile fil birlikte çalışır: fil kaçış karesini tutar, kale açık hattan mat eder.',
    descEn: 'Rook and bishop cooperate: the bishop covers the flight square, the rook mates on the open file.'
  },
  swallowstailMate: {
    group: 'mate',
    tr: 'Kırlangıç kuyruğu matı',
    en: 'Swallow’s tail mate',
    descTr: 'Vezir şahın tam önünden korumalı şah çeker; çapraz kaçış kareleri kendi taşlarıyla dolu.',
    descEn: 'A protected queen checks right in front of the king, whose diagonal escapes are blocked.'
  },
  triangleMate: {
    group: 'mate',
    tr: 'Üçgen matı',
    en: 'Triangle mate',
    descTr: 'Vezir ile kale şahın çevresinde üçgen oluşturarak mat eder.',
    descEn: 'Queen and rook form a triangle around the king to deliver mate.'
  },
  anastasiaMate: {
    group: 'mate',
    tr: 'Anastasia matı',
    en: "Anastasia's mate",
    descTr: 'At ve kale (ya da vezir) kenardaki şahı kendi piyonunun yanında mat eder.',
    descEn: 'Knight and rook (or queen) mate a king trapped on the edge by its own pawn.'
  },
  arabianMate: {
    group: 'mate',
    tr: 'Arap matı',
    en: 'Arabian mate',
    descTr: 'Kale ile at, köşedeki şahı birlikte mat eder.',
    descEn: 'Rook and knight team up to mate a king in the corner.'
  },
  bodenMate: {
    group: 'mate',
    tr: 'Boden matı',
    en: "Boden's mate",
    descTr: 'Çapraz hatlardan gelen iki fil, kendi taşlarıyla engellenmiş şahı mat eder.',
    descEn: 'Two bishops on crossing diagonals mate a king blocked by its own pieces.'
  },
  doubleBishopMate: {
    group: 'mate',
    tr: 'Çifte fil matı',
    en: 'Double bishop mate',
    descTr: 'Komşu çaprazlardaki iki fil şahı mat eder.',
    descEn: 'Two bishops on adjacent diagonals deliver mate.'
  },
  dovetailMate: {
    group: 'mate',
    tr: 'Kırlangıç matı',
    en: 'Dovetail mate',
    descTr: 'Korunan vezir şahın yanından mat eder; şahın kaçış kareleri kendi taşlarıyla kapalıdır.',
    descEn: 'A protected queen mates next to the king, whose escape squares are blocked by its own pieces.'
  },
  hookMate: {
    group: 'mate',
    tr: 'Kanca matı',
    en: 'Hook mate',
    descTr: 'Kale, at ve piyonun birlikte kurduğu mat.',
    descEn: 'A mate built by a rook, a knight and a pawn together.'
  },
  killBoxMate: {
    group: 'mate',
    tr: 'Kutu matı',
    en: 'Kill box mate',
    descTr: 'Kale ve vezir, şahı 3×3’lük bir kutuya hapsedip mat eder.',
    descEn: 'Rook and queen trap the king in a 3×3 box and mate it.'
  },
  vukovicMate: {
    group: 'mate',
    tr: 'Vuković matı',
    en: 'Vuković mate',
    descTr: 'Kale ile at, şahı kenarda mat eder; at kaleyi korur.',
    descEn: 'Rook and knight mate the king on the edge, with the knight guarding the rook.'
  },
  cornerMate: { group: 'mate', tr: 'Köşe matı', en: 'Corner mate', descTr: 'Köşeye sıkışmış şaha mat.', descEn: 'Mate against a king stuck in the corner.' },

  // --- oyun evresi ---
  opening: { group: 'phase', tr: 'Açılış', en: 'Opening', descTr: 'Oyunun açılış evresinden bir pozisyon.', descEn: 'A position from the opening.' },
  middlegame: { group: 'phase', tr: 'Oyun ortası', en: 'Middlegame', descTr: 'Oyun ortasından bir pozisyon.', descEn: 'A position from the middlegame.' },
  endgame: { group: 'phase', tr: 'Oyun sonu', en: 'Endgame', descTr: 'Oyun sonundan bir pozisyon.', descEn: 'A position from the endgame.' },
  pawnEndgame: { group: 'phase', tr: 'Piyon sonu', en: 'Pawn endgame', descTr: 'Yalnızca şahlar ve piyonların kaldığı oyun sonu.', descEn: 'Only kings and pawns are left.' },
  rookEndgame: { group: 'phase', tr: 'Kale sonu', en: 'Rook endgame', descTr: 'Kale ve piyonların kaldığı oyun sonu.', descEn: 'Rooks and pawns only.' },
  bishopEndgame: { group: 'phase', tr: 'Fil sonu', en: 'Bishop endgame', descTr: 'Fil ve piyonların kaldığı oyun sonu.', descEn: 'Bishops and pawns only.' },
  knightEndgame: { group: 'phase', tr: 'At sonu', en: 'Knight endgame', descTr: 'At ve piyonların kaldığı oyun sonu.', descEn: 'Knights and pawns only.' },
  queenEndgame: { group: 'phase', tr: 'Vezir sonu', en: 'Queen endgame', descTr: 'Vezir ve piyonların kaldığı oyun sonu.', descEn: 'Queens and pawns only.' },
  queenRookEndgame: { group: 'phase', tr: 'Vezir + kale sonu', en: 'Queen and rook', descTr: 'Vezir, kale ve piyonların kaldığı oyun sonu.', descEn: 'Queens, rooks and pawns only.' },

  // --- hedef ---
  advantage: { group: 'goal', tr: 'Üstünlük', en: 'Advantage', descTr: 'Belirgin bir üstünlük kazan.', descEn: 'Seize a decisive advantage.' },
  crushing: { group: 'goal', tr: 'Ezici üstünlük', en: 'Crushing', descTr: 'Rakibin hatasını cezalandırıp ezici üstünlük kazan.', descEn: 'Punish the blunder and get a crushing advantage.' },
  equality: { group: 'goal', tr: 'Eşitlik', en: 'Equality', descTr: 'Kötü görünen pozisyonda dengeyi kurtar.', descEn: 'Save a difficult position and reach equality.' },

  // --- uzunluk ---
  oneMove: { group: 'length', tr: 'Tek hamle', en: 'One move', descTr: 'Tek hamlelik bulmaca.', descEn: 'A one-move puzzle.' },
  short: { group: 'length', tr: 'Kısa', en: 'Short', descTr: 'İki hamlelik bulmaca.', descEn: 'Two moves to win.' },
  long: { group: 'length', tr: 'Uzun', en: 'Long', descTr: 'Üç hamlelik bulmaca.', descEn: 'Three moves to win.' },
  veryLong: { group: 'length', tr: 'Çok uzun', en: 'Very long', descTr: 'Dört veya daha fazla hamle.', descEn: 'Four moves or more.' },

  // --- kaynak ---
  master: { group: 'source', tr: 'Usta oyunu', en: 'Master games', descTr: 'Unvanlı oyuncuların oyunlarından.', descEn: 'From games of titled players.' },
  masterVsMaster: { group: 'source', tr: 'Usta–usta', en: 'Master vs master', descTr: 'İki unvanlı oyuncunun oyunundan.', descEn: 'From games between two titled players.' },
  superGM: { group: 'source', tr: 'Süper GM', en: 'Super GM', descTr: 'Dünyanın en güçlü oyuncularının oyunlarından.', descEn: 'From games of the world’s best players.' }
}

export const THEME_GROUPS: ThemeGroup[] = ['motif', 'mate', 'phase', 'goal', 'length', 'source']

const humanize = (key: string): string =>
  key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase())

export function themeGroup(key: string): ThemeGroup {
  return T[key]?.group ?? (key.endsWith('Mate') ? 'mate' : 'motif')
}

export function themeName(key: string, lang: Lang): string {
  const info = T[key]
  if (!info) return humanize(key)
  if (lang === 'de') return THEMES_DE[key]?.[0] ?? info.en
  return lang === 'en' ? info.en : info.tr
}

export function themeDesc(key: string, lang: Lang): string | null {
  const info = T[key]
  if (!info) return null
  if (lang === 'de') return THEMES_DE[key]?.[1] ?? info.descEn ?? null
  return (lang === 'en' ? info.descEn : info.descTr) ?? null
}

/** "Sicilian_Defense_Najdorf_Variation" → "Sicilian Defense Najdorf Variation" (açılış adları İngilizce kalır) */
export function openingName(tag: string): string {
  return tag.replace(/_/g, ' ')
}
