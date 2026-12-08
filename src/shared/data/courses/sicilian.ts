import type { OpeningCourse } from './types'

/** Sicilya Savunması: 1.e4 c5 (iki renk için) */
export const SICILIAN: OpeningCourse[] = [
  {
    id: 'c-alapin',
    name: 'Sicilya: Alapin (2.c3)',
    en: 'Sicilian Defense, Alapin Variation',
    eco: 'B22',
    match: 'Alapin',
    color: 'w',
    group: 'sicilian',
    level: 'başlangıç',
    desc: 'Sicilya’nın dev teorisinden kaçmanın en sade yolu: c3 ve d4 ile klasik merkez.',
    intro:
      'Alapin: 2.c3 ile d4’ü hazırlarız; c-piyonu değişince d4 piyonuyla alırız ve iki merkez piyonumuz olur. Siyahın iki ana cevabı 2...d5 ve 2...Af6.',
    lines: [
      `1. e4 c5 2. c3 { d4’ü hazırlar. } d5 3. exd5 Qxd5 4. d4 { Vezir merkezde ama Ac3 ile kovalanamaz; normal gelişim. } Nf6 5. Nf3 e6 6. Be2 Nc6 7. O-O cxd4 8. cxd4 Be7 9. Nc3 { Tempo! } Qd6 { İzole piyonlu oyun: plan Fe3, Tc1 ve d5 kırılması. }`,
      `1. e4 c5 2. c3 Nf6 3. e5 { Atı kovalar. } Nd5 4. d4 cxd4 5. Nf3 { Piyonu hemen almayız, önce gelişiriz. } Nc6 6. cxd4 d6 7. Bc4 Nb6 8. Bb5 dxe5 9. Nxe5 Bd7 { Aktif taşlar; plan O-O ve Ac3. }`,
      `1. e4 c5 2. c3 e6 3. d4 d5 4. exd5 exd5 5. Nf3 Nc6 6. Bb5 { c6 atını bağlar. } Bd6 7. dxc5 Bxc5 8. O-O { Siyahın izole d5 piyonu hedefimiz. }`
    ]
  },
  {
    id: 'c-smith-morra',
    name: 'Smith-Morra Gambiti',
    en: 'Sicilian Defense, Smith-Morra Gambit',
    eco: 'B21',
    match: 'Smith-Morra Gambit',
    color: 'w',
    group: 'sicilian',
    level: 'orta',
    desc: 'Bir piyon karşılığında hızlı gelişim ve açık c-, d-hatları. Kulüp oyuncularının sevdiği saldırı.',
    intro:
      'Smith-Morra: 3.c3 ile piyon veririz. Karşılığında atlar ve filler çok hızlı çıkar, kaleler c- ve d-hatlarına gelir. Siyah dikkatsizse merkezde yıkılır.',
    lines: [
      `1. e4 c5 2. d4 cxd4 3. c3 { Gambit. } dxc3 4. Nxc3 { Gelişim için verdik. } Nc6 5. Nf3 d6 6. Bc4 e6 7. O-O Nf6 8. Qe2 { Plan: Td1 ve e5 kırılması. } Be7 9. Rd1 e5 10. h3 { Fg4’ü önleriz; sıradaki Fe3 ve Tac1. }`,
      `1. e4 c5 2. d4 cxd4 3. c3 dxc3 4. Nxc3 e6 5. Nf3 Nc6 6. Bc4 a6 7. O-O Nge7 8. Bg5 { Siyahın gelişimini kısıtlar. } f6 9. Be3 Ng6 { Siyah zayıf kareler bıraktı; plan Ad4 ve f4. }`
    ]
  },
  {
    id: 'c-grand-prix',
    name: 'Sicilya: Grand Prix Saldırısı',
    en: 'Sicilian Defense, Grand Prix Attack',
    eco: 'B23',
    match: 'Sicilian',
    color: 'w',
    group: 'sicilian',
    level: 'orta',
    desc: 'Ac3 ve f4 ile şah kanadına doğrudan saldırı. Teori az, planlar net.',
    intro:
      'Grand Prix: 2.Ac3 ve 3.f4 ile f-piyonunu ileri atarız. Plan: Af3, Fc4 ya da Fb5, kısa rok ve f5 ile şah kanadında saldırı.',
    lines: [
      `1. e4 c5 2. Nc3 Nc6 3. f4 { Grand Prix. } g6 4. Nf3 Bg7 5. Bc4 e6 6. f5 { Hemen saldırı! } Nge7 7. fxe6 dxe6 8. d3 O-O 9. O-O { f-hattı açık; plan Ve1–h4 ve Fh6. }`,
      `1. e4 c5 2. Nc3 d6 3. f4 Nc6 4. Nf3 g6 5. Bb5 { c6 atını bağlar. } Bd7 6. O-O Bg7 7. d3 { Plan: Ve1–h4, f5 ve şah saldırısı. }`
    ]
  },
  {
    id: 'c-rossolimo',
    name: 'Sicilya: Rossolimo (3.Fb5)',
    en: 'Sicilian Defense, Rossolimo Attack',
    eco: 'B30–B31',
    match: 'Rossolimo',
    color: 'w',
    group: 'sicilian',
    level: 'orta',
    desc: '2...Ac6’ya karşı fil b5’e: siyahın piyon yapısını bozmak ve sakin, stratejik bir oyun.',
    intro:
      'Rossolimo: 3.Fb5 ile c6 atına baskı yaparız. Çoğu zaman Fxc6 ile siyaha katlı piyon veririz. Ana fikirler: kısa rok, Te1, c3 ve d4.',
    lines: [
      `1. e4 c5 2. Nf3 Nc6 3. Bb5 { Rossolimo. } g6 4. Bxc6 { Siyahın piyon yapısı bozulur. } dxc6 5. d3 Bg7 6. h3 { Fg4’ü önler. } Nf6 7. Nc3 O-O 8. Be3 b6 { Plan: Vd2, Fh6 ve şah kanadında saldırı. }`,
      `1. e4 c5 2. Nf3 Nc6 3. Bb5 e6 4. O-O Nge7 5. Re1 a6 6. Bf1 { Fil geri çekilir; d4’e hazırlık. } d5 7. exd5 Nxd5 8. d4 { Merkezi açarız. }`,
      `1. e4 c5 2. Nf3 Nc6 3. Bb5 d6 4. O-O Bd7 5. Re1 Nf6 6. c3 a6 7. Bf1 Bg4 8. h3 { Plan: d4 ile güçlü merkez. }`
    ]
  },
  {
    id: 'c-moscow',
    name: 'Sicilya: Moskova (3.Fb5+)',
    en: 'Sicilian Defense, Moscow Variation',
    eco: 'B51–B52',
    match: 'Moscow',
    color: 'w',
    group: 'sicilian',
    level: 'başlangıç',
    desc: '2...d6’ya karşı şahla gelişim. Najdorf ve Dragon teorisine girmeden sağlam bir oyun.',
    intro:
      'Moskova: 2...d6’dan sonra 3.Fb5+ ile şah çekeriz. Filler değişir, siyahın güçlü taşları azalır. Plan: kısa rok, c3 ve d4 (ya da c4 ile Maroczy yapısı).',
    lines: [
      `1. e4 c5 2. Nf3 d6 3. Bb5+ { Şah! } Bd7 4. Bxd7+ Qxd7 5. O-O Nc6 6. c3 Nf6 7. Re1 { e4’ü korur. } e6 8. d4 { Merkez bizim. }`,
      `1. e4 c5 2. Nf3 d6 3. Bb5+ Nd7 { Fil değişiminden kaçar. } 4. d4 Nf6 5. O-O cxd4 6. Qxd4 { Vezir merkezde güçlü. } e5 7. Qd3 h6 8. c4 { Maroczy benzeri yapı: d5 karesi bizim. }`
    ]
  },
  {
    id: 'c-open-sicilian',
    name: 'Açık Sicilya (Beyaz)',
    en: 'Open Sicilian',
    eco: 'B32–B99',
    match: 'Sicilian Defense',
    color: 'w',
    group: 'sicilian',
    level: 'ileri',
    desc: 'En iddialı yol: 3.d4 ile c-piyonunu değiştirip uzun rok ve şah kanadı saldırısı.',
    intro:
      'Açık Sicilya: 3.d4 ile merkezi açarız. Gelişimde öne geçeriz; çoğu sistemde Fe3, Vd2, f3 ve uzun rok kurup g4–g5 ile saldırırız. Siyahın karşı saldırısı vezir kanadından gelir.',
    lines: [
      `1. e4 c5 2. Nf3 d6 3. d4 { Açık Sicilya. } cxd4 4. Nxd4 Nf6 5. Nc3 a6 { Najdorf. } 6. Be3 { İngiliz Saldırısı. } e5 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O { Plan: g4–g5 ile şaha yürüyüş. }`,
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 Nc6 { Klasik. } 6. Bg5 { Richter-Rauzer: f6 atını bağlar. } e6 7. Qd2 Be7 8. O-O-O O-O 9. f4 { Merkez ve şah kanadında piyon yürüyüşü. }`,
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6 { Ejderha. } 6. Be3 Bg7 7. f3 { Yugoslav Saldırısı. } O-O 8. Qd2 Nc6 9. Bc4 Bd7 10. O-O-O { Plan: Fh6 ile ejderha filini değiştirip h-hattından mat aramak. }`
    ]
  },
  {
    id: 'c-najdorf',
    name: 'Sicilya: Najdorf',
    en: 'Sicilian Defense, Najdorf Variation',
    eco: 'B90–B99',
    match: 'Najdorf',
    color: 'b',
    group: 'sicilian',
    level: 'ileri',
    desc: 'Dünya şampiyonlarının silahı: 5...a6 ile esnek, savaşçı ve kazanmaya oynayan bir Sicilya.',
    intro:
      'Najdorf: 5...a6 küçük ama derin bir hamledir. b5 karesini korur, ileride b5 ile vezir kanadında yer açar ve Ab5 sıçramalarını önler. Merkezde çoğu zaman e5 veya e6 ile oynarız.',
    lines: [
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 { Najdorf. } 6. Be3 e5 { Atı kovalar, d5’i hedef alır. } 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O Nbd7 { Plan: Tc8, b5–b4 ile karşı saldırı. }`,
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bg5 { En keskin sistem. } e6 7. f4 Be7 8. Qf3 Qc7 9. O-O-O Nbd7 { Sağlam; plan b5 ve Fb7. }`,
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be2 e5 { Klasik cevap. } 7. Nb3 Be7 8. O-O O-O 9. Be3 Be6 { d5 karesini kontrol ederiz. }`
    ]
  },
  {
    id: 'c-dragon',
    name: 'Sicilya: Ejderha (Dragon)',
    en: 'Sicilian Defense, Dragon Variation',
    eco: 'B70–B79',
    match: 'Dragon Variation',
    color: 'b',
    group: 'sicilian',
    level: 'ileri',
    desc: 'g6 fiyanketiyle uzun çaprazda “ejderha” fil. Karşılıklı saldırılar, çok keskin oyunlar.',
    intro:
      'Ejderha: 5...g6 ve Fg7 ile filimiz a1–h8 çaprazına yerleşir. Plan: c-hattında kaleler, Ae5–c4 sıçraması ve gerekirse Txc3 kalite fedâsı.',
    lines: [
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6 { Ejderha. } 6. Be3 Bg7 7. f3 O-O 8. Qd2 Nc6 9. Bc4 Bd7 10. O-O-O Rc8 { c-hattı bizim. } 11. Bb3 Ne5 { Plan: Ac4, Va5 ve Txc3. }`,
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6 6. Be2 { Klasik sistem; daha sakin. } Bg7 7. O-O O-O 8. Be3 Nc6 9. Nb3 Be6 { Plan: Tc8, a5–a4 ve d5. }`
    ]
  },
  {
    id: 'c-acc-dragon',
    name: 'Sicilya: Hızlandırılmış Ejderha',
    en: 'Sicilian Defense, Accelerated Dragon',
    eco: 'B34–B39',
    match: 'Accelerated Dragon',
    color: 'b',
    group: 'sicilian',
    level: 'orta',
    desc: 'd6’yı atlayıp hemen g6: Yugoslav Saldırısı riskini azaltır, d5 kırılmasını mümkün kılar.',
    intro:
      'Hızlandırılmış Ejderha: 2...Ac6 ve 4...g6 ile fiyanketi erken kurarız. d6 oynamadığımız için ileride tek hamlede d5 oynayabiliriz. Beyazın 5.c4 (Maroczy) kurulumuna karşı sabırlı oynarız.',
    lines: [
      `1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 g6 { Hızlandırılmış Ejderha. } 5. Nc3 Bg7 6. Be3 Nf6 7. Bc4 O-O 8. Bb3 d6 9. f3 Bd7 10. Qd2 Nxd4 11. Bxd4 b5 { Vezir kanadında hızlı karşı saldırı. }`,
      `1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 g6 5. c4 { Maroczy yapısı. } Nf6 6. Nc3 d6 7. Be2 Nxd4 { Taş değişimi sıkışıklığı azaltır. } 8. Qxd4 Bg7 9. Be3 O-O 10. Qd2 Be6 { Plan: Va5, Tfc8 ve a6–b5. }`
    ]
  },
  {
    id: 'c-sveshnikov',
    name: 'Sicilya: Sveşnikov',
    en: 'Sicilian Defense, Sveshnikov (Lasker-Pelikan) Variation',
    eco: 'B33',
    match: 'Lasker-Pelikan',
    color: 'b',
    group: 'sicilian',
    level: 'ileri',
    desc: '5...e5 ile d5 karesini zayıflatmayı göze alırız; karşılığında aktif taşlar ve fil çifti.',
    intro:
      'Sveşnikov: 5...e5 ile atı kovalarız. d5 karesi ve d6 piyonu zayıflar ama taşlarımız çok aktif olur. Ana hatta katlı f-piyonu ve fil çifti karşılığında dinamik bir oyun alırız.',
    lines: [
      `1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 e5 { Sveşnikov. } 6. Ndb5 d6 7. Bg5 a6 8. Na3 b5 { Beyazın a3 atı oyun dışı. } 9. Bxf6 gxf6 10. Nd5 f5 { Merkezi kırarız; fil çifti bizde. }`,
      `1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 e5 6. Ndb5 d6 7. Nd5 Nxd5 8. exd5 Nb8 { At d7’den yeniden oyuna girer. } 9. c4 Be7 { Plan: O-O, f5 ve şah kanadında oyun. }`
    ]
  },
  {
    id: 'c-kan',
    name: 'Sicilya: Kan (Paulsen)',
    en: 'Sicilian Defense, Kan Variation',
    eco: 'B41–B43',
    match: 'Kan Variation',
    color: 'b',
    group: 'sicilian',
    level: 'orta',
    desc: 'e6 ve a6: esnek, sağlam ve teorisi görece az bir Sicilya.',
    intro:
      'Kan: 4...a6 ile taşlarımızın yerini sonraya bırakırız. Vc7, Af6 ve uygun anda d6 ya da Fc5. Esneklik, beyazın keskin planlarını boşa çıkarır.',
    lines: [
      `1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 a6 { Kan. } 5. Bd3 Nf6 6. O-O Qc7 7. Qe2 d6 8. c4 g6 { Kirpi benzeri kuruluş: plan Fg7, O-O ve b6. }`,
      `1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 a6 5. Nc3 Qc7 { e5 karesini kontrol eder. } 6. Bd3 Nf6 7. O-O Bc5 8. Nb3 Be7 { Sağlam; plan d6, Ac6 ve b5. }`
    ]
  },
  {
    id: 'c-taimanov',
    name: 'Sicilya: Taymanov',
    en: 'Sicilian Defense, Taimanov Variation',
    eco: 'B44–B49',
    match: 'Taimanov',
    color: 'b',
    group: 'sicilian',
    level: 'orta',
    desc: 'e6 ve Ac6: hareketli taşlar, Vc7 ve a6 ile esnek bir kuruluş.',
    intro:
      'Taymanov: 4...Ac6 ile d4 atına baskı yaparız. Vc7 ve a6 standarttır; Fb4 ile e4’ü bağlamak sık görülen bir fikir.',
    lines: [
      `1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nc6 { Taymanov. } 5. Nc3 Qc7 6. Be3 a6 7. Qd2 Nf6 8. O-O-O Bb4 { e4’e baskı. } 9. f3 Ne5 { Plan: b5 ve Fb7 ile karşı saldırı. }`,
      `1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nc6 5. Nc3 Qc7 6. Be2 a6 7. O-O Nf6 8. Kh1 Bb4 { Ac3 bağlanır, e4 zayıflar. }`
    ]
  },
  {
    id: 'c-classical-sicilian',
    name: 'Sicilya: Klasik',
    en: 'Sicilian Defense, Classical Variation',
    eco: 'B56–B69',
    match: 'Classical Variation',
    color: 'b',
    group: 'sicilian',
    level: 'orta',
    desc: 'd6, Af6 ve Ac6: taşları doğal karelere geliştiren, anlaşılması kolay bir Sicilya.',
    intro:
      'Klasik Sicilya: 5...Ac6 ile taşları doğal yerlerine koyarız. Beyazın üç ana cevabı var: 6.Fg5 (Richter-Rauzer), 6.Fe2 ve 6.Fc4 (Sozin). Hepsine karşı e6 ya da e5 ile sağlam kuruluş.',
    lines: [
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 Nc6 { Klasik. } 6. Bg5 e6 7. Qd2 Be7 8. O-O-O O-O 9. f4 h6 { Fili sorarız. }`,
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 Nc6 6. Be2 e5 { Boleslavsky fikri. } 7. Nb3 Be7 8. O-O O-O { Plan: Fe6, a5 ve d5. }`,
      `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 Nc6 6. Bc4 e6 { Sozin’e karşı fili kapatırız. } 7. Be3 Be7 8. Bb3 O-O { Plan: a6, Va5 ve Axd4. }`
    ]
  },
  {
    id: 'c-scheveningen',
    name: 'Sicilya: Scheveningen',
    en: 'Sicilian Defense, Scheveningen Variation',
    eco: 'B80–B89',
    match: 'Scheveningen',
    color: 'b',
    group: 'sicilian',
    level: 'orta',
    desc: 'd6 + e6 “küçük merkez”: d5 ve e5 karelerini sıkı tutan esnek bir yapı.',
    intro:
      'Scheveningen: e6 ve d6 piyonları küçük ama sağlam bir merkez kurar. Taşlar arkada esnek kalır; doğru anda d5 ya da e5 kırılması gelir.',
    lines: [
      `1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 d6 { Scheveningen. } 6. Be2 Be7 7. O-O O-O 8. f4 Nc6 9. Be3 a6 { Plan: Vc7, Fd7 ve b5. }`,
      `1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 d6 6. g4 { Keres Saldırısı. } h6 { g5’i yavaşlatır. } 7. h4 Nc6 8. Rg1 h5 { Şah kanadında karşı vuruş. }`
    ]
  }
]
