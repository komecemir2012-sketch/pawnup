import type { OpeningCourse } from './types'

/** Kanat açılışları: 1.c4, 1.Af3, 1.f4, 1.b3 (iki renk için) */
export const FLANK: OpeningCourse[] = [
  {
    id: 'c-english',
    name: 'İngiliz Açılışı',
    en: 'English Opening',
    eco: 'A10–A39',
    match: 'English Opening',
    color: 'w',
    group: 'flank',
    level: 'orta',
    desc: '1.c4: d5 karesini kanattan kontrol eden esnek, pozisyonel bir açılış.',
    intro:
      'İngiliz: 1.c4 ile merkezi kanattan kontrol ederiz. Çoğu zaman g3 ve Fg2 ile fil uzun çapraza yerleşir; Ac3 ve Af3 ile d5 karesine baskı yaparız.',
    lines: [
      `1. c4 e5 { Ters Sicilya. } 2. Nc3 Nf6 3. Nf3 Nc6 4. g3 Bb4 5. Bg2 O-O 6. O-O e4 7. Ne1 Bxc3 8. dxc3 h6 9. Nc2 { Fil çifti bizde; plan Ae3 ve f3. }`,
      `1. c4 c5 { Simetrik. } 2. Nf3 Nc6 3. Nc3 g6 4. g3 Bg7 5. Bg2 e6 6. O-O Nge7 7. d3 O-O 8. a3 { Plan: Tb1 ve b4. }`,
      `1. c4 Nf6 2. Nc3 e6 3. e4 { Mikenas: merkezi alırız. } d5 4. e5 d4 5. exf6 dxc3 6. bxc3 Qxf6 7. d4 { Güçlü merkez. }`
    ]
  },
  {
    id: 'c-reti',
    name: 'Réti Açılışı',
    en: 'Réti Opening',
    eco: 'A04–A09',
    match: 'Réti Opening',
    color: 'w',
    group: 'flank',
    level: 'orta',
    desc: '1.Af3 ve 2.c4: merkezi piyonlarla değil taşlarla ve kanatlardan kontrol eden hipermodern fikir.',
    intro:
      'Réti: 1.Af3 ve 2.c4 ile siyahın d5 piyonuna kanattan baskı yaparız. g3, Fg2 ve b3–Fb2 ile iki fil de uzun çaprazlardan merkeze bakar.',
    lines: [
      `1. Nf3 d5 2. c4 { Réti. } e6 3. g3 Nf6 4. Bg2 Be7 5. O-O O-O 6. b3 c5 7. Bb2 Nc6 8. e3 { Çift fiyanketto; plan d4 ya da cxd5. }`,
      `1. Nf3 d5 2. c4 d4 { Alan kazanır. } 3. e3 Nc6 4. exd4 Nxd4 5. Nxd4 Qxd4 6. Nc3 Nf6 7. d3 { Plan: Fe3 ile veziri kovalamak. }`,
      `1. Nf3 d5 2. c4 c6 3. b3 Nf6 4. Bb2 Bf5 5. g3 e6 6. Bg2 Nbd7 7. O-O { Esnek kuruluş. }`
    ]
  },
  {
    id: 'c-kia',
    name: 'Şah Hint Saldırısı',
    en: "King's Indian Attack",
    eco: 'A07–A08',
    match: "King's Indian Attack",
    color: 'w',
    group: 'flank',
    level: 'başlangıç',
    desc: 'Af3, g3, Fg2, O-O, d3, Ad2, e4: neredeyse her cevaba aynı kuruluş.',
    intro:
      'Şah Hint Saldırısı: Şah Hint Savunması’nı beyazla, bir tempo fazlasıyla oynarız. Kuruluş hep aynıdır; plan e4–e5 ile alan alıp şah kanadına saldırmak.',
    lines: [
      `1. Nf3 d5 2. g3 Nf6 3. Bg2 c5 4. O-O Nc6 5. d3 e5 6. Nbd2 Be7 7. e4 O-O 8. Re1 { Plan: c3, Vc2 ya da exd5 ve Af1–h2. }`,
      `1. Nf3 Nf6 2. g3 g6 3. Bg2 Bg7 4. O-O O-O 5. d3 d6 6. e4 e5 7. Nc3 { Ayna yapı; plan Ah4 ve f4. }`
    ]
  },
  {
    id: 'c-bird',
    name: 'Bird Açılışı',
    en: 'Bird Opening',
    eco: 'A02–A03',
    match: 'Bird Opening',
    color: 'w',
    group: 'flank',
    level: 'orta',
    desc: '1.f4: e5 karesini kontrol eden, ters Hollanda gibi oynanan saldırgan bir açılış.',
    intro:
      'Bird: 1.f4 ile e5 karesine sahip çıkarız. Af3, e3, Fe2 ve kısa rok; sonra Ve1–h4 ile şah kanadında saldırı. 1...e5 (From Gambiti) tuzağını bilmek şart.',
    lines: [
      `1. f4 d5 2. Nf3 Nf6 3. e3 g6 4. Be2 Bg7 5. O-O O-O 6. d3 c5 7. Qe1 { Vezir şah kanadına. } Nc6 8. Qh4 { Plan: f5 ve Fh6. }`,
      `1. f4 e5 { From Gambiti. } 2. fxe5 d6 3. exd6 Bxd6 4. Nf3 g5 { Tehlikeli! } 5. g3 g4 6. Nh4 Ne7 7. d4 { Piyon fazlası ve sağlam savunma; acele yok. }`
    ]
  },
  {
    id: 'c-larsen',
    name: 'Nimzo-Larsen Saldırısı',
    en: 'Nimzo-Larsen Attack',
    eco: 'A01',
    match: 'Nimzo-Larsen Attack',
    color: 'w',
    group: 'flank',
    level: 'orta',
    desc: '1.b3: fili hemen b2’ye çıkarıp e5 karesine baskı. Rakibi alışık olmadığı yapılara sokar.',
    intro:
      'Nimzo-Larsen: 1.b3 ve 2.Fb2 ile fil uzun çaprazdan e5 ve g7’ye bakar. Sonra e3, Af3 ve c4 ile esnek bir kuruluş.',
    lines: [
      `1. b3 e5 2. Bb2 Nc6 3. e3 Nf6 4. Bb5 { c6 atını bağlar, e5 düşebilir. } Bd6 5. Ne2 O-O 6. Ng3 Re8 7. O-O { Plan: f4 ile merkeze vuruş. }`,
      `1. b3 d5 2. Bb2 Nf6 3. e3 e6 4. Nf3 Be7 5. c4 O-O 6. Be2 c5 7. O-O { Ters Vezir Hint yapısı. }`
    ]
  },
  {
    id: 'c-vs-english-b',
    name: 'İngiliz’e karşı 1...e5 (Siyah)',
    en: 'English Opening, Reversed Sicilian',
    eco: 'A20–A29',
    match: 'English Opening',
    color: 'b',
    group: 'flank',
    level: 'orta',
    desc: '1.c4’e 1...e5: ters Sicilya. Merkezi alır, rahat gelişiriz.',
    intro:
      '1.c4 e5: beyaz Sicilya’yı bir tempo fazlasıyla oynar ama biz merkezi alıp hızla gelişiriz. Fb4 ve e4 fikirleriyle beyazın atlarını rahatsız ederiz.',
    lines: [
      `1. c4 e5 2. Nc3 Nf6 3. Nf3 Nc6 4. g3 Bb4 { c3 atını bağlar. } 5. Bg2 O-O 6. O-O e4 7. Ng5 Bxc3 8. bxc3 Re8 { e4 piyonu sağlam. }`,
      `1. c4 e5 2. g3 Nf6 3. Bg2 c6 { d5’i hazırlar. } 4. Nf3 e4 5. Nd4 d5 6. cxd5 cxd5 7. d3 Bc5 { Aktif taşlar. }`,
      `1. c4 e5 2. Nc3 Nf6 3. g3 d5 { Ters Ejderha. } 4. cxd5 Nxd5 5. Bg2 Nb6 6. Nf3 Nc6 7. O-O Be7 { Sağlam ve rahat. }`
    ]
  }
]
