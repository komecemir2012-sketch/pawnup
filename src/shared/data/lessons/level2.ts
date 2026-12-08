import type { Lesson } from '../../lessons'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/** Seviye 2 — Taktiğe giriş (600–1000): açılış ilkeleri, askıda taş, çatal, açmaz, şiş, mat kalıpları. */
export const LEVEL2: Lesson[] = [
  {
    id: 'l2-acilis-ilkeleri',
    level: 2,
    title: 'Açılış ilkeleri',
    summary: 'İlk on hamlede ne yapmalı? Merkez, gelişim, rok.',
    minutes: 7,
    steps: [
      {
        type: 'info',
        title: 'Üç altın ilke',
        text: 'Açılışta ezber gerekmez; üç ilke yeter:\n1) Merkezi kontrol et (e4, d4, e5, d5).\n2) Taşlarını geliştir: önce atlar ve filler.\n3) Rok yap, şahını güvene al.\nAynı taşı iki kez oynama, veziri erken çıkarma, kenar piyonlarını boşuna sürme.',
        fen: START,
        squares: ['d4', 'e4', 'd5', 'e5']
      },
      {
        type: 'play',
        title: 'Merkezi al',
        text: 'İlk hamlende bir merkez piyonunu iki kare sür.',
        fen: START,
        line: ['e4'],
        accept: ['d4'],
        free: true,
        success: 'Piyon merkezde yer tuttu ve fil ile vezirin yolu açıldı.'
      },
      {
        type: 'play',
        title: 'Geliştir ve saldır',
        text: '1.e4 e5 oynandı. Bir taşını geliştirirken e5 piyonuna da saldır.',
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        line: ['Nf3'],
        free: true,
        success: 'At merkeze bakan en iyi karesine çıktı ve rakibi savunmaya zorladı: tempo kazandın.'
      },
      {
        type: 'info',
        title: 'Erken vezir neden kötü?',
        text: 'Vezir erken çıkarsa rakip taşlarını geliştirirken ona saldırır ve sen aynı taşı tekrar tekrar oynamak zorunda kalırsın. İstisna: rakip gerçekten hata yaptıysa.\nBu pozisyonda beyaz "çoban matı" deniyor: vezir ve fil f7’ye bakıyor.',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
        arrows: [
          ['h5', 'f7'],
          ['c4', 'f7']
        ]
      },
      {
        type: 'play',
        title: 'Çoban matını savun',
        text: 'Siyahsın. Beyaz Vxf7 ile mat tehdit ediyor. Hem matı önle hem vezire saldır.',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
        line: ['g6'],
        accept: ['Qe7'],
        success: 'Piyon vezirin yolunu kesti ve onu kovaladı. Beyaz vezir yine oynamak zorunda; sen gelişimde öne geçeceksin.',
        hint: 'Bir piyon hamlesi vezirin f7’ye bakışını keser.'
      }
    ],
    quiz: [
      {
        type: 'choice',
        text: 'Hangisi iyi bir ilk hamle DEĞİLDİR?',
        options: ['1.e4', '1.d4', '1.h4', '1.Af3'],
        answer: 2,
        success: 'Kenar piyonu merkeze de gelişime de yardım etmez.'
      },
      {
        type: 'choice',
        text: 'Açılışta genellikle hangi taşlar önce geliştirilir?',
        options: ['Vezir ve kaleler', 'Atlar ve filler', 'Şah'],
        answer: 1,
        success: 'Hafif taşlar (at ve fil) önce çıkar; sonra rok gelir.'
      },
      {
        type: 'choice',
        text: 'Rok yapmanın iki faydası nedir?',
        options: ['Şah güvene girer, kale oyuna katılır', 'Piyon kazanılır, vezir açılır', 'Rakibin roku engellenir'],
        answer: 0,
        success: 'Tek hamlede iki iş: güvenlik ve gelişim.'
      }
    ]
  },
  {
    id: 'l2-askida-taslar',
    level: 2,
    title: 'Askıda taşlar ve sayma',
    summary: 'Bedava taş verme, bedava taşı kaçırma. Saldıran ve savunanları say.',
    minutes: 7,
    steps: [
      {
        type: 'info',
        title: 'En sık yapılan hata',
        text: 'Bu seviyedeki oyunların çoğu parlak kombinezonlarla değil, askıda bırakılan taşlarla kazanılır. Her hamleden önce iki soru sor:\n1) Rakibin son hamlesi neyi tehdit ediyor?\n2) Oynayacağım hamleden sonra korumasız taşım kalıyor mu?',
        fen: 'r3k2r/ppp2ppp/8/3b4/8/2N5/PPP2PPP/R3K2R w KQkq - 0 1',
        arrows: [['c3', 'd5']]
      },
      {
        type: 'play',
        title: 'Bedava fil',
        text: 'Siyahın d5’teki filini hiçbir taş korumuyor. Al!',
        fen: 'r3k2r/ppp2ppp/8/3b4/8/2N5/PPP2PPP/R3K2R w KQkq - 0 1',
        line: ['Nxd5'],
        success: 'Bir taş fazlasıyla oyun genellikle kazanılır.'
      },
      {
        type: 'info',
        title: 'Saymayı öğren',
        text: 'Bir kareye kaç taşın saldırdığını ve kaç taşın savunduğunu say. Saldıran sayısı savunandan fazlaysa oradaki taş kazanılır. Eşitse genellikle alınmaz.\nDikkat: değerli taşla ucuz taşı alırsan, tek bir savunan bile yeter.',
        fen: 'r3k2r/ppp2ppp/8/3b4/8/2N5/PPP2PPP/R3K2R w KQkq - 0 1'
      },
      {
        type: 'play',
        title: 'Saldırıya uğrayan taşı kurtar',
        text: 'Siyah piyon c3’teki atına saldırıyor. Atı güvenli bir kareye kaçır.',
        fen: 'rnbqkbnr/ppp1pppp/8/8/3pP3/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 1',
        line: ['Nd5'],
        accept: ['Nb5', 'Nce2', 'Nb1', 'Na4'],
        free: true,
        success: 'Taşın saldırıya uğradığında seçeneklerin: kaçırmak, savunmak, araya girmek, saldıran taşı almak ya da daha büyük bir tehdit yaratmak.'
      },
      {
        type: 'play',
        title: 'Rakibin hatasını cezalandır',
        text: 'Siyah vezirini h4’e getirdi ama atının onu gördüğünü unuttu.',
        fen: 'rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1',
        line: ['Nxh4'],
        success: 'Vezir bedavaya gitti. Rakibin her hamlesinden sonra "bana ne verdi?" diye bak.'
      }
    ],
    quiz: [
      {
        type: 'play',
        text: 'Askıdaki taşı bul ve al.',
        fen: '4k3/pp3ppp/8/8/Rn6/8/1P3PPP/4K3 w - - 0 1',
        line: ['Rxb4'],
        success: 'At korumasızdı; kale onu bedavaya aldı.'
      },
      {
        type: 'choice',
        text: 'Bir piyonuna 2 taş saldırıyor, 1 taş savunuyor. Ne olur?',
        options: ['Piyon güvende', 'Piyon kaybedilir', 'Berabere'],
        answer: 1,
        success: 'Saldıran sayısı savunandan fazla: bir savunan daha ekle ya da piyonu sür.'
      },
      {
        type: 'play',
        text: 'Siyah az önce hata yaptı. Cezalandır.',
        fen: 'rn1qkbnr/ppp1pppp/8/3p4/4P1b1/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1',
        line: ['Qxg4'],
        success: 'Fil vezirinin gördüğü kareye korumasız geldi.'
      }
    ]
  },
  {
    id: 'l2-catal',
    level: 2,
    title: 'Çatal',
    summary: 'Tek taşla iki hedefe birden saldır.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Çatal nedir?',
        text: 'Bir taş aynı anda iki (ya da daha fazla) rakip taşa saldırırsa buna çatal denir. Rakip yalnızca birini kurtarabilir. En tehlikeli çatalcı attır, çünkü saldırdığı taş ona karşılık veremez.',
        fen: 'r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1',
        arrows: [
          ['c7', 'e8'],
          ['c7', 'a8']
        ]
      },
      {
        type: 'play',
        title: 'At çatalı',
        text: 'Atınla hem şaha hem kaleye saldır, sonra kaleyi al.',
        fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1',
        line: ['Nc7+', 'Kd7', 'Nxa8'],
        success: 'Şah çekildiği için siyah şahını oynatmak zorundaydı; kale gitti.',
        hint: 'At hangi kareden hem e8’e hem a8’e bakar?'
      },
      {
        type: 'play',
        title: 'Piyon çatalı',
        text: 'En ucuz taş bile çatal atabilir. Piyonunla kaleye ve ata birden saldır.',
        fen: '4k3/8/8/2r1n3/8/3P4/5PPP/R5K1 w - - 0 1',
        line: ['d4'],
        success: 'İki taştan biri mutlaka düşecek. Piyon çatalı çok kârlıdır: 1 puanlık taş 3-5 puanlık taş kazanır.'
      },
      {
        type: 'play',
        title: 'Vezir çatalı',
        text: 'Vezirinle şah çekerken aynı anda korumasız kaleye de saldır.',
        fen: '4k3/8/8/8/8/8/1r6/4K2Q w - - 0 1',
        line: ['Qh8+', 'Kd7', 'Qxb2'],
        success: 'Şahla birlikte korumasız bir taşa saldırmak, vezirin en sevdiği numaradır.',
        hint: 'Uzun çaprazın ucundaki kareye bak.'
      },
      {
        type: 'play',
        title: 'Oyundan bir örnek',
        text: 'Atın g5’te, filin c4’te: ikisi de f7’ye bakıyor. At f7’yi alırsa neye saldırır?',
        fen: 'r1bqkb1r/1ppp1ppp/p1n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R w KQkq - 0 5',
        line: ['Nxf7'],
        success: 'At hem vezire hem kaleye saldırıyor; şah onu alamaz çünkü fil koruyor. En az bir kalite kazanırsın.'
      }
    ],
    quiz: [
      {
        type: 'play',
        text: 'At çatalını bul.',
        fen: '2r3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1',
        line: ['Ne7+'],
        success: 'Şah ve kale aynı anda saldırı altında.'
      },
      {
        type: 'play',
        text: 'Piyonla çatal at.',
        fen: '4k3/8/8/3n1r2/8/4P3/5PPP/R5K1 w - - 0 1',
        line: ['e4'],
        success: 'At ve kale: biri gidecek.'
      },
      {
        type: 'choice',
        text: 'At çatalı neden özellikle tehlikelidir?',
        options: ['At en değerli taştır', 'Saldırdığı taşlar ata karşılık veremez ve araya taş konamaz', 'At geri gidemez'],
        answer: 1,
        success: 'Atın saldırısı ne kesilebilir ne de aynı yoldan cevaplanabilir.'
      }
    ]
  },
  {
    id: 'l2-acmaz-ve-sis',
    level: 2,
    title: 'Açmaz ve şiş',
    summary: 'Aynı hat üzerindeki iki taşı hedef al.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Açmaz',
        text: 'Bir taş, arkasındaki daha değerli taşı korumak için yerinden oynayamıyorsa "açmazda"dır. Arkadaki taş şahsa buna mutlak açmaz denir: o taşın oynaması kural gereği yasaktır.\nAçmazı yalnızca uzun menzilli taşlar yapar: fil, kale ve vezir.',
        fen: '4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1',
        arrows: [['b5', 'e8']],
        squares: ['c6']
      },
      {
        type: 'play',
        title: 'Açmaza al, sonra saldır',
        text: 'Önce atı açmaza al. Açmazdaki taş kaçamaz; ona bir piyonla saldırırsan düşer.',
        fen: '4k3/8/2n5/8/3P4/8/8/4KB2 w - - 0 1',
        line: ['Bb5', 'Kd7', 'd5'],
        success: 'Kural: açmazdaki taşa en ucuz taşınla saldır.',
        hint: 'Fil hangi kareden atın arkasındaki şaha bakar?'
      },
      {
        type: 'info',
        title: 'Şiş',
        text: 'Şiş, açmazın tersidir: değerli taş öndedir. Öndeki taş kaçmak zorunda kalır ve arkasındaki taş alınır.',
        fen: 'q3k2R/8/8/8/8/8/8/4K3 b - - 0 1',
        arrows: [['h8', 'a8']]
      },
      {
        type: 'play',
        title: 'Şişe geçir',
        text: 'Kalenle şah çek; şah çekilince arkasındaki vezir senin olacak.',
        fen: 'q3k3/8/8/8/8/8/8/4K2R w - - 0 1',
        line: ['Rh8+', 'Kd7', 'Rxa8'],
        success: 'Şah kaçmak zorunda kaldı ve vezir düştü.'
      },
      {
        type: 'choice',
        title: 'Açmazdaki taş korur mu?',
        text: 'Mutlak açmazdaki bir at, başka bir taşını "koruyor" görünüyor. Gerçekten koruyor mu?',
        options: ['Evet, her zamanki gibi', 'Hayır: oynayamayan taş geri de alamaz', 'Yalnızca piyonları korur'],
        answer: 1,
        success: 'Açmazdaki taş sahte bir koruyucudur. Rakibin açmazdaki taşlarının "koruduğu" taşlara dikkat et: çoğu zaman bedavadır.'
      }
    ],
    quiz: [
      {
        type: 'play',
        text: 'Veziri şaha karşı açmaza al.',
        fen: '4k3/8/8/4q3/8/8/8/R4RK1 w - - 0 1',
        line: ['Rae1'],
        accept: ['Rfe1'],
        success: 'Vezir e sütunundan çıkamaz; kaleyi alsa bile vezirini kaleye vermiş olur.'
      },
      {
        type: 'play',
        text: 'Filinle şiş at.',
        fen: '8/1q6/8/3k4/8/8/8/5BK1 w - - 0 1',
        line: ['Bg2+'],
        success: 'Şah çaprazdan çıkınca vezir alınır.'
      },
      {
        type: 'choice',
        text: 'Açmaz ile şişin farkı nedir?',
        options: ['Açmazda değerli taş arkadadır, şişte öndedir', 'Açmazı yalnızca vezir yapar', 'Fark yoktur'],
        answer: 0,
        success: 'Açmaz: öndeki taş oynayamaz. Şiş: öndeki taş oynamak zorunda.'
      }
    ]
  },
  {
    id: 'l2-mat-kaliplari',
    level: 2,
    title: 'Tek hamlede mat kalıpları',
    summary: 'Son yatay, destekli vezir, boğmaca: en sık görülen matları tanı.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Kalıpları ezberle',
        text: 'Güçlü oyuncular matı hesaplamaz, tanır. Birkaç kalıbı öğrenirsen oyunlarında onları kendiliğinden görmeye başlarsın. Mat ararken önce şahlara bak.',
        fen: '6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1',
        arrows: [['d1', 'd8']]
      },
      {
        type: 'mate',
        title: 'Son yatay matı',
        text: 'Şahın önündeki üç piyon onu hapsetmiş. Mat et.',
        fen: '6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1',
        n: 1,
        success: 'Kendi şahın için ders: gerektiğinde h3 ya da g3 ile "hava deliği" aç.'
      },
      {
        type: 'mate',
        title: 'Destekli vezir matı',
        text: 'Vezir, başka bir taşın koruduğu kareye şahın dibine girerse şah onu alamaz. f7 karesine bak.',
        fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
        n: 1,
        success: 'Bu ünlü "çoban matı". Vezir f7’de, fil onu koruyor.'
      },
      {
        type: 'mate',
        title: 'Şahın desteğiyle',
        text: 'Oyun sonunda vezirini kendi şahın korur.',
        fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1',
        n: 1,
        success: 'Vezir şahın tam karşısına, kendi şahının koruduğu kareye girdi.'
      },
      {
        type: 'mate',
        title: 'Boğmaca matı',
        text: 'Şah kendi taşlarıyla tamamen çevriliyse tek bir at şahı mat eder.',
        fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
        n: 1,
        success: 'Şahın kaçacak karesi yok ve atın şahı kesilemez.'
      }
    ],
    quiz: [
      {
        type: 'mate',
        text: 'Tek hamlede mat et.',
        fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
        n: 1,
        success: 'Son yatay matı.'
      },
      {
        type: 'mate',
        text: 'Tek hamlede mat et.',
        fen: 'k7/2K5/8/8/8/8/8/1R6 w - - 0 1',
        n: 1,
        success: 'Şah kaçış karelerini kapattı, kale a sütunundan mat etti.'
      },
      {
        type: 'mate',
        text: 'Tek hamlede mat et.',
        fen: 'r4rk1/ppp2ppp/8/8/4Q3/3B4/PPP2PPP/6K1 w - - 0 1',
        n: 1,
        success: 'Vezir ve fil aynı çaprazda: h7 karesi dayanamadı.'
      }
    ]
  }
]
