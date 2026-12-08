import type { DrillGroup, EndgameDrill } from '../endgame'

/** Oyun sonu alıştırmaları (özgün metinler; pozisyonlar temel teori, testte motorla doğrulanır). */
export const ENDGAME_DRILLS: EndgameDrill[] = [
  {
    id: 'eg-iki-kale',
    group: 'mates',
    level: 1,
    title: 'İki kale ile mat (merdiven)',
    desc: 'İki kale sırayla birer yatay keserek şahı kenara iter. Şahının yardımına gerek yok.',
    tips: ['Bir kale yatayı keser, diğeri bir sonraki yataydan şah çeker.', 'Rakip şah kaleye yaklaşırsa kaleyi tahtanın öbür ucuna kaçır.'],
    fen: '4k3/8/8/8/8/8/8/R3K2R w - - 0 1',
    side: 'w',
    goal: 'win'
  },
  {
    id: 'eg-vezir',
    group: 'mates',
    level: 1,
    title: 'Vezir ile mat',
    desc: 'Vezirle şahı kenara sıkıştır, sonra kendi şahını getir. Pat yapmamaya dikkat et.',
    tips: ['Veziri rakip şahtan bir at hamlesi uzağa koy: şah her adımda küçülen bir kutuya girer.', 'Şah köşeye girince veziri oynatma; kendi şahını yaklaştır (yoksa pat olur).', 'Mat, vezir şahın desteğiyle rakip şahın dibine gelince olur.'],
    fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
    side: 'w',
    goal: 'win'
  },
  {
    id: 'eg-kale',
    group: 'mates',
    level: 2,
    title: 'Kale ile mat',
    desc: 'Kale tek başına mat edemez; şahınla birlikte rakip şahı kenara it.',
    tips: ['Kale bir yatayı ya da sütunu keser; şahın rakip şahın karşısına (opozisyona) geçer.', 'Şahlar karşı karşıya geldiğinde kaleyle şah çek: rakip bir yatay geriler.', 'Opozisyon sende değilse kaleyle bir "bekleme hamlesi" yap.'],
    fen: '8/8/8/4k3/8/8/8/4K2R w - - 0 1',
    side: 'w',
    goal: 'win'
  },
  {
    id: 'eg-iki-fil',
    group: 'mates',
    level: 3,
    title: 'İki fil ile mat',
    desc: 'İki fil yan yana durduğunda aşılmaz bir duvar örer. Şahı önce kenara, sonra köşeye sür.',
    tips: ['Filleri yan yana tut: iki komşu çapraz rakip şahı hapseder.', 'Şahın her zaman fillere yakın dursun ve onlarla birlikte ilerlesin.', 'Mat yalnızca köşede olur; son hamlelerde pat tuzağına dikkat.'],
    fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1',
    side: 'w',
    goal: 'win'
  },
  {
    id: 'eg-piyon-kazan',
    group: 'pawn',
    level: 2,
    title: 'Şah + piyon: kazanç',
    desc: 'Şahın piyonunun önünde ve 6. yatayda: bu pozisyon sıra kimde olursa olsun kazanır. Piyonu güvenle vezire çıkar.',
    tips: ['Önce şah, sonra piyon: şahın terfi karesini kontrol eden karelere (d7 ya da f7) girsin.', 'Piyonu erken sürüp şahının önüne geçirme; opozisyonu kaybedersin.', 'Terfi ettiğin vezir alınmamalı: terfi karesini şahınla koru.'],
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    side: 'w',
    goal: 'win',
    winBy: 'promote'
  },
  {
    id: 'eg-piyon-berabere',
    group: 'pawn',
    level: 2,
    title: 'Şah + piyona karşı savunma',
    desc: 'Siyahsın ve bir piyon geridesin. Opozisyonu doğru alırsan beyaz piyonunu terfi ettiremez.',
    tips: ['Şahını piyonun önünde tut ve geri çekilirken hep düz geri git.', 'Rakip şah öne çıktığında tam karşısına geç (opozisyon).', 'Piyon 7. yataya şah çekmeden gelirse pat olur: berabere.'],
    fen: '4k3/8/8/4K3/4P3/8/8/8 b - - 0 1',
    side: 'b',
    goal: 'draw',
    hold: 12
  },
  {
    id: 'eg-lucena',
    group: 'rook',
    level: 4,
    title: 'Lucena: köprü kur',
    desc: 'Piyonun 7. yatayda, şahın önünde sıkışmış. Köprü kurarak şahını dışarı çıkar ve piyonu terfi ettir.',
    tips: ['Önce kaleyle şah çekip rakip şahı bir sütun uzaklaştır.', 'Kaleni 4. yataya getir (köprü).', 'Şahın dışarı çıkınca gelen şahlara doğru yürü; sonunda kalen araya girer.'],
    fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1',
    side: 'w',
    goal: 'win',
    winBy: 'promote'
  },
  {
    id: 'eg-philidor',
    group: 'rook',
    level: 4,
    title: 'Philidor: 6. yatayı tut',
    desc: 'Siyahsın, bir piyon geridesin. Kalenle 6. yatayı tut; piyon ilerleyince arkaya geçip sonsuz şah çek.',
    tips: ['Kalen b6-h6 arasında beklesin: beyaz şah 6. yataya giremez.', 'Beyaz e6 oynadığı anda kaleni 1. yataya indir.', 'Sonra arkadan şah çek; beyaz şahın saklanacak yeri yoktur.'],
    fen: '4k3/R7/1r6/3KP3/8/8/8/8 w - - 0 1',
    side: 'b',
    goal: 'draw',
    hold: 14
  },
  {
    id: 'eg-yanlis-fil',
    group: 'practical',
    level: 3,
    title: 'Yanlış renkli fil',
    desc: 'Beyazın bir fili ve kale piyonu fazla, ama fil terfi karesini (h8) kontrol edemiyor. Şahını köşeye götür ve orada kal.',
    tips: ['Hedef h8 köşesi: oraya giren şah çıkarılamaz.', 'Köşedeyken yalnızca g8-h8 (ya da g7-h8) arasında gidip gel.', 'Rakip çok yaklaşırsa pat olur: berabere.'],
    fen: '8/6k1/8/5K1P/8/3B4/8/8 b - - 0 1',
    side: 'b',
    goal: 'draw',
    hold: 12
  },
  {
    id: 'eg-dis-gecer',
    group: 'practical',
    level: 3,
    title: 'Dış geçer piyon',
    desc: 'a piyonun rakip şahı oyalar. O piyonla uğraşırken sen şah kanadındaki piyonları topla ve terfi et.',
    tips: ['Önce şahını merkeze getir.', 'a piyonunu sür: rakip şah onu durdurmak için kanadını terk etmek zorunda.', 'Rakip şah uzaklaşınca şahınla diğer kanattaki piyonlara dal.'],
    fen: '8/5pk1/6p1/8/P7/6P1/5PK1/8 w - - 0 1',
    side: 'w',
    goal: 'win',
    winBy: 'promote'
  }
]

export const DRILL_GROUPS: { id: DrillGroup; name: string }[] = [
  { id: 'mates', name: 'Temel matlar' },
  { id: 'pawn', name: 'Piyon sonları' },
  { id: 'rook', name: 'Kale sonları' },
  { id: 'practical', name: 'Pratik sonlar' }
]

export const drillById = (id: string): EndgameDrill | undefined => ENDGAME_DRILLS.find((d) => d.id === id)
