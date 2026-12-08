import type { OpeningCourse } from './types'

/** Açık oyunlar: 1.e4 e5 */
export const OPEN_GAMES: OpeningCourse[] = [
  {
    id: 'c-italian',
    name: 'İtalyan Oyunu',
    en: 'Italian Game, Giuoco Piano',
    eco: 'C50–C54',
    match: 'Italian Game',
    color: 'w',
    group: 'open',
    level: 'başlangıç',
    desc: 'Fil c4’e çıkıp f7’ye bakar. Hızlı gelişim, merkez ve rok: yeni başlayanlar için en doğal açılış.',
    intro:
      'İtalyan Oyunu: önce atı f3’e, sonra fili c4’e çıkarırız. Fil, siyahın en zayıf karesi f7’ye bakar. Plan: c3 ile d4’ü hazırlamak, rok yapmak ve merkezi almak.',
    lines: [
      `1. e4 e5 2. Nf3 { At gelişir ve e5’e saldırır. } Nc6 3. Bc4 { Fil f7’yi hedefler. } Bc5 4. c3 { d4’ü hazırlar. } Nf6 5. d4 { Merkezi açarız. } exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+ 8. Nbxd2 d5 { Siyah merkezi kırmak zorunda. } 9. exd5 Nxd5 10. Qb3 { d5 atına ve b7’ye baskı. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 d6 { Sağlam ama pasif. } 5. d4 exd4 6. cxd4 Bb6 7. Nc3 { Merkezde iki piyon, rahat gelişim. } Nf6 8. O-O { Önce şah güvende; sonra h3 ve Re1. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Be7 { Macar Savunması: kapalı ve pasif. } 4. d4 { Pasif kuruluşa karşı hemen merkez. } d6 5. Nc3 Nf6 6. h3 { Fg4 bağlamasını önler. } O-O 7. O-O`
    ]
  },
  {
    id: 'c-evans',
    name: 'Evans Gambiti',
    en: 'Evans Gambit',
    eco: 'C51–C52',
    match: 'Evans Gambit',
    color: 'w',
    group: 'open',
    level: 'orta',
    desc: 'İtalyan’da b4 ile piyon verip zaman kazanırız: c3 ve d4 tempoyla gelir, saldırı hızlanır.',
    intro:
      'Evans Gambiti: 4.b4 ile bir piyon veririz. Karşılığında c5 fili kovalanır, c3 ve d4 tempoyla oynanır ve merkez bizim olur. Çok keskin, çok öğretici bir saldırı açılışı.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 { Gambit! Piyon karşılığında zaman. } Bxb4 5. c3 { Fili tempoyla kovalar, d4’ü hazırlar. } Ba5 6. d4 exd4 7. O-O { Gelişim önceliklidir. } Nge7 8. cxd4 d5 9. exd5 Nxd5 10. Ba3 { Fil siyahın rok yapmasını engeller. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Be7 { Daha sağlam geri çekiliş. } 6. d4 Na5 { Fili değiştirmek ister. } 7. Be2 { Fili koruruz. } exd4 8. Qxd4 Nf6 9. e5 Nc6 10. Qh4 { Vezir şah kanadına geçer; plan Td1 ve saldırı. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bb6 { Gambiti reddeder. } 5. a4 { Fili a-piyonuyla tehdit ederiz. } a6 6. Nc3 Nf6 7. Nd5 { Merkezde güçlü at. } Nxd5 8. exd5 Nd4 9. a5 Ba7 10. d3 { Vezir kanadında yer kazandık. }`
    ]
  },
  {
    id: 'c-fried-liver',
    name: 'İki At: 4.Ag5 Saldırısı',
    en: 'Two Knights Defense, Fried Liver, Knight Attack',
    eco: 'C57–C59',
    match: 'Two Knights Defense',
    color: 'w',
    group: 'open',
    level: 'orta',
    desc: 'Siyah 3...Af6 oynarsa 4.Ag5 ile f7’ye ikinci saldırı. Ünlü “Fried Liver” tuzağı dahil.',
    intro:
      '3...Af6’ya karşı 4.Ag5 en direkt cevaptır: at ve fil birlikte f7’ye saldırır. Siyah çoğu zaman piyon vermek zorunda kalır. Tuzakları bilmek iki taraf için de şart.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 { f7’ye ikinci saldırı. } d5 { Tek iyi savunma. } 5. exd5 Na5 { Doğru cevap: fili kovalar. } 6. Bb5+ c6 7. dxc6 bxc6 8. Be2 h6 9. Nf3 e4 10. Ne5 { Bir piyon öndeyiz; siyahın karşılığı hızlı gelişim. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5? { Yaygın hata. } 6. Nxf7 { “Fried Liver”: at fedâsı! } Kxf7 7. Qf3+ Ke6 8. Nc3 { d5 atına üçüncü saldırı. } Ncb4 9. a3 Nxc2+ 10. Kd1 Nxa1 11. Nxd5 { Siyah şah ortada, saldırı çok güçlü. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 Bc5 { Traxler: siyahın karşı saldırısı. } 5. Bxf7+ { En güvenlisi: piyonu alıp şahı yerinden ederiz. } Ke7 6. Bd5 Rf8 7. O-O d6 8. c3 { Şah merkezde kaldı; d4 ile hatları açacağız. }`
    ]
  },
  {
    id: 'c-ruy-lopez',
    name: 'İspanyol Açılışı (Ruy Lopez)',
    en: 'Ruy Lopez, Spanish Game',
    eco: 'C60–C99',
    match: 'Ruy Lopez',
    color: 'w',
    group: 'open',
    level: 'orta',
    desc: 'Fil b5’ten e5’in koruyucusu c6 atına baskı yapar. Yüzyıllardır en üst düzeyde oynanan ana açılış.',
    intro:
      'İspanyol: 3.Fb5 ile e5’i koruyan c6 atına baskı yaparız. Hemen piyon kazanmak yok; uzun süreli baskı var. Plan: kısa rok, Te1, c3 ve d4 ile merkezi kurmak.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 { c6 atına baskı. } a6 4. Ba4 { Fili koruruz, bağlantıyı sürdürürüz. } Nf6 5. O-O Be7 { Kapalı İspanyol. } 6. Re1 { e4’ü korur. } b5 7. Bb3 d6 8. c3 { d4’ü hazırlar ve file b3–c2 yolunu açar. } O-O 9. h3 { Fg4’ü önler; sıradaki plan d4. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Nxe4 { Açık İspanyol: siyah piyonu alır. } 6. d4 { Merkezi hemen açarız. } b5 7. Bb3 d5 8. dxe5 Be6 9. c3 { Piyonu geri kazanacağız; e5 piyonu bize alan verir. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 { Berlin Savunması. } 4. O-O Nxe4 5. d4 Nd6 6. Bxc6 dxc6 7. dxe5 Nf5 8. Qxd8+ Kxd8 { Vezirsiz oyun: siyahın şahı merkezde, bizim e5 piyonu alan kazandırır. }`
    ]
  },
  {
    id: 'c-scotch',
    name: 'İskoç Oyunu',
    en: 'Scotch Game',
    eco: 'C44–C45',
    match: 'Scotch Game',
    color: 'w',
    group: 'open',
    level: 'başlangıç',
    desc: '3.d4 ile merkezi hemen açarız. Teorisi az, oyun açık ve net.',
    intro:
      'İskoç Oyunu: üçüncü hamlede d4 ile merkezi açarız. e5 piyonu değişince d4’teki atımız güçlü olur. Fikirler basit: hızlı gelişim ve açık hatlar.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. d4 { Merkezi hemen açarız. } exd4 4. Nxd4 Nf6 5. Nxc6 bxc6 6. e5 { Atı kovalar. } Qe7 7. Qe2 { e5 piyonunu tutar. } Nd5 8. c4 Ba6 9. b3 { c4’ü korur; plan Fb2 ve g3. }`,
      `1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Bc5 { d4 atına baskı. } 5. Be3 { Atı korur. } Qf6 6. c3 { Merkez sağlam. } Nge7 7. Bc4 O-O 8. O-O Bb6`,
      `1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Qh4?! { Açgözlü vezir. } 5. Nc3 Bb4 6. Be2 { Piyonu bırakıp gelişiriz. } Qxe4 7. Nb5 { c7 ve d6 tehdidi! } Bxc3+ 8. bxc3 Kd8 9. O-O { Siyah rok hakkını kaybetti; saldırı bizde. }`
    ]
  },
  {
    id: 'c-scotch-gambit',
    name: 'İskoç Gambiti',
    en: 'Scotch Gambit',
    eco: 'C44',
    match: 'Scotch Gambit',
    color: 'w',
    group: 'open',
    level: 'orta',
    desc: 'd4 piyonunu hemen geri almayıp Fc4 ile gelişiriz. Hızlı saldırı ve bol tuzak.',
    intro:
      'İskoç Gambiti: 4.Fc4 ile d4 piyonunu geri almakta acele etmeyiz; önce gelişir, e5 ile atı kovalarız. Siyah dikkatsizse oyun çabuk biter.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Bc4 { Gelişim önce. } Nf6 5. e5 { Atı kovalar. } d5 6. Bb5 Ne4 7. Nxd4 { Piyonu geri aldık. } Bd7 8. Bxc6 bxc6 9. O-O Bc5`,
      `1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Bc4 Bc5 5. c3 { Piyon veririz, merkez açılır. } Nf6 6. e5 d5 7. Bb5 Ne4 8. cxd4 Bb4+ 9. Bd2 Nxd2 10. Nbxd2 { Güçlü merkez ve rahat gelişim. }`
    ]
  },
  {
    id: 'c-vienna',
    name: 'Viyana Oyunu',
    en: 'Vienna Game',
    eco: 'C25–C29',
    match: 'Vienna Game',
    color: 'w',
    group: 'open',
    level: 'başlangıç',
    desc: '2.Ac3 ve çoğu zaman f4: Şah Gambiti fikirleri, daha güvenli bir paketle.',
    intro:
      'Viyana: 2.Ac3 ile e4’ü korur, sonra f4 ile şah kanadında oyun ararız. Daha sakin oynamak istersek Fc4 ve d3 ile İtalyan benzeri yapılar kurarız.',
    lines: [
      `1. e4 e5 2. Nc3 { e4’ü korur, f4’e hazırlar. } Nf6 3. f4 { Viyana Gambiti. } d5 { En iyi cevap: merkezde karşı vuruş. } 4. fxe5 Nxe4 5. Nf3 Be7 6. d4 O-O 7. Bd3 { e4 atına baskı; plan O-O ve f-hattı. }`,
      `1. e4 e5 2. Nc3 Nc6 3. Bc4 { Fil f7’ye bakar. } Nf6 4. d3 Bc5 5. f4 { Şimdi f4 daha güvenli. } d6 6. Nf3 { Plan: kısa rok ve f-hattında saldırı. }`,
      `1. e4 e5 2. Nc3 Bc5 3. Nf3 d6 4. d4 { Merkezi açarız. } exd4 5. Nxd4 Nf6 6. Be2 O-O 7. O-O`
    ]
  },
  {
    id: 'c-kings-gambit',
    name: 'Şah Gambiti',
    en: "King's Gambit",
    eco: 'C30–C39',
    match: "King's Gambit",
    color: 'w',
    group: 'open',
    level: 'ileri',
    desc: '2.f4 ile piyon verip f-hattını açarız. Romantik dönemin en ünlü saldırı açılışı.',
    intro:
      'Şah Gambiti: 2.f4 ile e5 piyonunu sökmeye çalışırız. Kabul edilirse merkez ve f-hattı bizim olur, ama kendi şahımız da açılır. Gelişim ve hız her şeydir.',
    lines: [
      `1. e4 e5 2. f4 { Gambit! } exf4 3. Nf3 { Vh4+ şahını önler. } g5 { Piyonu tutmak ister. } 4. h4 { g5 zincirini kırarız. } g4 5. Ne5 Nf6 6. d4 d6 7. Nd3 Nxe4 8. Bxf4 { Piyonu geri aldık, gelişim bizde. }`,
      `1. e4 e5 2. f4 exf4 3. Nf3 d5 { Modern cevap: merkezde karşı vuruş. } 4. exd5 Nf6 5. Bb5+ c6 6. dxc6 bxc6 7. Bc4 Nd5 8. O-O { Rok ve f4 piyonuna baskı. }`,
      `1. e4 e5 2. f4 Bc5 { Gambiti reddeder; fil g1’e bakar. } 3. Nf3 d6 4. c3 { d4’ü hazırlar. } Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+ 8. Nbxd2 { Güçlü piyon merkezi. }`
    ]
  },
  {
    id: 'c-four-knights',
    name: 'Dört At Oyunu',
    en: 'Four Knights Game',
    eco: 'C46–C49',
    match: 'Four Knights Game',
    color: 'w',
    group: 'open',
    level: 'başlangıç',
    desc: 'Dört at da gelişir. Sağlam, mantıklı ve tuzak az: ilk açılış repertuvarı için ideal.',
    intro:
      'Dört At: “önce atlar, sonra filler” kuralının ders kitabı örneği. 4.d4 (İskoç Dört At) ile merkezi açıp rahat bir oyun alırız.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6 4. d4 { İskoç Dört At. } exd4 5. Nxd4 Bb4 6. Nxc6 bxc6 7. Bd3 d5 8. exd5 cxd5 9. O-O O-O 10. Bg5 { Bağlama; siyahın merkezine baskı. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6 4. d4 Bb4 { Siyah merkeze bakmaz, gelişir. } 5. Nxe5 Qe7 6. Qd3 Nxe5 7. dxe5 Qxe5 8. Bd2 O-O 9. O-O-O { Uzun rok, hızlı gelişim. }`
    ]
  },
  {
    id: 'c-center-game',
    name: 'Merkez Oyunu',
    en: 'Center Game',
    eco: 'C21–C22',
    match: 'Center Game',
    color: 'w',
    group: 'open',
    level: 'başlangıç',
    desc: '2.d4 exd4 3.Vxd4: vezir erkenden merkeze. Uzun rok ve hızlı saldırı.',
    intro:
      'Merkez Oyunu: d4 ile merkezi açar, vezirle geri alırız. Vezir Ac6 ile kovalanınca e3’e geçer; sonra Fd2, Ac3 ve uzun rokla saldırırız.',
    lines: [
      `1. e4 e5 2. d4 exd4 3. Qxd4 Nc6 { Vezire tempo. } 4. Qe3 { e-hattında kalır. } Nf6 5. Nc3 Bb4 6. Bd2 O-O 7. O-O-O { Uzun rok; plan Vg3 ve f4. } Re8`,
      `1. e4 e5 2. d4 exd4 3. Qxd4 Nc6 4. Qe3 g6 { Fianketto. } 5. Bd2 Bg7 6. Nc3 Nge7 7. O-O-O O-O`
    ]
  },
  {
    id: 'c-danish',
    name: 'Danimarka Gambiti',
    en: 'Danish Gambit',
    eco: 'C21',
    match: 'Danish Gambit',
    color: 'w',
    group: 'open',
    level: 'orta',
    desc: 'İki piyon veririz, iki fil de uzun çaprazlarda yanar. Hızlı saldırı sevenlere.',
    intro:
      'Danimarka Gambiti: c3 ile iki piyon veririz. Karşılığında iki fil (c4 ve b2) siyahın şahına doğru açık çaprazlar bulur. Siyah dikkatli savunmazsa hemen kaybeder.',
    lines: [
      `1. e4 e5 2. d4 exd4 3. c3 { Gambit. } dxc3 4. Bc4 cxb2 5. Bxb2 { İki fil uzun çaprazlarda. } d5 { Siyahın en iyi savunması: malzemeyi geri verir. } 6. Bxd5 Nf6 7. Bxf7+ Kxf7 8. Qxd8 Bb4+ 9. Qd2 Bxd2+ 10. Nxd2 { Eşit malzemeli bir oyun sonu. }`,
      `1. e4 e5 2. d4 exd4 3. c3 d5 { Gambiti reddeder. } 4. exd5 Qxd5 5. cxd4 Nc6 6. Nf3 Bg4 7. Be2 Bb4+ 8. Nc3 { Merkez piyonumuz ve hızlı gelişim. }`
    ]
  },
  {
    id: 'c-bishops-opening',
    name: 'Fil Açılışı',
    en: "Bishop's Opening",
    eco: 'C23–C24',
    match: "Bishop's Opening",
    color: 'w',
    group: 'open',
    level: 'başlangıç',
    desc: '2.Fc4: Petrov’dan kaçınır, esnek ve sakin bir İtalyan türü.',
    intro:
      'Fil Açılışı: atı f3’e çıkarmadan önce fili c4’e getiririz. Böylece f-piyonu serbest kalır (ileride f4) ve siyahın Petrov Savunması oynanamaz.',
    lines: [
      `1. e4 e5 2. Bc4 Nf6 3. d3 { e4’ü korur. } c6 4. Nf3 d5 5. Bb3 Bd6 6. Nc3 dxe4 7. Ng5 O-O 8. Ngxe4 { Merkezde güçlü at. }`,
      `1. e4 e5 2. Bc4 Bc5 3. Nf3 d6 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+ 8. Nbxd2 O-O { Klasik merkez. }`
    ]
  },
  {
    id: 'c-ponziani',
    name: 'Ponziani Açılışı',
    en: 'Ponziani Opening',
    eco: 'C44',
    match: 'Ponziani Opening',
    color: 'w',
    group: 'open',
    level: 'orta',
    desc: '3.c3 ile d4’ü hazırlarız. Az bilinen, rakibi hazırlıksız yakalayan bir sistem.',
    intro:
      'Ponziani: 3.c3 ile güçlü bir d4 hazırlarız. Siyah merkeze hemen saldırmazsa iki piyonlu bir merkez kurarız.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. c3 { d4’ü hazırlar. } Nf6 4. d4 Nxe4 { Karşı saldırı. } 5. d5 Nb8 6. Bd3 Nc5 7. Nxe5 Nxd3+ 8. Nxd3 { Alan kazandık; plan O-O ve Te1. }`,
      `1. e4 e5 2. Nf3 Nc6 3. c3 d5 4. Qa4 { e4’ü dolaylı korur, c6’yı bağlar. } f6 5. Bb5 Nge7 6. exd5 Qxd5 7. d4 Bd7`
    ]
  },
  {
    id: 'c-two-knights',
    name: 'İki At Savunması',
    en: 'Two Knights Defense',
    eco: 'C55–C59',
    match: 'Two Knights Defense',
    color: 'b',
    group: 'open',
    level: 'orta',
    desc: 'İtalyan’a karşı 3...Af6: e4’e saldırı. Siyah için aktif ve keskin bir cevap.',
    intro:
      'İki At: 3.Fc4’e 3...Af6 ile cevap veririz; fil yerine at önce gelir ve e4’e saldırır. 4.Ag5’e karşı 4...d5 ve 5...Aa5 doğru savunmadır; 4.d3’e sakin, 4.d4’e aktif oynarız.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 { e4’e saldırı. } 4. Ng5 d5 { f7’yi korumanın tek iyi yolu. } 5. exd5 Na5 { 5...Axd5? Fried Liver’a izin verir. } 6. Bb5+ c6 7. dxc6 bxc6 8. Be2 h6 9. Nf3 e4 10. Ne5 Bd6 { Piyon eksiğiz ama gelişim ve alan bizde. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 { Sakin sistem. } Be7 5. O-O O-O 6. Re1 d6 7. c3 Na5 { Beyazın güçlü filini isteriz. } 8. Bb5 a6 9. Ba4 b5 10. Bc2 c5 { Vezir kanadında alan. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d4 exd4 5. O-O Nxe4 { Piyonu alıp merkezi açarız. } 6. Re1 d5 { Taşı geri veririz ama gelişiriz. } 7. Bxd5 Qxd5 8. Nc3 Qa5 9. Nxe4 Be6 10. Neg5 O-O-O { Uzun rok; d-hattı bizim. }`
    ]
  },
  {
    id: 'c-petrov',
    name: 'Petrov Savunması',
    en: "Petrov's Defense, Russian Game",
    eco: 'C42–C43',
    match: "Petrov's Defense",
    color: 'b',
    group: 'open',
    level: 'orta',
    desc: '2...Af6 ile karşı saldırı. Simetrik, çok sağlam; dünya şampiyonlarının beraberlik silahı.',
    intro:
      'Petrov: e5’i korumak yerine 2...Af6 ile e4’e saldırırız. Önemli kural: 3.Axe5’ten sonra hemen 3...Axe4 oynamayız, önce 3...d6 ile atı kovalarız.',
    lines: [
      `1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6 { Önce atı kovalarız! 3...Axe4? 4.Ve2 kötü. } 4. Nf3 Nxe4 5. d4 d5 6. Bd3 Nc6 7. O-O Be7 8. c4 Nb4 { Beyazın filine saldırı; sağlam merkez. }`,
      `1. e4 e5 2. Nf3 Nf6 3. d4 Nxe4 { Merkezde karşı vuruş. } 4. Bd3 d5 5. Nxe5 Nd7 6. Nxd7 Bxd7 7. O-O Bd6 { Rahat gelişim, eşit oyun. }`,
      `1. e4 e5 2. Nf3 Nf6 3. Nc3 Bb4 { Atı bağlarız. } 4. Nxe5 O-O 5. Be2 Re8 6. Nd3 Bxc3 7. dxc3 Nxe4 { Piyonu geri aldık. }`
    ]
  },
  {
    id: 'c-philidor',
    name: 'Philidor Savunması',
    en: 'Philidor Defense',
    eco: 'C41',
    match: 'Philidor Defense',
    color: 'b',
    group: 'open',
    level: 'başlangıç',
    desc: '2...d6 ile e5 sağlam korunur. Kompakt, öğrenmesi kolay, alan az ama sağlam.',
    intro:
      'Philidor: e5’i d6 ile koruruz. Plan: Af6, Ad7, Fe7, rok ve c6. e5 piyonunu bırakmayız (Hanham kuruluşu). Sabır ister ama çok sağlamdır.',
    lines: [
      `1. e4 e5 2. Nf3 d6 { e5’i korur. } 3. d4 Nf6 { e4’e baskı. } 4. Nc3 Nbd7 { Hanham kuruluşu: e5’i tutarız. } 5. Bc4 Be7 6. O-O O-O 7. Re1 c6 8. a4 b6 { Plan: Fb7, Vc7 ve doğru anda d5. }`,
      `1. e4 e5 2. Nf3 d6 3. d4 Nf6 4. dxe5 Nxe4 { Karşı saldırı. } 5. Qd5 Nc5 6. Bg5 Be7 7. exd6 Qxd6 { Taşlar değişti, rahat bir oyun. }`
    ]
  },
  {
    id: 'c-berlin',
    name: 'Berlin Savunması',
    en: 'Ruy Lopez, Berlin Defense',
    eco: 'C65–C67',
    match: 'Berlin Defense',
    color: 'b',
    group: 'open',
    level: 'ileri',
    desc: 'İspanyol’a karşı 3...Af6. Erken vezir değişimi ve “Berlin duvarı”: kırılması çok zor.',
    intro:
      'Berlin: 3.Fb5’e 3...Af6 ile cevap veririz. Ana hatta vezirler erken değişir; şahımız merkezde kalır ama iki filimiz ve sağlam yapımız var. Plan: şahı c8/e8’e getirip filleri oyuna sokmak.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 { Berlin. } 4. O-O Nxe4 { Piyonu alırız. } 5. d4 Nd6 6. Bxc6 dxc6 7. dxe5 Nf5 8. Qxd8+ Kxd8 { Berlin oyun sonu. } 9. Nc3 Ke8 10. h3 h5 { Plan: Fe6, Te8 ve fil çifti. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Nxe4 5. Re1 Nd6 6. Nxe5 Be7 7. Bf1 Nxe5 8. Rxe5 O-O { Sağlam ve eşit. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. d3 { Anti-Berlin. } Bc5 5. c3 O-O 6. O-O d6 7. h3 a6 8. Ba4 Ba7 { Fil güvende; plan Ae7–g6. }`
    ]
  },
  {
    id: 'c-marshall',
    name: 'Marshall Saldırısı',
    en: 'Ruy Lopez, Marshall Attack',
    eco: 'C89',
    match: 'Marshall Attack',
    color: 'b',
    group: 'open',
    level: 'ileri',
    desc: 'Kapalı İspanyol’da siyahın piyon fedâsı: 8...d5! ve beyaz şaha hızlı saldırı.',
    intro:
      'Marshall Saldırısı: Kapalı İspanyol’da 8...d5 ile bir piyon veririz. Karşılığında taşlarımız beyaz şaha hücum eder (Fd6, Vh4, Fg4). Beyaz çoğu zaman 8.h3 ile bundan kaçınır; o zaman sakin oynarız.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 O-O 8. c3 d5 { Marshall! } 9. exd5 Nxd5 10. Nxe5 Nxe5 11. Rxe5 c6 12. d4 Bd6 13. Re1 Qh4 { Vezir şaha. } 14. g3 Qh3 { Plan: Fg4 ve Tae8. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 O-O 8. h3 { Anti-Marshall. } Bb7 9. d3 d6 10. a3 Na5 11. Ba2 c5 { Vezir kanadında alan. }`
    ]
  }
]
