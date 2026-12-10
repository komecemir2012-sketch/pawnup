import type { OpeningCourse } from './types'

/**
 * Açılış tuzakları: yeni ve orta seviye oyuncuların en sık karşılaştığı kısa tuzaklar. Her kurs,
 * tuzaktan yararlanan ya da ondan korunan tarafın gözünden yazılır. Hamle dizileri bilinen ana
 * hatlardır; açıklamalar bu proje için özgün yazılmıştır.
 */
export const TRAPS: OpeningCourse[] = [
  {
    id: 't-scholar-defense',
    name: 'Çoban Matına karşı savunma',
    en: "Scholar's Mate defense, Wayward Queen Attack",
    eco: 'C20',
    match: 'Wayward Queen',
    color: 'b',
    group: 'traps',
    level: 'başlangıç',
    desc: 'Vezir ve fil f7’ye birlikte saldırınca ne yapmalı? Çoban Matından korunup erken çıkan veziri tempoyla kovalamayı öğren.',
    intro:
      'Çoban Matı: beyaz veziri ve fili f7’ye yöneltip dördüncü hamlede mat etmeye çalışır. f7 açılışta yalnızca şah tarafından korunur. Doğru savunmayla erken çıkan vezir bir hedefe dönüşür ve siyah zaman kazanır.',
    lines: [
      `1. e4 e5 2. Qh5 { Vezir hem e5’e hem f7’ye bakıyor. } Nc6 { Önce e5’i koru. } 3. Bc4 { Şimdi Vxf7# tehdidi var! } g6 { Veziri kovala ve f7 tehdidini kapat. } 4. Qf3 { Vezir yine f7’ye bakıyor. } Nf6 { At, vezirin f7’ye giden yolunu kapatır ve gelişir. } 5. Ne2 Bg7 { Siyah rahat gelişti; beyaz veziri erken çıkarmanın bedelini ödüyor. }`,
      `1. e4 e5 2. Bc4 Nc6 3. Qh5 g6 4. Qf3 Nf6 5. Qb3 { Vezir fili arkadan destekliyor: Fxf7+ tehdidi. } Qe7 { f7’yi vezirle koru. } 6. Nc3 Nd4 { Veziri tempoyla kovala; siyah inisiyatifi aldı. }`
    ]
  },
  {
    id: 't-legal',
    name: 'Legal Matı',
    en: "Legal's Mate, Philidor Defense",
    eco: 'C41',
    match: 'Philidor Defense',
    color: 'w',
    group: 'traps',
    level: 'başlangıç',
    desc: 'Vezirini “bağlı” sanan rakibe şaşırtıcı bir fedâ: vezir alınırsa üç küçük taşla mat.',
    intro:
      'Legal Matı: siyah fili g4’e çıkarıp f3 atını vezire bağlar. Ama bu açmaz sahtedir. At e5’e sıçrar; siyah veziri alırsa Fxf7+ ve Ad5 ile mat olur. Almazsa da beyaz bir piyon kazanır.',
    lines: [
      `1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 { Atı vezire bağlıyor. } 4. Nc3 g6? { Gelişim gibi görünür ama e5 zayıf kaldı. } 5. Nxe5! { Vezir fedâsı! Açmaz aslında sahte. } Bxd1? { Veziri almak matla biter. } 6. Bxf7+ Ke7 7. Nd5# { Legal Matı: fil, at ve at. }`,
      `1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 dxe5 { Veziri almamak daha akıllıca. } 6. Qxg4 { Fil geri alındı: bir piyon öndeyiz ve siyahın merkezi zayıf. }`,
      `1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 Nc6 { Doğru gelişim; bu kez tuzak yok. } 5. h3 { Fili sorgula. } Bxf3 6. Qxf3 { Fil çifti ve rahat gelişim beyazda. }`
    ]
  },
  {
    id: 't-englund',
    name: 'Englund Gambiti tuzağı',
    en: 'Englund Gambit Trap',
    eco: 'A40',
    match: 'Englund Gambit',
    color: 'b',
    group: 'traps',
    level: 'başlangıç',
    desc: '1.d4 e5 ile piyon ver, sonra vezir şahı ve b2’ye çatal atar. Rakip dikkatsizse c1’de mat!',
    intro:
      'Englund Gambiti: 1.d4’e 1...e5 ile cevap verip piyon fedâ ederiz. Amaç beyazı hızlı bir tuzağa çekmek: Ve7, Vb4+ ile şah ve b2’ye çatal, sonra açmaz ve c1’de mat. Ciddi oyunda çok sağlam değildir ama tuzağını bilmek eğlencelidir.',
    lines: [
      `1. d4 e5 { Şaşırtıcı bir piyon fedâsı. } 2. dxe5 Nc6 { e5’e saldır. } 3. Nf3 Qe7 { e5’e baskı ve tuzak hazırlığı. } 4. Bf4? Qb4+ { Çatal: şah ve b2. } 5. Bd2 Qxb2 6. Bc3? Bb4! { Açmaz: fil c3 kıpırdayamaz. } 7. Qd2 Bxc3 8. Qxc3 Qc1# { Englund tuzağı: c1’de mat. }`,
      `1. d4 e5 2. dxe5 Nc6 3. Nf3 Qe7 4. Bg5 { Doğru cevap: vezire tempoyla saldırı. } f6 5. exf6 Nxf6 { Siyah hızla gelişti; piyon eksiğine karşılık aktif taşlar. }`
    ]
  },
  {
    id: 't-stafford',
    name: 'Stafford Gambiti tuzakları',
    en: 'Stafford Gambit',
    eco: 'C42',
    match: 'Stafford Gambit',
    color: 'b',
    group: 'traps',
    level: 'orta',
    desc: 'Petrov’da bir piyon ver, filleri f2’ye çevir. Dikkatsiz beyaz için vezir fedâlı mat ve vezir kazanan tuzaklar.',
    intro:
      'Stafford Gambiti: 3...Ac6 ile e5 piyonunu bırakırız. Karşılığında hatlar açılır ve filler f2’ye bakar. Doğru savunmaya karşı tam yeterli değildir, ama iki ünlü tuzak çok sık işe yarar.',
    lines: [
      `1. e4 e5 2. Nf3 Nf6 3. Nxe5 Nc6 { Piyon karşılığında hızlı gelişim. } 4. Nxc6 dxc6 { Hatlar açıldı, filler hızla oyuna giriyor. } 5. d3 Bc5 { Fil f2’ye bakıyor. } 6. Bg5? Nxe4! { Vezir fedâsı! } 7. Bxd8 Bxf2+ 8. Ke2 Bg4# { Stafford tuzağının ünlü matı. }`,
      `1. e4 e5 2. Nf3 Nf6 3. Nxe5 Nc6 4. Nxc6 dxc6 5. e5 Ne4 6. d3 Bc5! { Atı bırakıp f2’ye saldırırız. } 7. dxe4? Bxf2+ { Şah açılıyor… } 8. Kxf2 Qxd1 { …ve vezir kazanıldı. }`
    ]
  },
  {
    id: 't-lasker',
    name: 'Lasker tuzağı (Albin)',
    en: 'Albin Countergambit, Lasker Trap',
    eco: 'D08',
    match: 'Lasker Trap',
    color: 'b',
    group: 'traps',
    level: 'orta',
    desc: 'Albin Karşı Gambitinde d4 piyonu beyazın kalbine iner ve at olarak terfi eder: satrançtaki en ünlü küçük terfi.',
    intro:
      'Albin Karşı Gambiti: 2...e5 ile Vezir Gambitine karşı saldırırız. d4 piyonu beyazı sıkıştırır. Beyaz 4.e3 oynarsa Lasker tuzağı başlar: şah, fil alışverişi ve g1’de ata terfi.',
    lines: [
      `1. d4 d5 2. c4 e5 { Albin Karşı Gambiti. } 3. dxe5 d4 { d4 piyonu beyazı sıkıştırıyor. } 4. e3? Bb4+ 5. Bd2 dxe3 { Fil d2 artık açmazda. } 6. Bxb4? exf2+ 7. Ke2 fxg1=N+! { Ata terfi, üstelik şah! } 8. Ke1 Qh4+ 9. Kd2 Nc6 { Beyaz şah açıkta, siyah saldırıyor. }`,
      `1. d4 d5 2. c4 e5 3. dxe5 d4 4. e3 Bb4+ 5. Bd2 dxe3 6. Bxb4 exf2+ 7. Ke2 fxg1=N+ 8. Rxg1 Bg4+ { Şiş: şah kaçınca vezir düşer. } 9. Ke1 Qxd1+ { Fil d1’i koruyor: vezir kazanıldı. }`
    ]
  },
  {
    id: 't-elephant',
    name: 'Fil tuzağı (Vezir Gambiti)',
    en: "Queen's Gambit Declined, Elephant Trap",
    eco: 'D51',
    match: "Queen's Gambit Declined",
    color: 'b',
    group: 'traps',
    level: 'orta',
    desc: 'Vezir Gambitinde açmazdaki atı “bedava” sanan beyaza ara hamleyle cevap: vezir gider ama siyah bir taş kazanır.',
    intro:
      'Vezir Gambiti Reddi’nde f6 atı g5 filine bağlı görünür. Beyaz d5’teki piyonu alırsa siyah atla geri alır ve veziri bırakır! Fxd8’den sonra Fb4+ ara hamlesi her şeyi değiştirir.',
    lines: [
      `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Nbd7 { Tuzağı kuran hamle. } 5. cxd5 exd5 6. Nxd5? { Piyon kazanıyor gibi görünür… } Nxd5! { Veziri bırak! } 7. Bxd8 Bb4+ { Ara hamle: şah! } 8. Qd2 Bxd2+ 9. Kxd2 Kxd8 { Siyah bir taş öne geçti. }`,
      `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Nbd7 5. e3 Be7 6. Nf3 O-O { Normal oyun: sağlam gelişim ve rok. }`
    ]
  },
  {
    id: 't-noahs-ark',
    name: 'Nuh’un Gemisi tuzağı',
    en: "Ruy Lopez, Noah's Ark Trap",
    eco: 'C70',
    match: "Noah's Ark Trap",
    color: 'b',
    group: 'traps',
    level: 'orta',
    desc: 'İspanyol’da b3 filini piyon zinciriyle hapset: a6, b5, c5 ve c4 ile fil kaçacak yer bulamaz.',
    intro:
      'Nuh’un Gemisi: İspanyol Açılışında beyaz fil a4–b3 köşegeninde kalır. Beyaz merkezde açgözlü davranıp veziriyle d4’ü alırsa ...c5 ve ...c4 ile fil piyonların arasında hapsolur.',
    lines: [
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 d6 5. d4 b5 6. Bb3 Nxd4 { Merkezde alışveriş. } 7. Nxd4 exd4 8. Qxd4? { Doğal ama hata. } c5 { Veziri kovala. } 9. Qd5 Be6 10. Qc6+ Bd7 11. Qd5 c4 { Fil b3 hapsoldu. }`,
      `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 d6 5. d4 b5 6. Bb3 Nxd4 7. Nxd4 exd4 8. Qxd4? c5 9. Qd3 { Vezir geri çekilir… } c4 { …ama fil yine hapsoldu. } 10. Bxc4 bxc4 11. Qxc4 { Beyaz fil için yalnızca iki piyon aldı. }`
    ]
  }
]
