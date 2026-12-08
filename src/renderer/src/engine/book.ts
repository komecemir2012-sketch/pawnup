/**
 * Botların küçük açılış kitabı. Yalnızca standart başlangıç pozisyonundan başlayan oyunlarda kullanılır.
 * Her hat SAN hamle dizisidir; tüm hatların yasallığı `tests/book.test.ts` içinde chess.js ile doğrulanır.
 * `side` verilmişse hat yalnızca bot o renkle oynarken kullanılır (gambit hatları vb.).
 * (Aşama 4'teki repertuvar paketleri bundan ayrı ve çok daha kapsamlı olacak.)
 */

export interface BookLine {
  name: string
  moves: string
  side?: 'w' | 'b'
}

export const MAIN_BOOK: readonly BookLine[] = [
  { name: 'Giuoco Piano', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O' },
  { name: 'İki At Savunması (d3)', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6' },
  { name: 'İspanyol — Kapalı', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O' },
  { name: 'İspanyol — Berlin', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8' },
  { name: 'İskoç Oyunu', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4' },
  { name: 'Petrov Savunması', moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3' },
  { name: 'Viyana Oyunu', moves: 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7' },
  { name: 'Sicilya — Klasik', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Be2 e5 Nb3 Be7 O-O O-O' },
  { name: 'Sicilya — Najdorf', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7' },
  { name: 'Sicilya — Dragon', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6' },
  { name: 'Sicilya — Sveshnikov', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5' },
  { name: 'Sicilya — Alapin', moves: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6' },
  { name: 'Fransız — İlerleme', moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4' },
  { name: 'Fransız — Winawer', moves: 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7' },
  { name: 'Caro-Kann — Klasik', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7' },
  { name: 'Caro-Kann — İlerleme', moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3' },
  { name: 'İskandinav Savunması', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5' },
  { name: 'Vezir Gambiti Reddi', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6' },
  { name: 'Vezir Gambiti Kabulü', moves: 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6' },
  { name: 'Slav Savunması', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O' },
  { name: 'Kral Hint Savunması', moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7' },
  { name: 'Nimzo-Hint Savunması', moves: 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6' },
  { name: 'Grünfeld Savunması', moves: 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5' },
  { name: 'Londra Sistemi', moves: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O' },
  { name: 'Londra — Kral Hint kurulumu', moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3' },
  { name: 'İngiliz — Ters Sicilya', moves: 'c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6 Nf3 Nc6' },
  { name: 'İngiliz — Simetrik', moves: 'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 e6 O-O Nge7' },
  { name: 'Réti Açılışı', moves: 'Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O' }
]

export const GAMBIT_BOOK: readonly BookLine[] = [
  { name: 'Evans Gambiti', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O', side: 'w' },
  { name: 'Danimarka Gambiti', moves: 'e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5 Bxd5 Nf6', side: 'w' },
  { name: 'Şah Gambiti', moves: 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5', side: 'w' },
  { name: 'Fried Liver Saldırısı', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3', side: 'w' },
  { name: 'Smith-Morra Gambiti', moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4', side: 'w' },
  { name: 'Englund Gambiti', moves: 'd4 e5 dxe5 Nc6 Nf3 Qe7', side: 'b' },
  { name: 'Budapeşte Gambiti', moves: 'd4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+', side: 'b' },
  { name: 'Benko Gambiti', moves: 'd4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 Bxa6', side: 'b' },
  { name: 'Albin Karşı Gambiti', moves: 'd4 d5 c4 e5 dxe5 d4 Nf3 Nc6', side: 'b' },
  { name: 'Stafford Gambiti', moves: 'e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6', side: 'b' }
]

export type BookId = 'main' | 'gambit'

export const BOOKS: Record<BookId, readonly BookLine[]> = {
  main: MAIN_BOOK,
  gambit: [...GAMBIT_BOOK, ...MAIN_BOOK]
}

const split = (moves: string): string[] => moves.trim().split(/\s+/)

/**
 * Oynanmış SAN geçmişine uyan hatlardan bir sonraki hamleyi seçer.
 * Aynı hamleyi öneren hat sayısı ağırlık olarak kullanılır. Uyan hat yoksa null.
 */
export function bookMove(
  history: readonly string[],
  book: readonly BookLine[],
  botSide: 'w' | 'b',
  rng: () => number
): string | null {
  const counts = new Map<string, number>()
  for (const line of book) {
    if (line.side && line.side !== botSide) continue
    const moves = split(line.moves)
    if (moves.length <= history.length) continue
    let match = true
    for (let i = 0; i < history.length; i++) {
      if (moves[i] !== history[i]) {
        match = false
        break
      }
    }
    if (!match) continue
    const next = moves[history.length]
    counts.set(next, (counts.get(next) ?? 0) + 1)
  }
  if (counts.size === 0) return null
  const total = [...counts.values()].reduce((a, b) => a + b, 0)
  let r = rng() * total
  for (const [move, c] of counts) {
    r -= c
    if (r < 0) return move
  }
  return [...counts.keys()][0]
}

export const bookLineMoves = split
