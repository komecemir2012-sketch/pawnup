import type { OpeningCourse } from './types'

/** Vezir piyonu oyunları: 1.d4 d5 (iki renk için) */
export const CLOSED: OpeningCourse[] = [
  {
    id: 'c-queens-gambit',
    name: 'Vezir Gambiti (Beyaz)',
    en: "Queen's Gambit",
    eco: 'D06–D69',
    match: "Queen's Gambit",
    color: 'w',
    group: 'closed',
    level: 'başlangıç',
    desc: '2.c4 ile d5 piyonunu sorarız. Gerçek bir gambit değildir: piyon hemen hemen her zaman geri alınır.',
    intro:
      'Vezir Gambiti: 2.c4 ile siyahın merkez piyonunu kanattan sorarız. Siyahın üç ana cevabı var: 2...e6 (Ret), 2...dxc4 (Kabul) ve 2...c6 (Slav). Hepsinde plan merkez ve hızlı gelişim.',
    lines: [
      `1. d4 d5 2. c4 { Vezir Gambiti. } e6 3. Nc3 Nf6 4. Bg5 { f6 atını bağlar. } Be7 5. e3 O-O 6. Nf3 Nbd7 7. Rc1 { c-hattına baskı. } c6 8. Bd3 dxc4 9. Bxc4 Nd5 10. Bxe7 Qxe7 11. O-O { Plan: e4 ile merkezi genişletmek. }`,
      `1. d4 d5 2. c4 dxc4 { Kabul. } 3. e3 { Fil c4’ü geri alacak. } Nf6 4. Bxc4 e6 5. Nf3 c5 6. O-O a6 7. a4 { b5’i engeller; izole piyon yapısına hazırız. }`,
      `1. d4 d5 2. c4 c6 { Slav. } 3. Nf3 Nf6 4. Nc3 dxc4 5. a4 { b5’i önler. } Bf5 6. e3 e6 7. Bxc4 Bb4 8. O-O { Plan: Ve2 ve e4. }`
    ]
  },
  {
    id: 'c-london',
    name: 'Londra Sistemi',
    en: 'London System',
    eco: 'D02, A46',
    match: 'London System',
    color: 'w',
    group: 'closed',
    level: 'başlangıç',
    desc: 'Hemen her cevaba aynı kuruluş: d4, Ff4, e3, Af3, c3, Fd3. Ezberi az, planı net.',
    intro:
      'Londra Sistemi: fil piyon zincirinin dışına (f4) çıkar, sonra e3–c3 ile sağlam bir piramit kurulur. Plan çoğu zaman Ae5, f4 ya da e4 ile merkezde açılmak.',
    lines: [
      `1. d4 d5 2. Bf4 { Fil e3’ten önce çıkar ki içeride kalmasın. } Nf6 3. e3 e6 4. Nf3 c5 5. c3 { Piramit tamam. } Nc6 6. Nbd2 Bd6 7. Bg3 { Değişim olursa hxg3 ile h-hattı açılır. } O-O 8. Bd3 { Plan: O-O, Ae5, f4. }`,
      `1. d4 d5 2. Bf4 c5 { En keskin cevap. } 3. e3 Nc6 4. c3 { Vb6 gelirse Vb3 hazır. } Nf6 5. Nd2 e6 6. Ngf3 Bd6 7. Bg3 O-O 8. Bd3`,
      `1. d4 Nf6 2. Bf4 g6 { Şah Hint kuruluşu. } 3. e3 Bg7 4. Nf3 O-O 5. Be2 { Fiyanketoya karşı Fe2 daha sağlam. } d6 6. h3 { Fg4’ü önler, file h2 kaçış karesi. } c5 7. c3 { Yine aynı piramit. }`
    ]
  },
  {
    id: 'c-colle',
    name: 'Colle Sistemi',
    en: 'Colle System',
    eco: 'D04–D05',
    match: 'Colle System',
    color: 'w',
    group: 'closed',
    level: 'başlangıç',
    desc: 'd4, Af3, e3, Fd3, c3, Ad2 ve doğru anda e4. Sakin kuruluş, sonra şah kanadına saldırı.',
    intro:
      'Colle: filimizi e3 piyonunun arkasında bırakırız ama planımız net: her şey e4 kırılmasına hazırlanır. e4 gelince Fd3 siyahın şahına bakar.',
    lines: [
      `1. d4 d5 2. Nf3 Nf6 3. e3 { Colle. } e6 4. Bd3 c5 5. c3 Nc6 6. Nbd2 Bd6 7. O-O O-O 8. dxc5 Bxc5 9. e4 { Merkez açıldı; fil şaha bakıyor. }`,
      `1. d4 d5 2. Nf3 Nf6 3. e3 g6 { Fiyanketto. } 4. Bd3 Bg7 5. O-O O-O 6. Nbd2 c5 7. c3 { Sağlam yapı; plan b4 ya da e4. }`
    ]
  },
  {
    id: 'c-vs-slav-w',
    name: 'Slav’a karşı (Beyaz)',
    en: 'Slav Defense, Main Line',
    eco: 'D10–D19',
    match: 'Slav Defense',
    color: 'w',
    group: 'closed',
    level: 'orta',
    desc: '2...c6’ya karşı ana hat: a4 ile b5’i önleyip c4 piyonunu geri almak.',
    intro:
      'Slav’a karşı: siyah d5’i c6 ile destekler, c8 filini dışarı çıkarmak ister. Plan: Af3, Ac3, e3 ve gerekirse a4 ile vezir kanadını kontrol.',
    lines: [
      `1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 dxc4 5. a4 { b5’i önler. } Bf5 6. e3 e6 7. Bxc4 Bb4 8. O-O O-O 9. Qe2 { Plan: e4 ve Td1. }`,
      `1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 e6 { Yarı-Slav. } 5. e3 Nbd7 6. Qc2 { e4’ü hazırlar. } Bd6 7. Bd3 O-O 8. O-O`,
      `1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 a6 { Çebanenko. } 5. c5 { b5’i karşılar, alan kazanır. } Bf5 6. Bf4 Nbd7 7. e3 e6 8. Be2 { Vezir kanadında alan bizde. }`
    ]
  },
  {
    id: 'c-qgd',
    name: 'Vezir Gambiti Reddi',
    en: "Queen's Gambit Declined",
    eco: 'D30–D69',
    match: "Queen's Gambit Declined",
    color: 'b',
    group: 'closed',
    level: 'orta',
    desc: 'Klasik ve sağlam: d5 + e6. Merkezde taviz yok; c5 ya da b6 ile eşitlik.',
    intro:
      'Vezir Gambiti Reddi: d5 piyonunu e6 ile destekleriz. Asıl sorun c8 filidir; planlar onu oyuna sokmak üzerine kurulur (b6 + Fb7 ya da c5 kırılması).',
    lines: [
      `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 { Tartakower: fil b7’den uzun çapraza. } 8. cxd5 Nxd5 { Taş değişimiyle rahatlarız. }`,
      `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Nf3 Be7 5. Bf4 O-O 6. e3 c5 { Merkeze hemen saldırı. } 7. dxc5 Bxc5 { Plan: Ac6, Ve7 ve Td8. }`,
      `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 { Değişim. } exd5 5. Bg5 Be7 6. e3 O-O 7. Bd3 Nbd7 8. Qc2 Re8 { Plan: c6, Af8 ve e4 karesi. }`
    ]
  },
  {
    id: 'c-qga',
    name: 'Vezir Gambiti Kabulü',
    en: "Queen's Gambit Accepted",
    eco: 'D20–D29',
    match: "Queen's Gambit Accepted",
    color: 'b',
    group: 'closed',
    level: 'orta',
    desc: '2...dxc4: piyonu alıp tutmaya çalışmadan merkezi c5 ve e5 ile sorgularız.',
    intro:
      'Kabul: c4 piyonunu alırız ama tutmaya uğraşmayız. Beyaz onu geri alırken biz gelişiriz ve c5 (ya da e5) ile merkezi kırarız.',
    lines: [
      `1. d4 d5 2. c4 dxc4 3. Nf3 Nf6 4. e3 e6 5. Bxc4 c5 { Merkeze vuruş. } 6. O-O a6 7. dxc5 Bxc5 8. Qxd8+ Kxd8 { Vezirsiz eşit oyun; şahımız merkezde rahat. }`,
      `1. d4 d5 2. c4 dxc4 3. e4 e5 { Merkeze aynı anda vuruş. } 4. Nf3 exd4 5. Bxc4 Bb4+ 6. Nbd2 Nc6 7. O-O Nf6 { Gelişim tamam. }`,
      `1. d4 d5 2. c4 dxc4 3. e3 e5 { e3’ten sonra da e5. } 4. Bxc4 exd4 5. exd4 Nf6 6. Nf3 Be7 7. O-O O-O { İzole d4 piyonu hedefimiz. }`
    ]
  },
  {
    id: 'c-slav',
    name: 'Slav Savunması',
    en: 'Slav Defense',
    eco: 'D10–D19',
    match: 'Slav Defense',
    color: 'b',
    group: 'closed',
    level: 'başlangıç',
    desc: '2...c6: d5 sağlam, c8 fili dışarı çıkar. Güvenilir ve anlaşılır.',
    intro:
      'Slav: d5’i c6 ile destekleriz. e6 oynamadan önce fili f5 ya da g4’e çıkarırız; böylece Fransız ve Vezir Gambiti Reddi’ndeki “kötü fil” sorunu olmaz.',
    lines: [
      `1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 dxc4 5. a4 Bf5 { Fil dışarıda. } 6. e3 e6 7. Bxc4 Bb4 8. O-O O-O 9. Qe2 Nbd7 { Plan: Ve7, e5 ya da c5. }`,
      `1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. e3 Bf5 { Fil zincirden önce çıkar. } 5. Nc3 e6 6. Nh4 Bg6 7. Nxg6 hxg6 { h-hattı açıldı; yapımız sağlam. }`,
      `1. d4 d5 2. c4 c6 3. cxd5 { Değişim. } cxd5 4. Nc3 Nf6 5. Bf4 Nc6 6. e3 Bf5 { Simetri; fil yine dışarıda. }`
    ]
  },
  {
    id: 'c-semi-slav',
    name: 'Yarı-Slav (Semi-Slav)',
    en: 'Semi-Slav Defense',
    eco: 'D43–D49',
    match: 'Semi-Slav',
    color: 'b',
    group: 'closed',
    level: 'ileri',
    desc: 'c6 + e6 “üçgeni”: sağlam ama dxc4 ve b5 ile birden keskinleşebilen bir yapı.',
    intro:
      'Yarı-Slav: c6 ve e6 ile d5’i iki taraftan destekleriz. Beyaz e3 oynarsa dxc4 ve b5 ile vezir kanadında yer açarız (Meran); Fg5 oynarsa fil çiftini alırız.',
    lines: [
      `1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 e6 { Yarı-Slav. } 5. e3 Nbd7 6. Bd3 dxc4 7. Bxc4 b5 { Meran: tempo ile alan. } 8. Bd3 Bb7 9. O-O a6 { Plan: c5 kırılması. }`,
      `1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 e6 5. Bg5 h6 { Fili sorarız. } 6. Bxf6 Qxf6 { Fil çifti bizde. } 7. e3 Nd7 8. Bd3 dxc4 9. Bxc4 g6 { Plan: Fg7, O-O ve e5. }`
    ]
  },
  {
    id: 'c-tarrasch',
    name: 'Tarrasch Savunması',
    en: 'Tarrasch Defense',
    eco: 'D32–D34',
    match: 'Tarrasch Defense',
    color: 'b',
    group: 'closed',
    level: 'orta',
    desc: '3...c5: izole piyonu kabul edip taşlara özgürlük kazandırmak. Aktif ve öğretici.',
    intro:
      'Tarrasch: 3...c5 ile merkeze hemen vururuz. Çoğu zaman d5’te izole bir piyonumuz kalır; karşılığında taşlarımız hızla ve serbestçe gelişir.',
    lines: [
      `1. d4 d5 2. c4 e6 3. Nc3 c5 { Tarrasch. } 4. cxd5 exd5 5. Nf3 Nc6 6. g3 Nf6 7. Bg2 Be7 8. O-O O-O 9. Bg5 cxd4 10. Nxd4 h6 { Aktif taşlar izole piyonu telafi eder. }`,
      `1. d4 d5 2. c4 e6 3. Nc3 c5 4. e3 Nf6 5. Nf3 Nc6 6. a3 a6 7. dxc5 Bxc5 8. b4 Ba7 { Fil uzun çaprazda güçlü. }`
    ]
  },
  {
    id: 'c-albin',
    name: 'Albin Karşı Gambiti',
    en: "Queen's Gambit Declined, Albin Countergambit",
    eco: 'D08–D09',
    match: 'Albin Countergambit',
    color: 'b',
    group: 'closed',
    level: 'orta',
    desc: '2...e5!? ile piyon verip d4 piyonuyla beyazın gelişimini sıkıştırmak. Sürpriz silahı.',
    intro:
      'Albin: Vezir Gambiti’ne 2...e5 ile karşılık veririz. d4’e ilerleyen piyonumuz beyazı rahatsız eder; uzun rok yapıp şah kanadına saldırırız.',
    lines: [
      `1. d4 d5 2. c4 e5 { Karşı gambit! } 3. dxe5 d4 { Takoz piyon. } 4. Nf3 Nc6 5. g3 Be6 6. Nbd2 Qd7 7. Bg2 O-O-O { Uzun rok. } 8. O-O Bh3 { Ejderha filini değiştirip şaha saldırırız. }`,
      `1. d4 d5 2. c4 e5 3. dxe5 d4 4. Nf3 Nc6 5. a3 Be6 6. Nbd2 Qd7 7. b4 { Beyaz vezir kanadında koşuyor; biz O-O-O ve h5 ile karşılık veririz. }`
    ]
  },
  {
    id: 'c-chigorin',
    name: 'Çigorin Savunması',
    en: "Queen's Gambit Declined, Chigorin Defense",
    eco: 'D07',
    match: 'Chigorin Defense',
    color: 'b',
    group: 'closed',
    level: 'orta',
    desc: '2...Ac6: kurallara aykırı görünen ama taş oyununa dayanan özgün bir savunma.',
    intro:
      'Çigorin: c-piyonunu oynamadan 2...Ac6 ile gelişiriz. Fil çiftini çoğu zaman verip taş aktivitesi ve d4’e baskı ile oynarız.',
    lines: [
      `1. d4 d5 2. c4 Nc6 { Çigorin. } 3. Nf3 Bg4 { d4’ü koruyan atı bağlar. } 4. cxd5 Bxf3 5. gxf3 Qxd5 6. e3 e5 7. Nc3 Bb4 8. Bd2 Bxc3 { Beyazın piyon yapısı bozuk. }`,
      `1. d4 d5 2. c4 Nc6 3. Nc3 dxc4 4. Nf3 Nf6 5. e4 Bg4 6. Be3 e6 7. Bxc4 Bb4 { e4 ve d4 baskı altında. }`
    ]
  },
  {
    id: 'c-vs-london-b',
    name: 'Londra’ya karşı (Siyah)',
    en: 'London System, anti-London',
    eco: 'D02',
    match: 'London System',
    color: 'b',
    group: 'closed',
    level: 'başlangıç',
    desc: 'Londra’ya c5 ve Vb6 ile cevap: b2’ye baskı ve vezir kanadında yer.',
    intro:
      'Londra’ya karşı: Ff4 vezir kanadını yalnız bıraktığı için c5 ve Vb6 ile b2’ye baskı yaparız. Beyaz Vb3 ile karşılarsa c4 ile alan kazanırız.',
    lines: [
      `1. d4 d5 2. Bf4 c5 { Hemen merkez. } 3. e3 Nc6 4. c3 Qb6 { b2’ye baskı. } 5. Qb3 c4 { Veziri kovalar, alan kazanır. } 6. Qc2 Bf5 { Tempo! } 7. Qc1 Nf6`,
      `1. d4 d5 2. Nf3 Nf6 3. Bf4 c5 4. e3 Nc6 5. c3 Qb6 6. Qb3 c4 7. Qc2 Bf5 { Aynı fikir, aynı tempo. }`
    ]
  }
]
