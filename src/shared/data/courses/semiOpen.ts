import type { OpeningCourse } from './types'

/** 1.e4’e e5 ve c5 dışındaki cevaplar (iki renk için) */
export const SEMI_OPEN: OpeningCourse[] = [
  {
    id: 'c-french-advance-w',
    name: 'Fransız’a karşı İlerleme (Beyaz)',
    en: 'French Defense, Advance Variation',
    eco: 'C02',
    match: 'Advance Variation',
    color: 'w',
    group: 'semiopen',
    level: 'başlangıç',
    desc: '3.e5 ile alan kazanır, siyahın c8 filini kilitli bırakırız. Planlar kolay anlaşılır.',
    intro:
      'İlerleme varyantı: 3.e5 ile piyon zinciri kurarız (d4–e5). Siyah zincirin tabanına (d4) c5 ve Vb6 ile saldırır; biz c3, Af3 ve gerekirse a3–b4 ile tabanı koruruz.',
    lines: [
      `1. e4 e6 2. d4 d5 3. e5 { Alan kazanırız. } c5 { Zincirin tabanına saldırı. } 4. c3 Nc6 5. Nf3 Qb6 { d4 ve b2’ye baskı. } 6. a3 { b4 ile vezir kanadında yer. } c4 7. Nbd2 Na5 8. Rb1 Bd7 9. h4 { Şah kanadında alan; plan h5 ve Th3. }`,
      `1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Bd7 6. Be2 Nge7 7. Na3 { At c2’ye gelip d4’ü koruyacak. } cxd4 8. cxd4 Nf5 9. Nc2 { d4 sağlam. }`
    ]
  },
  {
    id: 'c-french-tarrasch-w',
    name: 'Fransız’a karşı Tarrasch (Beyaz)',
    en: 'French Defense, Tarrasch Variation',
    eco: 'C03–C09',
    match: 'Tarrasch Variation',
    color: 'w',
    group: 'semiopen',
    level: 'orta',
    desc: '3.Ad2: Fb4 bağlamasını önler, c3 piyonunu serbest bırakır. Sağlam ve esnek.',
    intro:
      'Tarrasch: atı d2’ye çıkarırız; böylece Fb4 bağlaması işe yaramaz ve c3 ile merkezi destekleyebiliriz. Siyahın üç ana cevabı: 3...Af6, 3...c5 ve 3...dxe4.',
    lines: [
      `1. e4 e6 2. d4 d5 3. Nd2 Nf6 4. e5 Nfd7 5. Bd3 c5 6. c3 Nc6 7. Ne2 { At f4’e gidebilir, d4’ü korur. } cxd4 8. cxd4 f6 9. exf6 Nxf6 10. O-O { Siyahın e6 piyonu zayıf. }`,
      `1. e4 e6 2. d4 d5 3. Nd2 c5 4. exd5 Qxd5 { Vezirle alır. } 5. Ngf3 cxd4 6. Bc4 { Tempo ile gelişim. } Qd6 7. O-O Nf6 8. Nb3 Nc6 9. Nbxd4 { Rahat ve aktif bir oyun. }`,
      `1. e4 e6 2. d4 d5 3. Nd2 dxe4 4. Nxe4 Nd7 { Rubinstein. } 5. Nf3 Ngf6 6. Nxf6+ Nxf6 7. c3 c5 8. Ne5 { Merkezde güçlü at. }`
    ]
  },
  {
    id: 'c-ck-advance-w',
    name: 'Caro-Kann’a karşı İlerleme (Beyaz)',
    en: 'Caro-Kann Defense, Advance Variation',
    eco: 'B12',
    match: 'Advance Variation',
    color: 'w',
    group: 'semiopen',
    level: 'orta',
    desc: '3.e5 ile alan kazanır, siyahın c5 kırılmasına hazırlıklı oynarız.',
    intro:
      'Caro-Kann İlerleme: 3.e5 ile alan alırız. Siyahın fili f5’e çıkar; biz sakin Af3–Fe2 sistemiyle gelişir, uygun anda c4 ile merkezi açarız.',
    lines: [
      `1. e4 c6 2. d4 d5 3. e5 { İlerleme. } Bf5 4. Nf3 e6 5. Be2 c5 6. Be3 { c5’e baskı. } Nd7 7. O-O Ne7 8. c4 { Merkezi açarız; gelişimde öndeyiz. }`,
      `1. e4 c6 2. d4 d5 3. e5 c5 { Hemen kırılma. } 4. dxc5 { Piyonu alırız. } Nc6 5. Bb5 e6 6. Be3 Nge7 7. c3 Bd7 8. Bxc6 Nxc6 { c5 piyonunu koruyup b4 ile tutacağız. }`
    ]
  },
  {
    id: 'c-ck-main-w',
    name: 'Caro-Kann’a karşı Klasik (Beyaz)',
    en: 'Caro-Kann Defense, Classical',
    eco: 'B15–B19',
    match: 'Caro-Kann Defense',
    color: 'w',
    group: 'semiopen',
    level: 'orta',
    desc: '3.Ac3 dxe4 4.Axe4: gelişim üstünlüğü ve h-piyonuyla alan.',
    intro:
      'Klasik hat: 3.Ac3 ile merkezi tutarız. Siyah e4’te değiştirdikten sonra atımızla merkezde kalırız. Siyahın üç ana cevabı var: 4...Ff5, 4...Ad7 ve 4...Af6.',
    lines: [
      `1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 { Fili kovalarız. } Bg6 6. h4 h6 7. Nf3 Nd7 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 { Plan: Fd2, uzun rok, Ae5. }`,
      `1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Ng5 { f7 hedefte! } Ngf6 6. Bd3 e6 7. N1f3 Bd6 8. Qe2 h6 9. Ne4 { Merkezde güçlü at. }`,
      `1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Nxf6+ exf6 { Siyahın yapısı bozuldu. } 6. c3 Bd6 7. Bd3 O-O 8. Qc2 Re8+ 9. Ne2 { Vezir kanadında piyon çoğunluğumuz var. }`
    ]
  },
  {
    id: 'c-vs-scandi-w',
    name: 'İskandinav’a karşı (Beyaz)',
    en: 'Scandinavian Defense, Main Line',
    eco: 'B01',
    match: 'Scandinavian Defense',
    color: 'w',
    group: 'semiopen',
    level: 'başlangıç',
    desc: 'Erken çıkan siyah veziri tempo kazanarak kovalamak: basit ve etkili.',
    intro:
      'İskandinav’a karşı: 2.exd5 ile alırız; siyah vezirle geri alırsa Ac3 ile tempo kazanırız. 2...Af6’ya karşı d4 ve c4 ile merkez kurarız.',
    lines: [
      `1. e4 d5 2. exd5 Qxd5 3. Nc3 { Tempo! } Qa5 4. d4 Nf6 5. Nf3 c6 6. Bc4 Bf5 7. Bd2 { Ad5 fikirleri. } e6 8. Qe2 { Plan: uzun rok ve Ad5 ile saldırı. }`,
      `1. e4 d5 2. exd5 Nf6 { Piyonu atla geri almak ister. } 3. d4 Nxd5 4. Nf3 g6 5. c4 { Atı kovalarız. } Nb6 6. Nc3 Bg7 7. h3 O-O 8. Be3 { Güçlü merkez. }`,
      `1. e4 d5 2. exd5 Qxd5 3. Nc3 Qd6 { Modern vezir yeri. } 4. d4 Nf6 5. Nf3 a6 6. g3 { Fiyanketto: fil uzun çaprazda. } Nc6 7. Bg2 Bg4 8. O-O`
    ]
  },
  {
    id: 'c-vs-pirc-w',
    name: 'Pirc’e karşı 150 Saldırısı (Beyaz)',
    en: 'Pirc Defense, 150 Attack',
    eco: 'B07',
    match: 'Pirc Defense',
    color: 'w',
    group: 'semiopen',
    level: 'orta',
    desc: 'Fe3 + Vd2 ile Fh6 fikri: siyahın fiyanketto filini değiştirip şaha saldırmak.',
    intro:
      '150 Saldırısı: Fe3, Vd2 ve çoğu zaman f3 ile kuruluruz. Fh6 ile siyahın g7 filini değiştirince şah çıplak kalır; uzun rok ve h4–h5 ile saldırırız.',
    lines: [
      `1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 { 150 Saldırısı. } Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 { Ejderha filini değiştiririz. } Bxh6 9. Qxh6 { Plan: h4–h5 ve uzun rok. }`,
      `1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 c6 5. Qd2 b5 6. Bd3 Nbd7 7. Nf3 e5 8. O-O { Sakin ama sağlam; plan a4 ve Tfe1. }`
    ]
  },
  {
    id: 'c-vs-alekhine-w',
    name: 'Alekhine’e karşı Modern (Beyaz)',
    en: 'Alekhine Defense, Modern Variation',
    eco: 'B04–B05',
    match: 'Alekhine Defense',
    color: 'w',
    group: 'semiopen',
    level: 'orta',
    desc: 'Atı kovalayıp alan kazanırız, ama aşırı genişlemeden: sade ve güçlü Af3 sistemi.',
    intro:
      'Alekhine’e karşı Modern: e5 ile atı kovalar, d4 ve Af3 ile sağlam gelişiriz. Amaç: alan üstünlüğünü korurken piyonlarımızı hedef hâline getirmemek.',
    lines: [
      `1. e4 Nf6 2. e5 { Atı kovalar. } Nd5 3. d4 d6 4. Nf3 dxe5 5. Nxe5 c6 6. Be2 Bf5 7. O-O Nd7 8. Nf3 e6 9. c4 N5f6 10. Nc3 { Alan bizde; plan Ah4 ve d5. }`,
      `1. e4 Nf6 2. e5 Nd5 3. d4 d6 4. Nf3 Bg4 { Fil, e5’i koruyan atı bağlar. } 5. Be2 e6 6. O-O Be7 7. c4 Nb6 8. h3 Bh5 9. Nc3 { Plan: Fe3, exd6 ve d5. }`,
      `1. e4 Nf6 2. e5 Nd5 3. d4 d6 4. Nf3 g6 5. Bc4 { d5 atına baskı. } Nb6 6. Bb3 Bg7 7. Qe2 Nc6 8. O-O { e5 piyonu sağlam. }`
    ]
  },
  {
    id: 'c-french',
    name: 'Fransız Savunması',
    en: 'French Defense',
    eco: 'C00–C19',
    match: 'French Defense',
    color: 'b',
    group: 'semiopen',
    level: 'orta',
    desc: 'e6 ve d5 ile sağlam merkez; beyazın piyon zincirine c5 ve f6 ile saldırı.',
    intro:
      'Fransız: 1...e6 ve 2...d5 ile merkeze karşı vururuz. Beyaz e5 oynarsa zincirin tabanını c5 ile, başını f6 ile hedef alırız. En büyük sorunumuz c8 fili; sabırla oyuna sokarız.',
    lines: [
      `1. e4 e6 2. d4 d5 3. Nc3 Nf6 4. e5 Nfd7 5. f4 c5 { Tabanı hedef al. } 6. Nf3 Nc6 7. Be3 cxd4 8. Nxd4 Bc5 9. Qd2 O-O { Plan: f6 ve Vb6. }`,
      `1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 { d4’e üçlü baskı. } 6. a3 c4 { Vezir kanadını kilitleriz. } 7. Nbd2 Na5 { b3 karesi hedefte. }`,
      `1. e4 e6 2. d4 d5 3. exd5 exd5 { Değişim: simetrik ve sakin. } 4. Nf3 Bd6 5. Bd3 Ne7 6. O-O O-O 7. Re1 Bg4 { Fransız filimiz özgür! }`,
      `1. e4 e6 2. d4 d5 3. Nd2 Nf6 4. e5 Nfd7 5. Bd3 c5 6. c3 Nc6 7. Ne2 cxd4 8. cxd4 f6 { Merkezi sorgularız. }`
    ]
  },
  {
    id: 'c-winawer',
    name: 'Fransız: Winawer',
    en: 'French Defense, Winawer Variation',
    eco: 'C15–C19',
    match: 'Winawer',
    color: 'b',
    group: 'semiopen',
    level: 'ileri',
    desc: '3...Fb4: c3 atını bağlarız, beyazın piyon yapısını bozarız. Keskin ve dengesiz oyunlar.',
    intro:
      'Winawer: 3...Fb4 ile Ac3’ü bağlarız. Fili verince beyaz katlı c-piyonu ve fil çifti alır. Biz vezir kanadında oynarız; beyaz g7’ye saldırır.',
    lines: [
      `1. e4 e6 2. d4 d5 3. Nc3 Bb4 { Winawer. } 4. e5 c5 5. a3 Bxc3+ 6. bxc3 Ne7 7. Qg4 O-O { Şahı güvene alırız. } 8. Bd3 Nbc6 { Plan: f5 ve c4. }`,
      `1. e4 e6 2. d4 d5 3. Nc3 Bb4 4. e5 c5 5. a3 Bxc3+ 6. bxc3 Ne7 7. Nf3 b6 { Kötü filimizi değiştirme planı. } 8. a4 Ba6 9. Bxa6 Nxa6 { At c7–e8’e gelir; beyaz kareler bizim. }`
    ]
  },
  {
    id: 'c-caro-kann',
    name: 'Caro-Kann Savunması',
    en: 'Caro-Kann Defense',
    eco: 'B10–B19',
    match: 'Caro-Kann Defense',
    color: 'b',
    group: 'semiopen',
    level: 'başlangıç',
    desc: 'c6 ve d5: sağlam yapı, dışarı çıkan beyaz kareli fil, az risk.',
    intro:
      'Caro-Kann: c6 ve d5 ile merkezi tartışırız. Fransız’dan farkı: c8 fili piyon zincirinin içinde kalmaz, f5’e çıkar. Klasik, İlerleme ve Değişim varyantlarına sade planlar.',
    lines: [
      `1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 { Fil e6’dan önce dışarı. } 5. Ng3 Bg6 6. h4 h6 7. Nf3 Nd7 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 e6 { Plan: Agf6, Fd6, Vc7 ve rok. }`,
      `1. e4 c6 2. d4 d5 3. e5 Bf5 4. Nf3 e6 5. Be2 c5 { Merkeze c5 ile saldırı. } 6. Be3 Nd7 7. O-O Ne7 { Plan: Ac6, cxd4 ve vezir kanadı. }`,
      `1. e4 c6 2. d4 d5 3. exd5 cxd5 4. Bd3 Nc6 5. c3 Nf6 6. Bf4 Bg4 { Fil pasif kalmaz. } 7. Qb3 Qd7 { b7’yi korur; plan e6 ve Fd6. }`
    ]
  },
  {
    id: 'c-scandinavian',
    name: 'İskandinav Savunması',
    en: 'Scandinavian Defense',
    eco: 'B01',
    match: 'Scandinavian Defense',
    color: 'b',
    group: 'semiopen',
    level: 'başlangıç',
    desc: '1...d5: e4’e ilk hamlede meydan okuma. Az teori, net planlar.',
    intro:
      'İskandinav: 1...d5 ile e4 piyonunu hemen sorarız. Vezirle geri alıp a5’e çekeriz; c6, Ff5 ve e6 ile sağlam bir “Caro-Kann benzeri” yapı kurarız.',
    lines: [
      `1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 { Vezir güvende, e1–a5 bağlamasına dikkat. } 4. d4 Nf6 5. Nf3 c6 6. Bc4 Bf5 7. Bd2 e6 8. Qe2 Bb4 { Gelişim tamam; plan Abd7 ve rok. }`,
      `1. e4 d5 2. exd5 Qxd5 3. d4 Nf6 4. Nf3 Bg4 { Fil aktif. } 5. Be2 e6 6. O-O Nc6 7. c4 Qh5 { Vezir şah kanadında; plan O-O-O. }`,
      `1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. Bc4 Nf6 5. d3 c6 6. Bd2 Bf5 7. Nf3 { Yine aynı sağlam yapı. }`
    ]
  },
  {
    id: 'c-pirc',
    name: 'Pirc Savunması',
    en: 'Pirc Defense',
    eco: 'B07–B09',
    match: 'Pirc Defense',
    color: 'b',
    group: 'semiopen',
    level: 'orta',
    desc: 'd6, Af6, g6: beyaza merkezi bırakıp sonra kenardan vururuz. Esnek ve karşı saldırılı.',
    intro:
      'Pirc: önce merkezi beyaza bırakır, Fg7 ile uzun çaprazdan baskı yaparız. Sonra c6–b5 ya da e5/c5 ile merkezi kırarız. Hipermodern bir anlayış.',
    lines: [
      `1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 { Vezir kanadında hazırlık. } 6. f3 b5 7. Nge2 Nbd7 { Plan: Fb7, a5 ve b4. }`,
      `1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Nf3 Bg7 5. Be2 O-O { Klasik sistem; sakin rok. } 6. O-O c6 7. a4 Nbd7 { Plan: e5 ile merkez. }`,
      `1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. f4 { Avusturya Saldırısı. } Bg7 5. Nf3 O-O 6. Bd3 Na6 7. O-O c5 { Merkeze hemen vurmak şart. }`
    ]
  },
  {
    id: 'c-modern',
    name: 'Modern Savunma',
    en: 'Modern Defense',
    eco: 'B06',
    match: 'Modern Defense',
    color: 'b',
    group: 'semiopen',
    level: 'orta',
    desc: '1...g6: Pirc’in daha esnek kardeşi. At f6’ya gelmeden önce yapı kurulur.',
    intro:
      'Modern: 1...g6 ve Fg7 ile başlarız; atı f6’ya erken koymadığımız için c6–b5 ya da a6–b5 gibi esnek planlarımız olur.',
    lines: [
      `1. e4 g6 2. d4 Bg7 3. Nc3 d6 4. Be3 a6 { Vezir kanadında yer. } 5. Qd2 Nd7 6. f4 b5 { Plan: Fb7, c5 ve merkeze baskı. }`,
      `1. e4 g6 2. d4 Bg7 3. Nf3 d6 4. Bc4 Nf6 5. Qe2 c6 6. Bb3 O-O 7. O-O { Plan: Fg4, Abd7 ve e5. }`
    ]
  },
  {
    id: 'c-alekhine',
    name: 'Alekhine Savunması',
    en: 'Alekhine Defense',
    eco: 'B02–B05',
    match: 'Alekhine Defense',
    color: 'b',
    group: 'semiopen',
    level: 'orta',
    desc: '1...Af6: beyazı piyonlarını ileri sürmeye davet eder, sonra bu piyonlara saldırırız.',
    intro:
      'Alekhine: atımızı kovalatıp beyaz piyonları ileri çekeriz; sonra d6 ve Fg4/Ff5 ile o genişlemiş merkezi hedef alırız. Kışkırtıcı ama sağlam.',
    lines: [
      `1. e4 Nf6 2. e5 Nd5 3. d4 d6 4. Nf3 dxe5 5. Nxe5 c6 { d5 atını sağlamlaştırır. } 6. Be2 Bf5 7. O-O Nd7 8. Nf3 e6 { Sağlam Caro-Kann benzeri yapı. }`,
      `1. e4 Nf6 2. e5 Nd5 3. c4 Nb6 4. d4 d6 5. exd6 exd6 { Değişim varyantı. } 6. Nc3 Be7 7. Bd3 Nc6 8. Nge2 Bg4 { d4 piyonu baskı altında. }`,
      `1. e4 Nf6 2. Nc3 d5 { Kaçış: Alekhine yerine merkez. } 3. exd5 Nxd5 4. Bc4 Nb6 5. Bb3 Nc6 6. Nf3 Bf5 { Rahat gelişim. }`
    ]
  }
]
