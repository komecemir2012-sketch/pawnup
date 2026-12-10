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
  /** Kısa hamle notları: `ply` yarım hamle oynandıktan sonra gösterilir (startPly ≤ ply ≤ son) */
  notes?: ModelNote[]
}

export interface ModelNote {
  ply: number
  text: string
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
    pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#',
    notes: [
      { ply: 6, text: 'Siyah fili g4’e çıkarıp f3 atını vezire karşı açmaza aldı.' },
      { ply: 11, text: 'Fil c4’e: f7’ye ikinci kez bakıyor. Siyah bu kareyi savunmak zorunda.' },
      { ply: 13, text: 'Vezir filin arkasına geçti: hem f7’ye hem b7 piyonuna baskı.' },
      { ply: 14, text: 'Siyah veziriyle f7’yi korudu ama f8 filinin yolunu kapattı.' },
      { ply: 15, text: 'Morphy b7’yi almak yerine yeni bir taş geliştirdi. Gelişme önce gelir.' },
      { ply: 19, text: 'At fedası: Morphy taş verir ama hatları açar. Siyahın taşları hâlâ evde.' },
      { ply: 23, text: 'Uzun rok: kale tek hamlede açık d hattına geldi. d7 atı açmazda.' },
      { ply: 25, text: 'Kale fedası: açmazdaki atı alarak savunmacıları birer birer azaltır.' },
      { ply: 31, text: 'Vezir fedası! Siyah almak zorunda ve d8 karesi savunmasız kalıyor.' },
      { ply: 33, text: 'Mat! Yalnızca bir kale ve bir fil kaldı: gelişmiş az taş, evde duran çok taştan güçlü.' }
    ]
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
    pgn: '1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#',
    notes: [
      { ply: 12, text: 'Beyaz şah f1’de kaldı, ama siyah vezir erkenden dolaşıp zaman kaybediyor.' },
      { ply: 13, text: 'Sağlam hamle: e4’ü korur ve c1 filinin yolunu açar.' },
      { ply: 15, text: 'At h4’e: Nf5 ile vezire ve g7’ye saldırmayı hazırlıyor.' },
      { ply: 17, text: 'At f5’te çok güçlü: g7’ye baskı yapıyor ve siyah onu kolayca kovamıyor.' },
      { ply: 21, text: 'Anderssen b5 filini kurtarmıyor, kaleyi oyuna sokuyor: saldırı bir taştan değerli.' },
      { ply: 33, text: 'At d5’te: Nxg7+ ve Nc7+ tehditleri var. Beyaz b2 piyonuyla ilgilenmiyor.' },
      { ply: 35, text: 'Ünlü hamle: iki kaleyi de veriyor. Fil, şahın kaçacağı f8 karesini tutuyor.' },
      { ply: 37, text: 'Piyon uzun çaprazı kesti: siyah vezir artık g7’yi savunamıyor.' },
      { ply: 43, text: 'Vezir fedası! Siyah almak zorunda, ardından fil mat eder.' },
      { ply: 45, text: 'Mat: iki at ve bir fil yetti. Beyaz iki kalesi ve veziri eksikken kazandı.' }
    ]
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
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7#',
    notes: [
      { ply: 16, text: 'Evans Gambiti: beyaz piyon verip hızlı gelişti. Siyah şahı hâlâ merkezde.' },
      { ply: 17, text: 'Piyon f6’daki veziri kovuyor ve siyah taşlara yer bırakmıyor.' },
      { ply: 19, text: 'Kale e hattına: e5 piyonunu korur, ileride e hattı açılınca hazır bekler.' },
      { ply: 21, text: 'Fil a3’ten e7 atına bakıyor; siyahın rok yapması zorlaşıyor.' },
      { ply: 31, text: 'Beyaz d3 piyonunu geri aldı. Artık bütün taşları oyunda.' },
      { ply: 33, text: 'At fedası: f6’ya giden piyon yüzünden e hattı açılacak ve e7 atı açmaza düşecek.' },
      { ply: 37, text: 'Sessiz ama öldürücü: ikinci kale de oyuna giriyor. Beyaz f3 atını korumuyor bile.' },
      { ply: 38, text: 'Siyah atı aldı ve …Qxg2 mat tehdidi var. Beyazın bir hamlesi bile boşa gidemez.' },
      { ply: 41, text: 'Vezir fedası! Şah alınca d1 kalesi ve fil birlikte saldıracak.' },
      { ply: 43, text: 'Çifte şah: hem fil hem d1 kalesi şah çekiyor. Şah kaçmak zorunda.' },
      { ply: 47, text: 'Mat. Bu kombinasyon 170 yılı aşkın süredir “Her Dem Yeşil” diye anılır.' }
    ]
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
    pgn: '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#',
    notes: [
      { ply: 6, text: 'Siyah f3 atını vezire karşı açmaza aldı. Bu at artık hiç oynayamaz mı?' },
      { ply: 7, text: 'Beyaz gelişiyor; c3 atı d5 karesine de bakıyor.' },
      { ply: 9, text: 'Açmazdaki at oynadı! Beyaz veziri bırakıyor, çünkü mat ağı hazır.' },
      { ply: 10, text: 'Siyah veziri aldı. Şimdi ceza zamanı.' },
      { ply: 11, text: 'Fil şah çekiyor; siyah şah e7’ye gitmek zorunda.' },
      { ply: 13, text: 'Mat! İki at ve bir fil vezirden güçlü çıktı. “Açmazdaki taş oynayamaz” her zaman doğru değil.' }
    ]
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
    pgn: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Qd3 e5 6. dxe5 Qa5+ 7. Bd2 Qxe5 8. O-O-O Nxe4 9. Qd8+ Kxd8 10. Bg5+ Kc7 11. Bd8#',
    notes: [
      { ply: 8, text: 'Caro-Kann: siyah sağlam bir yapı kurdu, beyaz atı merkezde rahat.' },
      { ply: 9, text: 'Alışılmadık vezir hamlesi: vezir d hattında, uzun rok hazırlanıyor.' },
      { ply: 12, text: 'Siyah şah çekip e5 piyonunu geri almayı planlıyor. Şahı hâlâ e8’de.' },
      { ply: 15, text: 'Beyaz e4 atını feda etmeye hazır: kale vezirin arkasında, d hattı açık.' },
      { ply: 17, text: 'Vezir fedası! Şah almak zorunda.' },
      { ply: 19, text: 'Çifte şah: fil ve d1 kalesi birlikte. Şah kaçmaktan başka bir şey yapamaz.' },
      { ply: 21, text: 'Mat. Kale d hattını tutuyor; b8 atı ve c8 fili şahın kendi kaçış karelerini kapatıyor.' }
    ]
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
    pgn: '1. d4 e6 2. Nf3 f5 3. Nc3 Nf6 4. Bg5 Be7 5. Bxf6 Bxf6 6. e4 fxe4 7. Nxe4 b6 8. Ne5 O-O 9. Bd3 Bb7 10. Qh5 Qe7 11. Qxh7+ Kxh7 12. Nxf6+ Kh6 13. Neg4+ Kg5 14. h4+ Kf4 15. g3+ Kf3 16. Be2+ Kg2 17. Rh2+ Kg1 18. Kd2#',
    notes: [
      { ply: 14, text: 'Siyah fili fianketlemeye hazırlanıyor; beyaz taşlar şah kanadına bakıyor.' },
      { ply: 15, text: 'At güçlü bir merkez karesine geçti ve d1–h5 çaprazını açtı.' },
      { ply: 19, text: 'Vezir h5’e geldi ve h7’yi hedef aldı.' },
      { ply: 21, text: 'Vezir fedası! Siyah almak zorunda ve şahı tahtanın ortasına sürüklenecek.' },
      { ply: 23, text: 'Çifte şah: at f6’yı aldı, d3 fili de h7’deki şaha şah çekiyor.' },
      { ply: 25, text: 'Şah kovalamacası: her beyaz hamlesi şah çekiyor, siyahın nefes alacak vakti yok.' },
      { ply: 31, text: 'Şah beyazın yarısına geçti; çıkış kareleri birer birer kapanıyor.' },
      { ply: 35, text: 'Şahla mat! (Uzun rok da mat ederdi.) Siyah şah g8’den g1’e kadar yürüdü.' }
    ]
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
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 d5 8. exd5 Nxd5 9. O-O Be6 10. Bg5 Be7 11. Bxd5 Bxd5 12. Nxd5 Qxd5 13. Bxe7 Nxe7 14. Re1 f6 15. Qe2 Qd7 16. Rac1 c6 17. d5 cxd5 18. Nd4 Kf7 19. Ne6 Rhc8 20. Qg4 g6 21. Ng5+ Ke8 22. Rxe7+ Kf8 23. Rf7+ Kg8 24. Rg7+ Kh8 25. Rxh7+',
    notes: [
      { ply: 26, text: 'Siyah henüz rok yapmadı; beyaz e hattını açıp şaha baskı kurmak istiyor.' },
      { ply: 27, text: 'Kale e hattına: e7 atı şaha karşı açmazda.' },
      { ply: 28, text: 'Siyah şahına f7’de yer açıyor; rok yerine şahı elle güvenliğe götürmek istiyor.' },
      { ply: 33, text: 'Piyon fedası: beyazın atı için yeni bir merkez karesi açılıyor.' },
      { ply: 37, text: 'At e6’da çok güçlü: c7 ve g7’ye bakıyor, siyah taşları birbirinden ayırıyor.' },
      { ply: 43, text: 'Kale fedası! Kale “alınamaz”: …Qxe7 olursa c hattından Rxc8+ gelir, …Kxe7 olursa e hattından şah çekilir.' },
      { ply: 45, text: 'Kale yedinci yatayda şah çekmeye devam ediyor ve siyah onu yine alamıyor.' },
      { ply: 49, text: 'Bardeleben burada salonu sessizce terk etti. Steinitz seyircilere zorunlu bir mat gösterdi.' }
    ]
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
    pgn: '1. e4 b6 2. d4 Bb7 3. Bd3 f5 4. exf5 Bxg2 5. Qh5+ g6 6. fxg6 Nf6 7. gxh7+ Nxh5 8. Bg6#',
    notes: [
      { ply: 6, text: 'Siyah f piyonunu oynattı: şahının önü açıldı ve h5–e8 çaprazı zayıfladı.' },
      { ply: 8, text: 'Siyah h1 kalesini hedefliyor. Ama kendi şahı çok daha savunmasız.' },
      { ply: 9, text: 'Şah! Siyahın g6 dışında iyi bir savunması yok.' },
      { ply: 11, text: 'Beyaz kaleyi kurtarmıyor: g6 piyonu h7’ye ve şaha baskı yapıyor.' },
      { ply: 13, text: 'Açarak şah: piyon g6’dan kalkınca h5 vezirinin şahı açıldı.' },
      { ply: 15, text: 'Mat! Fil g6’dan şah çekiyor ve şahın etrafındaki kareler kendi taşlarıyla dolu.' }
    ]
  }
]

export const modelGameById = (id: string): ModelGame | undefined => MODEL_GAMES.find((g) => g.id === id)
