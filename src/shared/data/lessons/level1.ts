import type { Lesson } from '../../lessons'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/** Seviye 1 — Temeller (0–600): tahta, taşlar, şah/mat/pat, özel hamleler, ilk matlar. */
export const LEVEL1: Lesson[] = [
  {
    id: 'l1-tahta-ve-degerler',
    level: 1,
    title: 'Tahta ve taşların değeri',
    summary: 'Kareleri adlandırmayı ve hangi taşın ne kadar değerli olduğunu öğren.',
    minutes: 5,
    steps: [
      {
        type: 'info',
        title: 'Tahta',
        text: 'Satranç tahtası 8×8 = 64 karedir. Sütunlar a’dan h’ye harflerle, yataylar 1’den 8’e rakamlarla adlandırılır.\nHer karenin bir adı vardır: önce harf, sonra rakam. Beyaz şah e1’de, siyah şah e8’de başlar.',
        fen: START,
        squares: ['e1', 'e8']
      },
      {
        type: 'info',
        title: 'Merkez',
        text: 'Tahtanın ortasındaki dört kare (d4, e4, d5, e5) merkezdir. Merkezdeki taşlar daha çok kareye ulaşır; bu yüzden oyunun başında herkes merkez için savaşır.',
        fen: START,
        squares: ['d4', 'e4', 'd5', 'e5']
      },
      {
        type: 'info',
        title: 'Taşların değeri',
        text: 'Taşların gücünü piyonla ölçeriz:\nPiyon 1 · At 3 · Fil 3 · Kale 5 · Vezir 9.\nŞahın değeri yoktur: şahı kaybeden oyunu kaybeder. Bu sayılar bir kural değil, takas yaparken kullanacağın bir rehberdir.',
        fen: START
      },
      {
        type: 'choice',
        text: 'Rakibin kalesini almak için kendi filini vermen gerekiyor. Bu takas senin için nasıl?',
        options: ['Kötü: 3 puan verip 5 alırım demek yanlış', 'İyi: 3 puan verip 5 puan alırım', 'Eşit'],
        answer: 1,
        success: 'Doğru. Fil 3, kale 5 puan: 2 puan kazançlısın. Buna "kalite kazanmak" denir.'
      },
      {
        type: 'play',
        title: 'Bedava taşı al',
        text: 'Siyahın kalesini hiçbir taş korumuyor. Vezirinle al!',
        fen: '4k3/8/8/3r4/8/8/3Q4/4K3 w - - 0 1',
        line: ['Qxd5'],
        success: 'Güzel! Korunmayan taşa "askıda taş" denir. Her hamleden önce tahtada askıda taş var mı diye bak.',
        hint: 'Vezir d sütununda yukarı doğru gidebilir.'
      }
    ],
    quiz: [
      {
        type: 'choice',
        text: 'Hangisi daha değerlidir?',
        options: ['Bir kale', 'Bir at', 'İkisi eşit'],
        answer: 0,
        success: 'Kale 5, at 3 puandır.'
      },
      {
        type: 'choice',
        text: 'Vezir kaç piyon değerindedir?',
        options: ['5', '7', '9'],
        answer: 2,
        success: 'Vezir 9 puanla en güçlü taştır.'
      },
      {
        type: 'play',
        text: 'Askıdaki taşı bul ve al.',
        fen: 'r3k3/8/8/8/8/8/8/R3K3 w - - 0 1',
        line: ['Rxa8+'],
        success: 'Kaleyi bedavaya aldın, üstelik şah çektin.'
      }
    ]
  },
  {
    id: 'l1-taslar-nasil-oynar',
    level: 1,
    title: 'Taşlar nasıl hareket eder?',
    summary: 'Her taşı tahtada kendin oynatarak hareketlerini pekiştir.',
    minutes: 7,
    steps: [
      {
        type: 'info',
        title: 'Altı çeşit taş',
        text: 'Kale düz, fil çapraz, vezir hem düz hem çapraz gider. At "L" çizer ve taşların üzerinden atlayabilen tek taştır. Şah her yöne bir kare gider. Piyon ileri gider ama çapraz alır.',
        fen: START
      },
      {
        type: 'play',
        title: 'Kale',
        text: 'Kale yatay ve dikey, istediği kadar kare gider. Kaleyi a8 karesine götür.',
        fen: '7k/8/8/8/8/8/8/R6K w - - 0 1',
        line: ['Ra8+'],
        free: true,
        success: 'Kale bütün sütunu tek hamlede geçti ve şah çekti.'
      },
      {
        type: 'play',
        title: 'Fil',
        text: 'Fil yalnızca çapraz gider ve hep aynı renkteki karelerde kalır. Fili h6 karesine götür.',
        fen: '7k/8/8/8/8/8/8/2B4K w - - 0 1',
        line: ['Bh6'],
        free: true,
        success: 'Bu fil siyah karelerin fili: beyaz bir kareye hiçbir zaman basamaz.'
      },
      {
        type: 'play',
        title: 'At',
        text: 'At iki kare düz, bir kare yana gider (L harfi). Atı c3 karesine oynat.',
        fen: '7k/8/8/8/8/8/8/1N5K w - - 0 1',
        line: ['Nc3'],
        accept: ['Na3', 'Nd2'],
        free: true,
        success: 'At her hamlede bulunduğu karenin rengini değiştirir.'
      },
      {
        type: 'play',
        title: 'Piyon',
        text: 'Piyon ileri doğru bir kare gider; ilk hamlesinde istersen iki kare gidebilir. e piyonunu iki kare sür.',
        fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',
        line: ['e4'],
        free: true,
        success: 'Piyonlar geri gidemez. Bu yüzden her piyon hamlesi kalıcıdır; iyi düşün.'
      },
      {
        type: 'play',
        title: 'Piyon çapraz alır',
        text: 'Piyon düz gider ama taşı çapraz alır. d4’teki siyah piyonu al.',
        fen: '4k3/8/8/8/3p4/4P3/8/4K3 w - - 0 1',
        line: ['exd4'],
        free: true,
        success: 'Önündeki kare doluysa piyon ilerleyemez; yalnızca çaprazındaki taşı alabilir.'
      }
    ],
    quiz: [
      {
        type: 'choice',
        text: 'Hangi taş diğer taşların üzerinden atlayabilir?',
        options: ['Vezir', 'At', 'Kale'],
        answer: 1,
        success: 'Yalnızca at atlayabilir.'
      },
      {
        type: 'choice',
        text: 'Piyon rakip taşı nasıl alır?',
        options: ['Düz ilerleyerek', 'Çapraz, bir kare ileri', 'Geriye doğru'],
        answer: 1,
        success: 'Piyon çapraz alır.'
      },
      {
        type: 'play',
        text: 'Atınla siyah piyonu al.',
        fen: '4k3/8/8/8/8/2p5/8/1N2K3 w - - 0 1',
        line: ['Nxc3'],
        success: 'At b1’den c3’e L çizerek gitti.'
      }
    ]
  },
  {
    id: 'l1-sah-mat-pat',
    level: 1,
    title: 'Şah, mat ve pat',
    summary: 'Oyunun nasıl kazanıldığını ve pat tuzağından nasıl kaçınılacağını öğren.',
    minutes: 7,
    steps: [
      {
        type: 'info',
        title: 'Şah',
        text: 'Bir taş rakip şaha saldırıyorsa buna "şah" denir. Şah çekilen taraf bunu hemen gidermek zorundadır. Üç yol vardır:\n1) Şahı güvenli bir kareye kaçırmak,\n2) Araya taş koymak,\n3) Şah çeken taşı almak.',
        fen: '4k3/8/8/8/8/8/8/4R1K1 b - - 0 1',
        arrows: [['e1', 'e8']]
      },
      {
        type: 'play',
        title: 'Şah çeken taşı al',
        text: 'Siyah vezir şahının hemen yanına gelip şah çekti ama onu koruyan taş yok. Ne yaparsın?',
        fen: '4k3/8/8/8/8/8/4q3/R3K3 w - - 0 1',
        line: ['Kxe2'],
        success: 'Şah, korunmayan taşı alabilir. Korunan taşı alamaz, çünkü şah saldırı altındaki kareye giremez.'
      },
      {
        type: 'info',
        title: 'Mat',
        text: 'Şah çekilmiş ve kurtulmanın hiçbir yolu yoksa bu "mat"tır ve oyun biter. Aşağıdaki pozisyonda beyaz kale son yatayda şah çekiyor; siyah şahın kendi piyonları kaçış karelerini kapatıyor.',
        fen: 'R5k1/5ppp/8/8/8/8/8/4K3 b - - 0 1',
        arrows: [['a8', 'g8']],
        squares: ['f7', 'g7', 'h7']
      },
      {
        type: 'mate',
        title: 'Tek hamlede mat',
        text: 'Sıra sende: tek hamlede mat et.',
        fen: '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1',
        n: 1,
        success: 'Buna "son yatay matı" denir. Şahın önündeki piyonlar bazen onu hapseder.',
        hint: 'Kaleyi siyah şahın bulunduğu yataya götür.'
      },
      {
        type: 'info',
        title: 'Pat',
        text: 'Sırası gelen tarafın şahı tehdit altında değilse ama oynayacak hiçbir yasal hamlesi de yoksa oyun "pat" olur ve berabere biter.\nBu pozisyonda sıra siyahta: şah çekilmemiş ama şahın gidebileceği kare yok. Beyaz bir vezir fazlasıyla kazanamadı!',
        fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',
        squares: ['g8', 'g7', 'h7']
      },
      {
        type: 'mate',
        title: 'Pat yapma, mat et!',
        text: 'Sıra beyazda. Vezir f7’ye giderse pat olur. Mat eden hamleyi bul.',
        fen: '7k/8/4Q1K1/8/8/8/8/8 w - - 0 1',
        n: 1,
        success: 'Üstünken her hamleden önce rakibin oynayacak hamlesi kalıyor mu diye bak.',
        hint: 'Vezirle son yataydan şah çek.'
      }
    ],
    quiz: [
      {
        type: 'choice',
        text: 'Şahın tehdit altında değil ama hiçbir yasal hamlen yok. Sonuç?',
        options: ['Kaybedersin', 'Pat: berabere', 'Sıranı geçersin'],
        answer: 1,
        success: 'Pat berabere sayılır.'
      },
      {
        type: 'choice',
        text: 'Şah çekildiğinde aşağıdakilerden hangisi bir kurtuluş yolu DEĞİLDİR?',
        options: ['Şahı kaçırmak', 'Araya taş koymak', 'Başka bir taşla karşı saldırı yapıp şahı yerinde bırakmak'],
        answer: 2,
        success: 'Şah tehdidi mutlaka giderilmelidir; görmezden gelinemez.'
      },
      {
        type: 'mate',
        text: 'Tek hamlede mat et.',
        fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1',
        n: 1,
        success: 'Şah, rakip şahın kaçış karelerini kapattı; kale matı verdi.'
      }
    ]
  },
  {
    id: 'l1-ozel-hamleler',
    level: 1,
    title: 'Özel hamleler: rok, geçerken alma, terfi',
    summary: 'Üç özel kuralı tahtada deneyerek öğren.',
    minutes: 6,
    steps: [
      {
        type: 'info',
        title: 'Rok',
        text: 'Rok, şahı güvene alan ve kaleyi oyuna sokan özel hamledir. Şah kaleye doğru iki kare gider, kale şahın öbür yanına geçer.\nŞartlar: şah ve o kale daha önce oynamamış olmalı, aralarında taş olmamalı, şah tehdit altında olmamalı ve geçtiği kareler saldırı altında olmamalı.',
        fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',
        arrows: [
          ['e1', 'g1'],
          ['h1', 'f1']
        ]
      },
      {
        type: 'play',
        title: 'Kısa rok',
        text: 'Kısa rok yap: şahı g1’e götür.',
        fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',
        line: ['O-O'],
        free: true,
        success: 'Şah köşeye yakın ve piyonların arkasında güvende; kale de merkeze yaklaştı.'
      },
      {
        type: 'info',
        title: 'Geçerken alma',
        text: 'Rakip piyon ilk hamlesinde iki kare ilerleyip senin piyonunun tam yanına gelirse, onu sanki tek kare ilerlemiş gibi çapraz alabilirsin. Bu hak yalnızca hemen sonraki hamlede geçerlidir.',
        fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
        arrows: [['e5', 'd6']]
      },
      {
        type: 'play',
        title: 'Geçerken al',
        text: 'Siyah az önce d7’den d5’e oynadı. Geçerken al!',
        fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
        line: ['exd6'],
        free: true,
        success: 'Piyonun d6’ya gitti, d5’teki siyah piyon tahtadan kalktı.'
      },
      {
        type: 'play',
        title: 'Terfi',
        text: 'Son yataya ulaşan piyon vezir, kale, fil ya da ata dönüşür. Piyonu sür ve vezir yap.',
        fen: '8/4P1k1/8/8/8/8/8/4K3 w - - 0 1',
        line: ['e8=Q'],
        free: true,
        success: 'Neredeyse her zaman vezir seçilir. Bu yüzden ilerlemiş bir piyon çok değerlidir.'
      }
    ],
    quiz: [
      {
        type: 'choice',
        text: 'Şah çekilmişken rok yapabilir misin?',
        options: ['Evet', 'Hayır', 'Yalnızca uzun rok'],
        answer: 1,
        success: 'Şah tehdit altındayken rok yapılamaz.'
      },
      {
        type: 'play',
        text: 'Uzun rok yap.',
        fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',
        line: ['O-O-O'],
        free: true,
        success: 'Uzun rokta şah c1’e, kale d1’e gider.'
      },
      {
        type: 'choice',
        text: 'Geçerken alma hakkı ne zaman kullanılabilir?',
        options: ['Oyunun herhangi bir anında', 'Yalnızca rakibin iki kare sürüşünden hemen sonraki hamlede', 'Yalnızca oyun sonunda'],
        answer: 1,
        success: 'Hemen kullanılmazsa hak kaybolur.'
      }
    ]
  },
  {
    id: 'l1-ilk-matlar',
    level: 1,
    title: 'İlk matlar: merdiven ve vezir matı',
    summary: 'İki kaleyle ve vezirle yalnız şahı mat etmeyi öğren.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Merdiven matı',
        text: 'İki kale (ya da kale + vezir) yalnız şahı kolayca mat eder. Bir kale şahın geri dönmesini engelleyen yatayı keser, diğeri bir sonraki yataydan şah çeker. Şah adım adım kenara itilir.',
        fen: '6k1/R7/8/8/8/8/8/1R4K1 w - - 0 1',
        arrows: [
          ['a7', 'h7'],
          ['b1', 'b8']
        ]
      },
      {
        type: 'mate',
        title: 'Son basamak',
        text: 'a7’deki kale 7. yatayı kesiyor. Diğer kaleyle mat et.',
        fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1',
        n: 1,
        success: 'Kaleler birbirine yardım eder: biri duvar, diğeri kılıç.'
      },
      {
        type: 'mate',
        title: 'İki basamak',
        text: 'Şimdi iki hamlede mat et. Önce şahı son yataya hapset.',
        fen: '6k1/8/8/8/8/8/R7/1R4K1 w - - 0 1',
        n: 2,
        success: 'Önce duvar, sonra şah: merdivenin iki basamağı.',
        hint: 'Bir kaleyi 7. yataya götür; ardından diğeriyle 8. yataydan şah çek.'
      },
      {
        type: 'info',
        title: 'Vezir ve şahla mat',
        text: 'Tek vezir şahı tek başına mat edemez; kendi şahının yardımı gerekir. Yöntem: vezirle rakip şahı kenara sıkıştır, sonra kendi şahını yaklaştır ve mat et. Dikkat: rakibe hamle bırakmazsan pat olur!',
        fen: 'k7/8/1K6/8/8/8/8/3Q4 w - - 0 1',
        squares: ['a7', 'b7', 'b8']
      },
      {
        type: 'mate',
        title: 'Vezirle bitir',
        text: 'Şahın a7 ve b7’yi kapatıyor. Vezirle mat et.',
        fen: 'k7/8/1K6/8/8/8/8/3Q4 w - - 0 1',
        n: 1,
        success: 'Vezir son yataydan şah çekti, b8 de onun kontrolünde.'
      }
    ],
    quiz: [
      {
        type: 'mate',
        text: 'Tek hamlede mat et.',
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        n: 1,
        success: 'Son yatay matı.'
      },
      {
        type: 'mate',
        text: 'Tek hamlede mat et.',
        fen: '5k2/5P2/5K2/8/8/8/8/7R w - - 0 1',
        n: 1,
        success: 'Şah ve piyon kaçış karelerini kapattı.'
      },
      {
        type: 'choice',
        text: 'Vezir ve şahla mat ederken en büyük tehlike nedir?',
        options: ['Veziri kaybetmek', 'Rakibi pat etmek', 'Süreyi bitirmek'],
        answer: 1,
        success: 'Rakip şahın hep bir hamlesi kalmalı — ta ki mat edene kadar.'
      }
    ]
  }
]
