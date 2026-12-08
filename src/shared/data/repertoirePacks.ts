/**
 * Hazır başlangıç repertuvarları. Hamle dizileri bilinen ana hatlardır (hamle dizileri telife konu
 * değildir); açıklamalar bu proje için özgün yazılmıştır. Her satır testte chess.js ile doğrulanır.
 * Amaç: 600–1500 arası oyuncuya sade, anlaşılır, plan odaklı bir başlangıç.
 */
import type { RepColor } from '../repertoire'
import { OPENING_COURSES } from './courses'

export interface RepertoirePack {
  id: string
  name: string
  color: RepColor
  /** Kısa tanıtım */
  desc: string
  level: 'başlangıç' | 'orta' | 'ileri'
  /** Giriş açıklaması (kök yorumu) */
  intro: string
  /** Her biri 1. hamleden başlayan tam satırlar; ortak hamlelerin yorumu bir kez yazılır */
  lines: string[]
}

export const REPERTOIRE_PACKS: RepertoirePack[] = [
  {
    id: 'w-e4-italian',
    name: 'Beyaz: 1.e4 ve İtalyan Oyunu',
    color: 'w',
    level: 'başlangıç',
    desc: "Hızlı gelişim, merkez ve rok. 1...e5'e İtalyan, diğer cevaplara sade ve sağlam sistemler.",
    intro:
      '1.e4 ile merkezi alıp fili ve veziri açıyoruz. Plan: atlar ve filler hızla çıkar, kısa rok, sonra merkezde d4 ya da d3+c3.',
    lines: [
      `1. e4 e5 2. Nf3 { At hem gelişir hem e5 piyonuna saldırır. } Nc6 3. Bc4 { İtalyan Oyunu: fil, rokun en zayıf karesi f7'ye bakar. } Bc5 { Giuoco Piano. } 4. c3 { d4 hamlesini hazırlar. } Nf6 5. d3 { Sakin "Pianissimo": önce gelişim, sonra merkez. } d6 6. O-O O-O 7. Re1 { Kale e-hattında, e4'ü destekler. } a6 8. a4 { Siyahın b5 ile yer kazanmasını engeller. Plan: Ad2-f1-g3, h3 ve d4. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 { İki At Savunması. Keskin 4.Ag5 yerine sakin ve sağlam d3 sistemini seçiyoruz. } 4. d3 Be7 5. O-O O-O 6. Re1 d6 7. c3 { Merkezi d4 için hazırlıyoruz; filimiz b3'e çekilebilir. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bc4 Be7 { Macar Savunması: pasif ama sağlam. } 4. d4 { Pasif kuruluşa karşı merkezi hemen genişletiyoruz. } d6 5. Nc3 Nf6 6. h3 { Fg4 bağlamasını önler. } O-O 7. O-O`,
      `1. e4 e5 2. Nf3 d6 { Philidor Savunması. } 3. d4 { Merkezde açık üstünlük. } Nf6 4. Nc3 Nbd7 5. Bc4 Be7 6. O-O O-O 7. Re1 { e4'ü korur; plan a4, h3 ve Ff1 ile sağlam merkez. }`,
      `1. e4 e5 2. Nf3 Nf6 { Petrov Savunması. } 3. Nxe5 d6 { 3...Axe4? 4.Ve2 ile Beyaz üstün; doğrusu önce d6. } 4. Nf3 Nxe4 5. d4 d5 6. Bd3 Be7 7. O-O { Simetrik ama Beyazın gelişimi daha hızlı. }`,
      `1. e4 c5 { Sicilya Savunması. } 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 { Najdorf. } 6. Be2 { Sakin klasik sistem. } e5 7. Nb3 Be7 8. O-O O-O { Plan: Fe3, f4 ya da a4 ile vezir kanadını kısıtlamak. }`,
      `1. e4 c5 2. Nf3 Nc6 3. Bb5 { Rossolimo: teorisi az, plan net. Fil c6 atına baskı yapar. } g6 4. O-O Bg7 5. Re1 Nf6 6. c3 O-O 7. d4 { Merkezi kurar. }`,
      `1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 d6 6. Be2 Be7 7. O-O { Klasik ve sağlam kuruluş. }`,
      `1. e4 e6 { Fransız Savunması. } 2. d4 d5 3. Nc3 Nf6 4. e5 { Steinitz: alan kazanırız. } Nfd7 5. f4 { e5 piyonunu destekler. } c5 6. Nf3 Nc6 7. Be3 { Plan: Vd2, uzun rok ve şah kanadında saldırı. }`,
      `1. e4 c6 { Caro-Kann. } 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 { Fili kovalarız. } Bg6 6. h4 { h-piyonuyla alan kazanır. } h6 7. Nf3 Nd7 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 { Gelişimde öndeyiz; plan Fd2 ve uzun rok. }`,
      `1. e4 d5 { İskandinav Savunması. } 2. exd5 Qxd5 3. Nc3 { Veziri tempo kazanarak kovalarız. } Qa5 4. d4 Nf6 5. Nf3 c6 6. Bc4 Bf5 7. Bd2 { Ab5/Ad5 fikirleri hazırlanır; plan Ve2 ve uzun rok. }`
    ]
  },
  {
    id: 'w-london',
    name: 'Beyaz: Londra Sistemi',
    color: 'w',
    level: 'başlangıç',
    desc: 'Hemen her cevaba aynı kuruluş: d4, Ff4, e3, Af3, c3, Fd3. Ezberi az, planı net.',
    intro:
      'Londra Sistemi: fil piyon zincirinin dışına (f4) çıkar, sonra e3-c3 ile sağlam bir piramit kurulur. Plan çoğu zaman Ae5, f4 ya da e4 ile merkezde açılmak.',
    lines: [
      `1. d4 d5 2. Bf4 { Fil e3 piyonundan önce çıkar ki içeride kalmasın. } Nf6 3. e3 e6 4. Nf3 c5 5. c3 { Piramit tamam. } Nc6 6. Nbd2 Bd6 7. Bg3 { Fd6 ile değişim olursa hxg3 ile h-hattı açılır. } O-O 8. Bd3 { Plan: O-O, Ae5, f4 ve şah kanadında saldırı. }`,
      `1. d4 d5 2. Bf4 c5 { En keskin cevap. } 3. e3 Nc6 4. c3 { Merkez sağlam; Vb6 gelirse Vb3 hazır. } Nf6 5. Nd2 e6 6. Ngf3 Bd6 7. Bg3 { Fil değişimine h-piyonuyla alırız; yapı sağlamlaşır. } O-O 8. Bd3`,
      `1. d4 Nf6 2. Bf4 g6 { Şah Hint kuruluşu. } 3. e3 Bg7 4. Nf3 O-O 5. Be2 { Fianketto filine karşı Fe2 daha sağlamdır. } d6 6. h3 { Fg4'ü önler, file kaçış karesi h2 açılır. } c5 7. c3 { Yine aynı piramit. }`,
      `1. d4 Nf6 2. Bf4 e6 3. e3 c5 4. c3 Nc6 5. Nd2 d5 6. Ngf3 Bd6 7. Bg3 O-O 8. Bd3 { Ana kuruluşa geçiş. }`,
      `1. d4 f5 { Hollanda Savunması. } 2. Bf4 Nf6 3. e3 e6 4. Nf3 b6 5. Bd3 Bb7 6. Nbd2 Be7 7. O-O { Plan: c4, Ve2 ve e4 kırılması. }`
    ]
  },
  {
    id: 'b-caro-kann',
    name: "Siyah: Caro-Kann (1.e4'e karşı)",
    color: 'b',
    level: 'başlangıç',
    desc: "Sağlam piyon yapısı, dışarı çıkan beyaz kareli fil ve az risk. 1.e4'e karşı güvenli bir silah.",
    intro:
      "Caro-Kann: c6 ve d5 ile merkezi tartışırız. Fransız'dan farkı: c8 fili piyon zincirinin içinde kalmaz, f5'e çıkar.",
    lines: [
      `1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 { Klasik varyant: fil e6 piyonundan önce dışarı çıkar. } 5. Ng3 Bg6 6. h4 h6 { Fil h7'de güvende kalsın diye. } 7. Nf3 Nd7 { Ae5 ile fil değişimini engeller. } 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 e6 { Plan: Agf6, Fd6, Vc7 ve rok. Sağlam ve rahat. }`,
      `1. e4 c6 2. d4 d5 3. e5 { İlerleme varyantı. } Bf5 { Fil yine dışarı. } 4. Nf3 e6 5. Be2 c5 { Beyazın merkezine c5 ile saldırırız. } 6. Be3 Nd7 7. O-O Ne7 { Plan: Ac6, cxd4 ve vezir kanadında oyun. }`,
      `1. e4 c6 2. d4 d5 3. exd5 { Değişim varyantı. } cxd5 4. Bd3 Nc6 5. c3 Nf6 6. Bf4 Bg4 { Fil yine pasif kalmaz. } 7. Qb3 Qd7 { b7'yi korur; plan e6, Fd6 ve rok. }`,
      `1. e4 c6 2. d4 d5 3. Nd2 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6 6. h4 h6 7. Nf3 Nd7 { Ana varyanttaki yapıya geçiş. }`,
      `1. e4 c6 2. Nc3 { İki At varyantı. } d5 3. Nf3 Bg4 4. h3 Bxf3 5. Qxf3 e6 6. d4 Nf6 { Sağlam yapı; Beyazın fil çifti var ama merkezimiz güçlü. }`,
      `1. e4 c6 2. c4 d5 3. exd5 cxd5 4. cxd5 Nf6 5. Nc3 Nxd5 6. Nf3 Nc6 7. d4 { İzole piyona karşı d5 karesini kontrol ederiz. }`
    ]
  },
  {
    id: 'b-qgd',
    name: "Siyah: Vezir Gambiti Reddi (1.d4'e karşı)",
    color: 'b',
    level: 'orta',
    desc: 'Klasik ve sağlam: d5 + e6. Merkezde taviz yok; c5 ya da e5 kırılmalarıyla eşitlik.',
    intro:
      'Vezir Gambiti Reddi: d5 piyonunu e6 ile destekleriz. Asıl sorun c8 fili; planlar onu oyuna sokmak üzerine kuruludur (b6+Fb7 ya da c5 kırılması).',
    lines: [
      `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 { Tartakower: fil b7'den uzun çapraza çıkar. } 8. cxd5 Nxd5 { Taş değişimiyle rahatlarız. }`,
      `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Nf3 Be7 5. Bf4 O-O 6. e3 c5 { Merkeze hemen saldırı. } 7. dxc5 Bxc5 { Plan: Ac6, Ve7 ve Kd8 ile d-hattı. }`,
      `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 { Değişim varyantı. } exd5 5. Bg5 Be7 6. e3 O-O 7. Bd3 Nbd7 8. Qc2 Re8 { Plan: c6, Af8 ve e4 karesini kontrol. }`,
      `1. d4 d5 2. c4 e6 3. Nf3 Nf6 4. g3 { Katalan. } Be7 5. Bg2 O-O 6. O-O dxc4 { Piyonu alırız; önce gelişimi tamamlayıp sonra b5 ile tutarız. } 7. Qc2 a6 { Plan: b5, Fb7 ve c5. }`,
      `1. d4 d5 2. Nf3 Nf6 3. Bf4 { Londra. } c5 4. e3 Nc6 5. c3 Qb6 { b2'ye baskı. } 6. Qb3 c4 { Vezir kanadında yer kazanırız. } 7. Qc2 Bf5 { Beyazın vezirini tempo ile kovalarız. }`,
      `1. d4 d5 2. Bf4 Nf6 3. e3 c5 4. c3 Nc6 5. Nd2 e6 6. Ngf3 Bd6 7. Bg3 O-O { Simetrik ama sağlam; plan b6, Fb7 ve Ae4. }`
    ]
  }
]

/** Hazır paketlerde ve açılış kütüphanesinde arar */
export const packById = (id: string): RepertoirePack | undefined =>
  REPERTOIRE_PACKS.find((p) => p.id === id) ?? OPENING_COURSES.find((c) => c.id === id)
