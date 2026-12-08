import type { Lesson } from '../../lessons'

/** Seviye 3 — Orta (1000–1400): açarak saldırı, savunucuyu kaldırma, piyon yapısı, şah güvenliği, piyon sonları. */
export const LEVEL3: Lesson[] = [
  {
    id: 'l3-acarak-saldiri',
    level: 3,
    title: 'Açarak saldırı ve çifte şah',
    summary: 'Bir taşı çekip arkasındaki taşın saldırısını aç.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Gizli saldırı',
        text: 'Bir taşın yolunu kendi taşın kapatıyorsa, öndeki taşı çektiğinde arkadaki taşın saldırısı "açılır". Öndeki taş da çekilirken başka bir tehdit yaratırsa rakip iki tehdide birden cevap veremez.\nÖndeki taş şah çekerek çekilirse en güçlüsüdür: rakip önce şahı gidermek zorundadır.',
        fen: '4k3/8/8/3q4/8/3B4/8/3R2K1 w - - 0 1',
        arrows: [['d1', 'd5']],
        squares: ['d3']
      },
      {
        type: 'play',
        title: 'Açarak saldır',
        text: 'Filin, kalenin vezire bakışını kapatıyor. Fili şah çekerek çek. Dikkat: fil alınamayacağı bir kareye gitmeli!',
        fen: '4k3/8/8/3q4/8/3B4/8/3R2K1 w - - 0 1',
        line: ['Bg6+'],
        success: 'Siyah şahı gidermek zorunda; vezir kaleye kalıyor. Fb5+ de şahtı ama vezir fili alırdı.',
        hint: 'İki kareden şah çekilebilir; birinde vezir fili alır.'
      },
      {
        type: 'info',
        title: 'Çifte şah',
        text: 'Açarak şahta çekilen taş da şah çekerse iki taş birden şah çeker. Çifte şahta araya girmek ya da taş almak işe yaramaz: tek çare şahı oynatmaktır. Bu yüzden çifte şah satrancın en zorlayıcı hamlesidir.',
        fen: '4k3/1q6/3N4/8/8/8/8/4RK2 b - - 0 1',
        arrows: [
          ['e1', 'e8'],
          ['d6', 'e8'],
          ['d6', 'b7']
        ]
      },
      {
        type: 'play',
        title: 'Çifte şahla vezir kazan',
        text: 'Atını öyle bir kareye oynat ki hem kale hem at şah çeksin, at ayrıca vezire saldırsın.',
        fen: '4k3/1q6/8/8/4N3/8/8/4RK2 w - - 0 1',
        line: ['Nd6+', 'Kd7', 'Nxb7'],
        success: 'Çifte şah: siyah yalnızca şahını oynatabildi ve vezir düştü.',
        hint: 'At hangi kareden hem e8’e hem b7’ye bakar?'
      },
      {
        type: 'choice',
        text: 'Çifte şaha karşı ne yapılabilir?',
        options: ['Şah çeken taşlardan biri alınır', 'Araya taş konur', 'Yalnızca şah oynatılır'],
        answer: 2,
        success: 'İki şahı birden kesmek ya da almak mümkün değildir.'
      }
    ],
    quiz: [
      {
        type: 'play',
        text: 'Açarak saldırıyla vezir kazan.',
        fen: '3q2k1/5ppp/8/8/8/3B4/8/3R2K1 w - - 0 1',
        line: ['Bxh7+'],
        success: 'Fil şah çekerek çekildi; kale veziri alıyor.'
      },
      {
        type: 'play',
        text: 'Fili öyle çek ki kale şah çeksin ve fil vezire saldırsın.',
        fen: '7k/8/8/q7/7B/8/8/6KR w - - 0 1',
        line: ['Be1+'],
        accept: ['Bd8+'],
        success: 'Açarak şah: vezir kurtulamaz.'
      },
      {
        type: 'choice',
        text: 'Açarak saldırıda öndeki taş en iyi nasıl çekilir?',
        options: ['Kendi tehdidini yaratarak (tercihen şahla)', 'Mümkün olduğunca geriye', 'Fark etmez'],
        answer: 0,
        success: 'İki tehdit aynı anda: rakip ikisini birden karşılayamaz.'
      }
    ]
  },
  {
    id: 'l3-savunucuyu-kaldirma',
    level: 3,
    title: 'Savunucuyu kaldırma ve saptırma',
    summary: 'Bir kareyi ya da taşı koruyan taşı etkisiz hale getir.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Koruyanı bul',
        text: 'Bir taktik "neredeyse" çalışıyorsa, onu engelleyen tek taşı ara. O taşı alırsan, kovalarsan ya da başka yere çekersen taktik çalışır.\nBu pozisyonda h7’de mat var gibi: vezir ve fil oraya bakıyor. Ama f6’daki at h7’yi koruyor.',
        fen: '5rk1/5ppp/5n2/7Q/8/3B4/8/5RK1 w - - 0 1',
        arrows: [
          ['h5', 'h7'],
          ['d3', 'h7'],
          ['f6', 'h7']
        ]
      },
      {
        type: 'play',
        title: 'Koruyanı al',
        text: 'h7’yi koruyan atı ortadan kaldır, sonra mat et.',
        fen: '5rk1/5ppp/5n2/7Q/8/3B4/8/5RK1 w - - 0 1',
        line: ['Rxf6', 'gxf6', 'Qxh7#'],
        mate: true,
        success: 'Kale feda edildi ama karşılığında mat geldi. Değer hesabı yaparken matı unutma!',
        hint: 'Kalen f sütununda neye bakıyor?'
      },
      {
        type: 'info',
        title: 'Saptırma',
        text: 'Koruyan taşı alamıyorsan onu görevinden uzaklaştır: ona reddedemeyeceği bir şey teklif et. Aşağıda siyah vezir son yatayı koruyor. Onu oradan çekersen son yatay matı gelir.',
        fen: '3q2k1/5ppp/8/8/4Q3/8/5PPP/4R1K1 w - - 0 1',
        arrows: [['e4', 'e8']]
      },
      {
        type: 'mate',
        title: 'Vezir fedası',
        text: 'İki hamlede mat et. Önce vezirini feda et!',
        fen: '3q2k1/5ppp/8/8/4Q3/8/5PPP/4R1K1 w - - 0 1',
        n: 2,
        success: 'Siyah vezir e8’e çekildi ve kale aynı karede mat etti.',
        hint: 'Şah çek: vezir e8’e.'
      },
      {
        type: 'choice',
        text: 'Bir kombinezon tek bir savunma taşı yüzünden çalışmıyor. İlk aklına gelmesi gereken soru?',
        options: ['Başka bir plan bulmalıyım', 'O taşı alabilir, kovalayabilir ya da saptırabilir miyim?', 'Beraberlik teklif etmeliyim'],
        answer: 1,
        success: 'Savunucuya saldırmak, taktiklerin yarısının anahtarıdır.'
      }
    ],
    quiz: [
      {
        type: 'mate',
        text: 'İki hamlede mat et.',
        fen: '2q3k1/5ppp/8/8/3Q4/8/5PPP/3R2K1 w - - 0 1',
        n: 2,
        success: 'Aynı fikir: veziri feda et, kaleyle mat et.'
      },
      {
        type: 'play',
        text: 'h7’yi koruyan taşı ortadan kaldır.',
        fen: '5rk1/5ppp/5n2/6N1/8/3Q4/8/5RK1 w - - 0 1',
        line: ['Rxf6'],
        success: 'At gidince Vxh7 matı tehdidi karşılanamaz.'
      },
      {
        type: 'choice',
        text: '"Saptırma" ne demektir?',
        options: ['Rakip taşı koruduğu kareden ya da hattan uzaklaştırmak', 'Kendi taşını geri çekmek', 'Piyon sürmek'],
        answer: 0,
        success: 'Taş görevini bırakınca koruduğu şey düşer.'
      }
    ]
  },
  {
    id: 'l3-piyon-yapisi',
    level: 3,
    title: 'Piyon yapısı',
    summary: 'İzole, çift ve geçer piyonları tanı; planını yapıya göre kur.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Piyonlar oyunun iskeletidir',
        text: 'Piyonlar geri gidemez; bu yüzden yapı uzun süre aynı kalır ve planını belirler. Üç kavram işini görür:\n• İzole piyon: yanındaki sütunlarda kendi piyonu yok, onu yalnızca taşlar koruyabilir.\n• Çift piyon: aynı sütunda iki piyon; birbirini koruyamaz.\n• Geçer piyon: önünde ve yan sütunlarda onu durduracak rakip piyon yok.',
        fen: '4k3/pp3ppp/8/3p4/8/8/PP3PPP/4K3 w - - 0 1',
        squares: ['d5']
      },
      {
        type: 'choice',
        title: 'İzole piyon',
        text: 'Siyahın hangi piyonu izole?',
        fen: '4k3/pp3ppp/8/3p4/8/8/PP3PPP/4K3 w - - 0 1',
        options: ['a7', 'd5', 'g7'],
        answer: 1,
        success: 'c ve e sütunlarında siyah piyon yok: d5’i yalnızca taşlar koruyabilir. Önündeki d4 karesi de senin taşların için ideal bir yuvadır.'
      },
      {
        type: 'info',
        title: 'Geçer piyon',
        text: 'Geçer piyon bir "vezir adayı"dır. Rakip onu durdurmak için bir taşını bağlamak zorunda kalır. Kural: geçer piyonu sür, rakibin geçer piyonunun önünü kapat (blokaj).',
        fen: '8/5ppp/8/P4k2/8/8/5PPP/6K1 w - - 0 1',
        arrows: [['a5', 'a8']]
      },
      {
        type: 'play',
        title: 'Piyonu sür',
        text: 'Siyah şah a piyonuna yetişemeyecek kadar uzakta. Sür!',
        fen: '8/5ppp/8/P4k2/8/8/5PPP/6K1 w - - 0 1',
        line: ['a6'],
        success: 'Şah piyonun "karesinin" dışında kaldı; piyon vezir çıkacak.'
      },
      {
        type: 'play',
        title: 'Piyon kırması',
        text: 'Üçe karşı üç piyon var ama sen kendine geçer piyon yaratabilirsin. Ortadaki piyonla başla.',
        fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1',
        line: ['b6', 'cxb6', 'a6', 'bxa6', 'c6'],
        success: 'İki piyon feda edildi, üçüncüsü durdurulamıyor. Bu kalıbı ezberle!',
        hint: 'b piyonunu sür; hangi piyon alırsa diğer taraftan devam et.'
      }
    ],
    quiz: [
      {
        type: 'choice',
        text: 'Beyazın hangi piyonu geçer piyon?',
        fen: '4k3/5ppp/8/P7/8/8/5PPP/4K3 w - - 0 1',
        options: ['a5', 'f2', 'h2'],
        answer: 0,
        success: 'a ve b sütunlarında siyah piyon yok.'
      },
      {
        type: 'choice',
        text: 'Çift piyonların en büyük zayıflığı nedir?',
        options: ['Çok yavaş ilerlerler', 'Birbirlerini koruyamazlar ve öndeki arkadakinin yolunu keser', 'Geçerken alamazlar'],
        answer: 1,
        success: 'Ama dikkat: çift piyon bazen açık bir sütun kazandırır.'
      },
      {
        type: 'play',
        text: 'Geçer piyonu sür.',
        fen: '8/8/8/8/P7/8/8/3k3K w - - 0 1',
        line: ['a5'],
        success: 'Siyah şah yetişemez.'
      }
    ]
  },
  {
    id: 'l3-sah-guvenligi',
    level: 3,
    title: 'Şah güvenliği ve saldırı',
    summary: 'Piyon kalkanını koru, rakibin kalkanındaki delikleri kullan.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Piyon kalkanı',
        text: 'Rok yaptıktan sonra şahının önündeki üç piyon onun kalkanıdır. Bu piyonları gereksiz yere sürme: her sürüş arkada bir delik bırakır.\nRakibin şahı merkezde kaldıysa tam tersini yap: merkezi aç, hatları aç, taşlarını şaha yönelt.',
        fen: 'r4rk1/ppp2ppp/8/8/8/8/PPP2PPP/R4RK1 w - - 0 1',
        squares: ['f7', 'g7', 'h7', 'f2', 'g2', 'h2']
      },
      {
        type: 'info',
        title: 'Batarya',
        text: 'Aynı hat üzerinde art arda dizilmiş iki taşa batarya denir. Vezir + fil bataryası h7 (ya da h2) karesine yöneldiğinde mat tehdidi doğar.',
        fen: 'r4rk1/ppp2ppp/8/8/4Q3/3B4/PPP2PPP/6K1 w - - 0 1',
        arrows: [
          ['d3', 'h7'],
          ['e4', 'h7']
        ]
      },
      {
        type: 'play',
        title: 'Bataryayı savun',
        text: 'Siyahsın ve sıra sende. Beyaz Vxh7 ile mat tehdit ediyor. Çaprazı kapat.',
        fen: 'r4rk1/ppp2ppp/8/8/4Q3/3B4/PPP2PPP/6K1 b - - 0 1',
        line: ['g6'],
        accept: ['f5'],
        free: true,
        success: 'Tehdit geçti. Ama dikkat: g6 sürüldüğü için f6 ve h6 kareleri artık zayıf. Her savunmanın bir bedeli vardır.',
        hint: 'Bir piyon, fil ve vezirin h7’ye bakışını keser.'
      },
      {
        type: 'mate',
        title: 'Uzun çapraz',
        text: 'Vezir ve fil uzun çaprazda. Mat et.',
        fen: '6k1/5ppp/8/8/3Q4/2B5/5PPP/6K1 w - - 0 1',
        n: 1,
        success: 'g7 karesi yalnızca şah tarafından korunuyordu.'
      },
      {
        type: 'choice',
        text: 'Rakibin şahı merkezde kaldı ve sen rok yaptın. En mantıklı plan?',
        options: ['Kanat piyonlarını sürmek', 'Merkezi piyon değişimleriyle açmak', 'Vezirleri değişmek'],
        answer: 1,
        success: 'Açık hatlar, merkezde kalan şaha giden otoyollardır.'
      }
    ],
    quiz: [
      {
        type: 'mate',
        text: 'Tek hamlede mat et.',
        fen: 'r4rk1/ppp2ppp/8/8/4Q3/3B4/PPP2PPP/6K1 w - - 0 1',
        n: 1,
        success: 'Batarya işini yaptı.'
      },
      {
        type: 'choice',
        text: 'Rok yaptıktan sonra şahının önündeki piyonları neden gereksiz yere sürmemelisin?',
        options: ['Piyonlar değer kaybeder', 'Arkalarında rakibin kullanabileceği zayıf kareler kalır', 'Rok hakkı kaybolur'],
        answer: 1,
        success: 'Piyon geri gidemez; delik kalıcıdır.'
      },
      {
        type: 'choice',
        text: '"Batarya" nedir?',
        options: ['İki piyonun yan yana durması', 'Aynı hatta art arda dizilen iki uzun menzilli taş', 'Şah ve kalenin yer değiştirmesi'],
        answer: 1,
        success: 'Vezir+fil, kale+kale, vezir+kale bataryaları en sık görülenlerdir.'
      }
    ]
  },
  {
    id: 'l3-piyon-sonlari',
    level: 3,
    title: 'Piyon sonları: kare kuralı ve opozisyon',
    summary: 'Şah piyonu yakalar mı? Şahlar karşı karşıya gelince kim kazanır?',
    minutes: 9,
    steps: [
      {
        type: 'info',
        title: 'Kare kuralı',
        text: 'Yalnız şah, geçer piyonu yakalayabilir mi? Saymana gerek yok: piyondan terfi karesine kadar bir kare çiz. Sırası gelen şah bu karenin içine girebiliyorsa piyonu yakalar.\nBurada kare a4-a8-e8-e4. Siyah şah d1’de: karenin çok dışında.',
        fen: '8/8/8/8/P7/8/8/3k3K w - - 0 1',
        squares: ['a4', 'a8', 'e8', 'e4']
      },
      {
        type: 'choice',
        title: 'Yetişir mi?',
        text: 'Sıra siyahta. Siyah şah beyaz piyonu yakalayabilir mi?',
        fen: '8/8/8/P7/8/5k2/8/7K b - - 0 1',
        options: ['Evet', 'Hayır'],
        answer: 1,
        success: 'Kare a5-a8-d8-d5. Şah f3’ten bir hamlede en fazla e4’e gelir; e sütunu karenin dışında. Piyon vezir çıkar.'
      },
      {
        type: 'info',
        title: 'Opozisyon',
        text: 'İki şah aynı sütunda, aralarında tek kare varken karşı karşıya duruyorsa, hamle sırası OLMAYAN taraf "opozisyonu almıştır": rakip şah yana çekilmek zorunda kalır.\nŞah + piyon sonlarında savunan taraf opozisyonu tutarsa berabere yapar.',
        fen: '8/8/8/3k4/8/3K4/3P4/8 w - - 0 1',
        arrows: [['d3', 'd5']]
      },
      {
        type: 'play',
        title: 'Opozisyonu al',
        text: 'Siyahsın. Beyaz şah piyonunun önünde ilerlemek istiyor. Tek doğru hamleyle karşısına geç.',
        fen: '4k3/8/8/3K4/4P3/8/8/8 b - - 0 1',
        line: ['Kd7'],
        success: 'Şahlar karşı karşıya ve sıra beyazda: opozisyon sende. Beyaz ilerleyemez; oyun berabere.',
        hint: 'Beyaz şahla aynı sütuna, arada bir kare kalacak şekilde.'
      },
      {
        type: 'info',
        title: 'Altın kural',
        text: 'Kazanmaya çalışan taraf için: şahın piyonunun ÖNÜNDE yürümeli. Şah 6. yataya piyonunun önünde ulaşırsa (kenar piyonu hariç) oyun kazanılır.\nSavunan taraf için: piyonun önündeki kareyi tut, geri çekilirken hep dümdüz geri git ki opozisyonu alabilesin.',
        fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
        squares: ['e6']
      }
    ],
    quiz: [
      {
        type: 'play',
        text: 'Beyazsın ve savunuyorsun. Opozisyonu alarak berabere yap.',
        fen: '8/8/8/4p3/3k4/8/4K3/8 w - - 0 1',
        line: ['Kd2'],
        success: 'Siyah şahın tam karşısı: d3, e3 ve f3 karelerine giremez, piyonunu ilerletemez.'
      },
      {
        type: 'choice',
        text: 'Sıra siyahta. Siyah şah piyonu yakalar mı?',
        fen: '8/8/8/8/P3k3/8/8/7K b - - 0 1',
        options: ['Evet', 'Hayır'],
        answer: 0,
        success: 'Kare a4-a8-e8-e4. Şah e4’te, karenin köşesinde: içeride sayılır ve piyona yetişir.'
      },
      {
        type: 'choice',
        text: 'Opozisyon kimdedir?',
        options: ['Hamle sırası gelen tarafta', 'Şahlar karşı karşıyayken hamle sırası OLMAYAN tarafta', 'Piyonu olan tarafta'],
        answer: 1,
        success: 'Hamle yapmak zorunda olan şah yol vermek zorunda kalır.'
      }
    ]
  }
]
