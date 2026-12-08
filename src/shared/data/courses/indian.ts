import type { OpeningCourse } from './types'

/** Hint savunmaları ve 1.d4 Af6 / 1.d4 f5 (iki renk için) */
export const INDIAN: OpeningCourse[] = [
  {
    id: 'c-trompowsky',
    name: 'Trompowsky Saldırısı',
    en: 'Trompowsky Attack',
    eco: 'A45',
    match: 'Trompowsky Attack',
    color: 'w',
    group: 'indian',
    level: 'orta',
    desc: '2.Fg5: Hint savunmalarının dev teorisini atlayan, rakibi erken düşünmeye zorlayan sistem.',
    intro:
      'Trompowsky: 1...Af6’ya 2.Fg5 ile cevap veririz. Fxf6 ile siyahın piyon yapısını bozmayı tehdit ederiz. Siyahın ana cevapları 2...e6, 2...Ae4 ve 2...d5.',
    lines: [
      `1. d4 Nf6 2. Bg5 { Trompowsky. } e6 3. e4 { Merkezi alırız. } h6 4. Bxf6 Qxf6 5. Nc3 d6 6. Qd2 g5 7. O-O-O { Uzun rok; plan f4 ve e5. }`,
      `1. d4 Nf6 2. Bg5 Ne4 { Fili kovalar. } 3. Bf4 d5 4. e3 c5 5. Bd3 Nf6 6. c3 Nc6 7. Nd2 { Londra benzeri sağlam yapı. }`,
      `1. d4 Nf6 2. Bg5 d5 3. Bxf6 exf6 { Siyahın piyonları bozuldu. } 4. e3 Bf5 5. c4 c6 6. Nc3 dxc4 7. Bxc4 { Plan: Af3, O-O ve Vb3. }`
    ]
  },
  {
    id: 'c-catalan',
    name: 'Katalan Açılışı',
    en: 'Catalan Opening',
    eco: 'E01–E09',
    match: 'Catalan Opening',
    color: 'w',
    group: 'indian',
    level: 'ileri',
    desc: 'g3 + Fg2: uzun çaprazdan vezir kanadına baskı. Uzun vadeli, pozisyonel bir silah.',
    intro:
      'Katalan: Vezir Gambiti yapısına g3 ve Fg2’yi ekleriz. Fil a8–h1 çaprazından b7 ve vezir kanadına baskı yapar. Piyon verirsek bile çoğu zaman geri alırız.',
    lines: [
      `1. d4 Nf6 2. c4 e6 3. g3 { Katalan. } d5 4. Bg2 Be7 5. Nf3 O-O 6. O-O dxc4 7. Qc2 { Piyonu geri alacağız. } a6 8. a4 Bd7 9. Qxc4 Bc6 10. Bg5 { Fil çaprazı tartışılır; plan Ac3 ve Tfd1. }`,
      `1. d4 Nf6 2. c4 e6 3. g3 d5 4. Bg2 dxc4 { Açık Katalan. } 5. Nf3 Nc6 6. Qa4 Bb4+ 7. Bd2 Nd5 8. Bxb4 Nxb4 9. O-O { c4 piyonu düşecek; fil çok güçlü. }`
    ]
  },
  {
    id: 'c-vs-kid-w',
    name: 'Şah Hint’e karşı Klasik (Beyaz)',
    en: "King's Indian Defense, Classical",
    eco: 'E90–E99',
    match: "King's Indian Defense",
    color: 'w',
    group: 'indian',
    level: 'orta',
    desc: 'Büyük merkez + Fe2 + kısa rok: Şah Hint’e karşı en doğal kuruluş.',
    intro:
      'Klasik sistem: e4–d4–c4 ile büyük merkez kurar, Af3 ve Fe2 ile sade gelişiriz. Siyah e5 oynayınca çoğu zaman d5 ile merkezi kapatır, vezir kanadında (c5) saldırırız.',
    lines: [
      `1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. O-O Nc6 8. d5 { Merkezi kapatırız. } Ne7 9. b4 { Bayonet: vezir kanadına hücum. } Nh5 10. Re1 { Plan: c5 ve c-hattı. }`,
      `1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 Nbd7 7. O-O e5 8. Be3 c6 9. d5 { Alan bizde. }`,
      `1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 c5 7. O-O cxd4 8. Nxd4 Nc6 9. Be3 { Maroczy benzeri yapı: d5 karesi bizim. }`
    ]
  },
  {
    id: 'c-vs-grunfeld-w',
    name: 'Grünfeld’e karşı Değişim (Beyaz)',
    en: 'Grünfeld Defense, Exchange Variation',
    eco: 'D85–D89',
    match: 'Grünfeld Defense',
    color: 'w',
    group: 'indian',
    level: 'ileri',
    desc: 'cxd5 ve e4 ile güçlü bir merkez kurarız. Siyah bu merkeze saldırır; biz korur ve ilerletiriz.',
    intro:
      'Değişim varyantı: siyahın d5’ini değiştirip e4 ile ideal merkezi kurarız. Siyahın Fg7 ve c5 ile d4’e baskısına karşı Tb1, Fe2 ve kısa rok.',
    lines: [
      `1. d4 Nf6 2. c4 g6 3. Nc3 d5 { Grünfeld. } 4. cxd5 Nxd5 5. e4 Nxc3 6. bxc3 Bg7 7. Nf3 c5 8. Rb1 { b7’ye baskı, Vb3 fikri. } O-O 9. Be2 cxd4 10. cxd4 Qa5+ 11. Bd2 Qxa2 12. O-O { Piyon verdik ama d-piyonu ve gelişim güçlü. }`,
      `1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. cxd5 Nxd5 5. e4 Nxc3 6. bxc3 Bg7 7. Nf3 O-O 8. Be2 c5 9. O-O { Sağlam merkez; plan Fe3 ve Tc1. }`
    ]
  },
  {
    id: 'c-kid',
    name: 'Şah Hint Savunması',
    en: "King's Indian Defense",
    eco: 'E60–E99',
    match: "King's Indian Defense",
    color: 'b',
    group: 'indian',
    level: 'orta',
    desc: 'Beyaza merkezi bırak, sonra e5 ve f5 ile şah kanadından vur. Kazanmak için oynanan savunma.',
    intro:
      'Şah Hint: Af6, g6, Fg7, O-O ve d6 ile kuruluruz. Beyaz büyük merkez kurar; biz e5 ile merkeze vurur, kapanırsa f5 ile şah kanadında saldırırız.',
    lines: [
      `1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 { Merkeze vuruş. } 7. O-O Nc6 8. d5 Ne7 9. Ne1 Nd7 { Plan: f5 ve şah kanadında piyon fırtınası. }`,
      `1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. f3 { Sämisch. } O-O 6. Be3 e5 7. d5 Nh5 8. Qd2 f5 { Hemen karşı saldırı. }`,
      `1. d4 Nf6 2. c4 g6 3. Nf3 Bg7 4. g3 O-O 5. Bg2 d6 6. O-O Nbd7 7. Nc3 e5 { Fiyanketto sistemine karşı klasik kuruluş. }`
    ]
  },
  {
    id: 'c-nimzo',
    name: 'Nimzo-Hint Savunması',
    en: 'Nimzo-Indian Defense',
    eco: 'E20–E59',
    match: 'Nimzo-Indian Defense',
    color: 'b',
    group: 'indian',
    level: 'orta',
    desc: '3...Fb4: e4’ü taşlarla kontrol eder, gerekirse fili verip beyazın piyon yapısını bozarız.',
    intro:
      'Nimzo-Hint: 3...Fb4 ile c3 atını bağlarız; böylece beyaz e4 oynayamaz. Fil çiftini verip katlı c-piyonu yaratmak sık görülen bir alışverişdir.',
    lines: [
      `1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 { Nimzo-Hint. } 4. e3 O-O 5. Bd3 d5 6. Nf3 c5 7. O-O Nc6 8. a3 Bxc3 9. bxc3 dxc4 10. Bxc4 Qc7 { Plan: e5 ile merkezi açmak. }`,
      `1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. Qc2 { Klasik: katlı piyonu önler. } O-O 5. a3 Bxc3+ 6. Qxc3 b6 7. Bg5 Bb7 8. f3 h6 9. Bh4 d5 { Merkezde eşit pay. }`,
      `1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. f3 { e4’ü zorlar. } d5 5. a3 Bxc3+ 6. bxc3 c5 7. cxd5 Nxd5 8. dxc5 Qa5 { c3 ve c5’e baskı. } 9. e4 Ne7 10. Be3 O-O`
    ]
  },
  {
    id: 'c-qid',
    name: 'Vezir Hint Savunması',
    en: "Queen's Indian Defense",
    eco: 'E12–E19',
    match: "Queen's Indian Defense",
    color: 'b',
    group: 'indian',
    level: 'orta',
    desc: '3...b6: e4 karesini filin uzun çaprazından kontrol eden sağlam bir savunma.',
    intro:
      'Vezir Hint: beyaz 3.Af3 ile Nimzo’dan kaçınınca 3...b6 ile fili b7 (ya da a6) karesine getiririz. Hedef e4 karesini kontrol etmek.',
    lines: [
      `1. d4 Nf6 2. c4 e6 3. Nf3 b6 { Vezir Hint. } 4. g3 Ba6 { c4’e baskı. } 5. b3 Bb4+ 6. Bd2 Be7 7. Bg2 c6 8. Bc3 d5 { Sağlam merkez. }`,
      `1. d4 Nf6 2. c4 e6 3. Nf3 b6 4. a3 { Petrosyan sistemi. } Bb7 5. Nc3 d5 6. cxd5 Nxd5 7. Qc2 Nxc3 8. bxc3 Be7 { Plan: O-O, c5 ve Ad7. }`
    ]
  },
  {
    id: 'c-bogo',
    name: 'Bogo-Hint Savunması',
    en: 'Bogo-Indian Defense',
    eco: 'E11',
    match: 'Bogo-Indian Defense',
    color: 'b',
    group: 'indian',
    level: 'başlangıç',
    desc: '3...Fb4+: basit ve sağlam. Az teori, taş değişimiyle rahat bir oyun.',
    intro:
      'Bogo-Hint: 3.Af3’ten sonra 3...Fb4+ ile şah çekeriz. Çoğu zaman fil değişir; Ve7, Ac6 ve d6 ile e5 kırılmasına hazırlanırız.',
    lines: [
      `1. d4 Nf6 2. c4 e6 3. Nf3 Bb4+ { Bogo-Hint. } 4. Bd2 Qe7 { Fili korur. } 5. g3 Nc6 6. Bg2 Bxd2+ 7. Nbxd2 d6 8. O-O O-O { Plan: e5. }`,
      `1. d4 Nf6 2. c4 e6 3. Nf3 Bb4+ 4. Nbd2 b6 5. a3 Bxd2+ 6. Bxd2 Bb7 7. g3 O-O 8. Bg2 d6 { e4 karesi bizim kontrolümüzde. }`
    ]
  },
  {
    id: 'c-grunfeld',
    name: 'Grünfeld Savunması',
    en: 'Grünfeld Defense',
    eco: 'D70–D99',
    match: 'Grünfeld Defense',
    color: 'b',
    group: 'indian',
    level: 'ileri',
    desc: 'Beyaza büyük merkez verir, sonra Fg7 ve c5 ile o merkezi yıkmaya çalışırız.',
    intro:
      'Grünfeld: 3...d5 ile beyazın e4 oynamasını kışkırtırız. Merkez kurulunca Fg7, c5 ve Ac6 ile d4’e baskı yaparız. Dinamik ve iddialı.',
    lines: [
      `1. d4 Nf6 2. c4 g6 3. Nc3 d5 { Grünfeld. } 4. cxd5 Nxd5 5. e4 Nxc3 6. bxc3 Bg7 7. Nf3 c5 8. Be3 Qa5 { c3’e baskı. } 9. Qd2 O-O 10. Rc1 cxd4 { Merkezi kırarız. }`,
      `1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. Nf3 Bg7 5. Qb3 { Rus sistemi. } dxc4 6. Qxc4 O-O 7. e4 a6 8. Be2 b5 { Veziri kovalarız. }`,
      `1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. Bf4 Bg7 5. e3 O-O 6. Rc1 c5 7. dxc5 Be6 { c4’ü geri alacağız; gelişim önde. }`
    ]
  },
  {
    id: 'c-benoni',
    name: 'Modern Benoni',
    en: 'Benoni Defense, Modern Variation',
    eco: 'A56–A79',
    match: 'Benoni Defense',
    color: 'b',
    group: 'indian',
    level: 'ileri',
    desc: 'Dengesiz piyon yapısı: vezir kanadında çoğunluk ve Fg7 ile aktif oyun.',
    intro:
      'Modern Benoni: c5 ve exd5 ile dengesiz bir yapı kurarız. Beyazın merkezde çoğunluğu, bizim vezir kanadında çoğunluğumuz var. Fg7, Te8 ve b5 ile aktif oynarız.',
    lines: [
      `1. d4 Nf6 2. c4 c5 3. d5 e6 4. Nc3 exd5 5. cxd5 d6 { Benoni yapısı. } 6. e4 g6 7. Nf3 Bg7 8. Be2 O-O 9. O-O Re8 { e4’e baskı; plan Aa6–c7 ve b5. }`,
      `1. d4 Nf6 2. c4 c5 3. d5 e6 4. Nc3 exd5 5. cxd5 d6 6. Nf3 g6 7. g3 Bg7 8. Bg2 O-O 9. O-O Na6 { At c7’ye gelip b5’i destekleyecek. }`
    ]
  },
  {
    id: 'c-benko',
    name: 'Benko Gambiti',
    en: 'Benko Gambit',
    eco: 'A57–A59',
    match: 'Benko Gambit',
    color: 'b',
    group: 'indian',
    level: 'orta',
    desc: 'Bir piyon karşılığında açık a- ve b-hatları: oyun sonuna kadar süren uzun baskı.',
    intro:
      'Benko: 3...b5 ile piyon veririz. Karşılığında a- ve b-hatları açılır, kalelerimiz ve Fg7 vezir kanadına uzun süre baskı yapar.',
    lines: [
      `1. d4 Nf6 2. c4 c5 3. d5 b5 { Benko! } 4. cxb5 a6 5. bxa6 Bxa6 6. Nc3 d6 7. e4 Bxf1 { Beyaz rok hakkını kaybeder. } 8. Kxf1 g6 9. g3 Bg7 10. Kg2 O-O { Plan: Abd7, Va5 ve Tfb8. }`,
      `1. d4 Nf6 2. c4 c5 3. d5 b5 4. cxb5 a6 5. e3 { Gambiti tam kabul etmez. } g6 6. Nc3 Bg7 7. a4 O-O 8. Ra3 e6 { Merkezi açarız. }`
    ]
  },
  {
    id: 'c-budapest',
    name: 'Budapeşte Gambiti',
    en: 'Indian Defense, Budapest Gambit',
    eco: 'A51–A52',
    match: 'Budapest',
    color: 'b',
    group: 'indian',
    level: 'başlangıç',
    desc: '2...e5!? sürprizi: piyon genellikle geri alınır, oyun hızla açılır.',
    intro:
      'Budapeşte: 2...e5 ile piyon veririz; Ag4 ve Ac6 ile e5’i geri alırız. Fb4+ fikri ve hızlı gelişim beyazı rahatsız eder.',
    lines: [
      `1. d4 Nf6 2. c4 e5 { Budapeşte! } 3. dxe5 Ng4 4. Bf4 Nc6 5. Nf3 Bb4+ 6. Nbd2 Qe7 7. e3 Ngxe5 8. Nxe5 Nxe5 9. Be2 O-O { Piyonu geri aldık, gelişim tamam. }`,
      `1. d4 Nf6 2. c4 e5 3. dxe5 Ng4 4. Nf3 Bc5 { f2’ye baskı. } 5. e3 Nc6 6. Be2 Ngxe5 7. Nxe5 Nxe5 8. O-O O-O`
    ]
  },
  {
    id: 'c-dutch',
    name: 'Hollanda Savunması',
    en: 'Dutch Defense',
    eco: 'A80–A99',
    match: 'Dutch Defense',
    color: 'b',
    group: 'indian',
    level: 'orta',
    desc: '1...f5: e4 karesini kontrol eder, şah kanadında saldırı şansı verir. Taş Duvar yapısı.',
    intro:
      'Hollanda: 1...f5 ile e4 karesini ele geçiririz. Taş Duvar kuruluşunda (e6, d5, c6, Fd6) şah kanadında saldırı fırsatları doğar.',
    lines: [
      `1. d4 f5 2. c4 Nf6 3. g3 e6 4. Bg2 d5 { Taş Duvar. } 5. Nf3 c6 6. O-O Bd6 7. b3 Qe7 8. Bb2 O-O { Plan: Ae4 ve Vf7–h5. }`,
      `1. d4 f5 2. Nf3 Nf6 3. g3 e6 4. Bg2 d5 5. O-O Bd6 6. c4 c6 { Yine Taş Duvar. }`,
      `1. d4 f5 2. Nc3 Nf6 3. Bg5 e6 4. e4 { Beyaz merkezi açar. } fxe4 5. Nxe4 Be7 6. Bxf6 Bxf6 7. Nf3 O-O { Fil çifti bizde. }`
    ]
  }
]
