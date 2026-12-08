/**
 * Model oyunlar: "hamleyi tahmin et" aracı ve görüş alıştırmaları için klasik oyunlar.
 * Hamle kayıtları kamu malıdır (1620–1912); açıklamalar bu proje için yazılmıştır.
 * Tüm hamleler testte chess.js ile doğrulanır.
 */
export interface ModelGame {
  id: string
  white: string
  black: string
  event: string
  year: number
  result: '1-0' | '0-1' | '1/2-1/2'
  /** Kullanıcının hamlelerini tahmin ettiği taraf */
  side: 'w' | 'b'
  /** Tahminin başladığı yarım hamle (öncesi otomatik oynanır) */
  startPly: number
  title: string
  intro: string
  /** Oyun matla bitiyorsa true (testte denetlenir) */
  mate: boolean
  pgn: string
}

export const MODEL_GAMES: ModelGame[] = [
  {
    id: 'opera',
    white: 'Paul Morphy',
    black: 'Brunswick Dükü ve Kont Isouard',
    event: 'Paris (opera locası)',
    year: 1858,
    result: '1-0',
    side: 'w',
    startPly: 6,
    title: 'Opera Oyunu',
    intro: 'Gelişimin gücünü anlatan en ünlü oyun. Morphy her hamlede yeni bir taş oyuna sokar; siyahın taşları ise yerinde sayar.',
    mate: true,
    pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#'
  },
  {
    id: 'immortal',
    white: 'Adolf Anderssen',
    black: 'Lionel Kieseritzky',
    event: 'Londra',
    year: 1851,
    result: '1-0',
    side: 'w',
    startPly: 12,
    title: 'Ölümsüz Oyun',
    intro: 'Romantik dönemin simgesi: beyaz iki kalesini ve vezirini feda eder, üç hafif taşla mat eder.',
    mate: true,
    pgn: '1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#'
  },
  {
    id: 'evergreen',
    white: 'Adolf Anderssen',
    black: 'Jean Dufresne',
    event: 'Berlin',
    year: 1852,
    result: '1-0',
    side: 'w',
    startPly: 16,
    title: 'Her Dem Yeşil Oyun',
    intro: 'Evans Gambiti’nden doğan saldırı. Sondaki vezir fedası ve çifte şah, hesaplamanın en güzel örneklerinden.',
    mate: true,
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7#'
  },
  {
    id: 'legal',
    white: 'Kermur de Légal',
    black: 'Saint Brie',
    event: 'Paris',
    year: 1750,
    result: '1-0',
    side: 'w',
    startPly: 6,
    title: 'Légal Matı',
    intro: 'Açmazdaki at “oynayamaz” sanılır; ama mat varsa vezir bile feda edilir. Yedi hamlelik bir ders.',
    mate: true,
    pgn: '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#'
  },
  {
    id: 'reti-tartakower',
    white: 'Richard Réti',
    black: 'Savielly Tartakower',
    event: 'Viyana',
    year: 1910,
    result: '1-0',
    side: 'w',
    startPly: 8,
    title: 'Réti’nin vezir fedası',
    intro: 'Caro-Kann’da küçük bir dikkatsizlik: vezir fedası, çifte şah ve mat. On bir hamle.',
    mate: true,
    pgn: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Qd3 e5 6. dxe5 Qa5+ 7. Bd2 Qxe5 8. O-O-O Nxe4 9. Qd8+ Kxd8 10. Bg5+ Kc7 11. Bd8#'
  },
  {
    id: 'lasker-thomas',
    white: 'Edward Lasker',
    black: 'George Thomas',
    event: 'Londra',
    year: 1912,
    result: '1-0',
    side: 'w',
    startPly: 14,
    title: 'Şah yürüyüşü',
    intro: 'Vezir fedasıyla başlayan sekiz hamlelik zorunlu dizi: siyah şah g8’den g1’e kadar sürüklenir.',
    mate: true,
    pgn: '1. d4 e6 2. Nf3 f5 3. Nc3 Nf6 4. Bg5 Be7 5. Bxf6 Bxf6 6. e4 fxe4 7. Nxe4 b6 8. Ne5 O-O 9. Bd3 Bb7 10. Qh5 Qe7 11. Qxh7+ Kxh7 12. Nxf6+ Kh6 13. Neg4+ Kg5 14. h4+ Kf4 15. g3+ Kf3 16. Be2+ Kg2 17. Rh2+ Kg1 18. Kd2#'
  },
  {
    id: 'steinitz-bardeleben',
    white: 'Wilhelm Steinitz',
    black: 'Curt von Bardeleben',
    event: 'Hastings',
    year: 1895,
    result: '1-0',
    side: 'w',
    startPly: 26,
    title: 'Hastings’in incisi',
    intro: 'Merkezde kalan şaha karşı örnek saldırı. Beyaz kale 7. yatayda defalarca “alınamaz” durur; siyah oyunu burada bıraktı.',
    mate: false,
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 d5 8. exd5 Nxd5 9. O-O Be6 10. Bg5 Be7 11. Bxd5 Bxd5 12. Nxd5 Qxd5 13. Bxe7 Nxe7 14. Re1 f6 15. Qe2 Qd7 16. Rac1 c6 17. d5 cxd5 18. Nd4 Kf7 19. Ne6 Rhc8 20. Qg4 g6 21. Ng5+ Ke8 22. Rxe7+ Kf8 23. Rf7+ Kg8 24. Rg7+ Kh8 25. Rxh7+'
  },
  {
    id: 'greco',
    white: 'Gioachino Greco',
    black: 'NN',
    event: 'Roma',
    year: 1620,
    result: '1-0',
    side: 'w',
    startPly: 6,
    title: 'Greco’nun tuzağı',
    intro: 'Dört yüz yıllık bir ders: şah kanadındaki piyonları erken oynatmanın cezası. Vezir fedası ve fil matı.',
    mate: true,
    pgn: '1. e4 b6 2. d4 Bb7 3. Bd3 f5 4. exf5 Bxg2 5. Qh5+ g6 6. fxg6 Nf6 7. gxh7+ Nxh5 8. Bg6#'
  }
]

export const modelGameById = (id: string): ModelGame | undefined => MODEL_GAMES.find((g) => g.id === id)
