import type { Lesson } from '../../lessons'

/** Seviye 4 — İleri (1400–1800): kale sonları, zayıf kareler, açık hatlar, hesaplama, plan. */
export const LEVEL4: Lesson[] = [
  {
    id: 'l4-kale-sonlari',
    level: 4,
    title: 'Kale sonları: Lucena ve Philidor',
    summary: 'En sık görülen oyun sonunun iki temel pozisyonu.',
    minutes: 10,
    steps: [
      {
        type: 'info',
        title: 'Neden kale sonları?',
        text: 'Oyun sonlarının yarısına yakını kale sonudur. İki pozisyonu bilmek yeter:\n• Lucena: bir piyon fazlan varsa nasıl KAZANIRSIN.\n• Philidor: bir piyon eksiğin varsa nasıl BERABERE yaparsın.',
        fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1'
      },
      {
        type: 'info',
        title: 'Lucena: köprü kurmak',
        text: 'Piyonun 7. yatayda, şahın onun önünde; ama şahın çıkınca kale şahlarıyla rahatsız edilecek. Çözüm "köprü": önce rakip şahı bir sütun daha uzağa it, sonra kaleni 4. yataya getir. Şahın çıktığında kalen şahların önüne geçer.',
        fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1',
        arrows: [
          ['f1', 'e1'],
          ['e1', 'e4']
        ]
      },
      {
        type: 'play',
        title: 'Köprüyü kur',
        text: 'Önce şah çekerek siyah şahı uzaklaştır, sonra kaleni 4. yataya getir.',
        fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1',
        line: ['Re1+', 'Kd7', 'Re4'],
        free: true,
        success: 'Köprü hazır. Şimdi şahın f7-g6-g5 yoluyla çıkar; şah çekildikçe yaklaşır ve sonunda kalen g4’te araya girer.',
        hint: 'Kaleyi e sütununa oynat.'
      },
      {
        type: 'info',
        title: 'Philidor: 6. yatayı tut',
        text: 'Savunan taraf için yöntem:\n1) Şahın piyonun terfi karesinde dursun.\n2) Kalen 6. yatayda (rakibin şahının ilerlemesini kesen yatayda) beklesin.\n3) Rakip piyonunu 6. yataya sürünce kaleni hemen en arkaya götür ve arkadan şah çek: şahın saklanacak yeri kalmaz.',
        fen: '4k3/R7/1r6/3KP3/8/8/8/8 w - - 0 1',
        arrows: [['b6', 'h6']]
      },
      {
        type: 'play',
        title: 'Yatayı kes',
        text: 'Siyahsın. Beyaz şah 6. yataya girmek istiyor. Kalenle bu yatayı tut.',
        fen: '4k3/R7/8/3KP3/8/8/8/1r6 b - - 0 1',
        line: ['Rb6'],
        free: true,
        success: 'Beyaz şah artık d6 ve e6’ya giremez. İlerlemek için piyonunu sürmek zorunda.'
      },
      {
        type: 'play',
        title: 'Arkaya geç',
        text: 'Beyaz piyonunu e6’ya sürdü. Artık şahının saklanacağı e6 karesi yok. Kaleni en arkaya götür.',
        fen: '4k3/R7/1r2P3/3K4/8/8/8/8 b - - 0 1',
        line: ['Rb1'],
        accept: ['Rb2'],
        free: true,
        success: 'Şimdi arkadan sonsuz şah gelir: beyaz şah piyonunun önüne saklanamaz. Berabere.'
      }
    ],
    quiz: [
      {
        type: 'choice',
        text: 'Lucena pozisyonunda kazanma yönteminin adı nedir?',
        options: ['Köprü kurmak', 'Opozisyon', 'Merdiven'],
        answer: 0,
        success: 'Kale 4. yataya gelir ve şahlara karşı kalkan olur.'
      },
      {
        type: 'choice',
        text: 'Philidor savunmasında kale, rakip piyon 6. yataya gelene kadar nerede bekler?',
        options: ['Kendi şahının yanında', '6. yatayda', 'Rakip piyonun arkasında'],
        answer: 1,
        success: 'Piyon sürülünce kale arkaya geçer.'
      },
      {
        type: 'play',
        text: 'Lucena: ilk adımı at (rakip şahı uzaklaştır).',
        fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1',
        line: ['Rd1+'],
        free: true,
        success: 'Ardından Kd4 ile köprü kurulur.'
      }
    ]
  },
  {
    id: 'l4-zayif-kareler',
    level: 4,
    title: 'Zayıf kareler ve ileri karakol',
    summary: 'Piyonla kovulamayan kareleri bul ve taşlarını oraya yerleştir.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Zayıf kare',
        text: 'Bir kareyi artık hiçbir piyonun koruyamıyorsa o kare zayıftır. Rakip oraya bir taş yerleştirirse onu kovamazsın.\nAşağıda d6 karesine bak: siyahın c ve e piyonları ilerlemiş, d6’yı bir daha asla koruyamazlar. Üstelik beyazın e5 piyonu bu kareyi destekliyor.',
        fen: 'r4rk1/pp3ppp/2p1p3/4P3/3P4/2N5/PP3PPP/R4RK1 w - - 0 1',
        squares: ['d6']
      },
      {
        type: 'play',
        title: 'Atı karakola götür',
        text: 'Atın için en iyi kare d6. Oraya giden yolun ilk adımını at.',
        fen: 'r4rk1/pp3ppp/2p1p3/4P3/3P4/2N5/PP3PPP/R4RK1 w - - 0 1',
        line: ['Ne4'],
        free: true,
        success: 'Sıradaki hamle Ad6. Kendi piyonunla korunan ve rakip piyonla kovulamayan bu kareye "ileri karakol" denir. Oradaki at çoğu zaman bir kale kadar güçlüdür.',
        hint: 'At d6’ya e4 üzerinden gider.'
      },
      {
        type: 'info',
        title: 'İyi fil, kötü fil',
        text: 'Kendi piyonlarınla aynı renkteki karelerde duran fil "kötü fil"dir: piyonların onun yolunu keser. Planlar:\n• Piyonlarını filinin rengine değil, karşı renge koy.\n• Kötü filini değişmeye ya da piyon zincirinin dışına çıkarmaya çalış.',
        fen: '6k1/pp3p1p/4p1p1/3pP3/3P1P2/4B3/PP4PP/6K1 w - - 0 1',
        squares: ['d4', 'e5', 'f4', 'e3']
      },
      {
        type: 'choice',
        text: 'Yukarıdaki pozisyonda beyazın filinin sorunu nedir?',
        fen: '6k1/pp3p1p/4p1p1/3pP3/3P1P2/4B3/PP4PP/6K1 w - - 0 1',
        options: ['Çok geride duruyor', 'Kendi merkez piyonları siyah karelerde ve onu hapsediyor', 'Korunmuyor'],
        answer: 1,
        success: 'd4, e5 ve f4 piyonları filin önünü kapatıyor: klasik bir kötü fil.'
      },
      {
        type: 'choice',
        text: 'İleri karakol için en uygun taş genellikle hangisidir?',
        options: ['Kale', 'At', 'Vezir'],
        answer: 1,
        success: 'At kısa menzillidir; merkeze yakın, kovulamayan bir karede gücü katlanır.'
      }
    ],
    quiz: [
      {
        type: 'choice',
        text: 'Bir kareye "zayıf" denmesinin sebebi nedir?',
        options: ['Orada taş olmaması', 'Artık hiçbir piyonun o kareyi koruyamaması', 'Kenar sütunda olması'],
        answer: 1,
        success: 'Piyon geri gidemez; arkasında kalan kareler kalıcı olarak zayıflar.'
      },
      {
        type: 'choice',
        text: 'Kötü filin varsa hangisi iyi bir plan DEĞİLDİR?',
        options: ['Onu rakibin iyi filiyle değişmek', 'Piyonlarını filin rengindeki karelere sabitlemek', 'Fili piyon zincirinin dışına çıkarmak'],
        answer: 1,
        success: 'Piyonları filin rengine koymak onu daha da kötüleştirir.'
      },
      {
        type: 'choice',
        text: 'İleri karakoldaki taşı güçlü yapan iki şey nedir?',
        options: ['Kendi piyonuyla korunması ve rakip piyonla kovulamaması', 'Şaha yakın olması ve korunmaması', 'Kenarda olması'],
        answer: 0,
        success: 'Kalıcı ve korunaklı bir mevzi.'
      }
    ]
  },
  {
    id: 'l4-acik-hatlar',
    level: 4,
    title: 'Açık hatlar ve 7. yatay',
    summary: 'Kalelerini açık sütunlara, sonra rakibin 7. yatayına yerleştir.',
    minutes: 8,
    steps: [
      {
        type: 'info',
        title: 'Kaleler açık hat ister',
        text: 'Üzerinde piyon bulunmayan sütuna açık sütun denir. Kaleler ancak açık (ya da yarı açık) sütunlarda çalışır. Kural: açık sütunu ilk sen tut; gerekirse iki kaleyi üst üste koy (dubl).\nAçık sütunun asıl ödülü 7. yataydır: orada kale piyonlara yandan saldırır ve şahı son yataya hapseder.',
        fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1',
        arrows: [['a1', 'd1']],
        squares: ['d7']
      },
      {
        type: 'play',
        title: 'Açık sütunu al',
        text: 'Kaleni açık bir sütuna yerleştir.',
        fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1',
        line: ['Rd1'],
        accept: ['Rc1', 'Re1'],
        free: true,
        success: 'Kale artık rakip kampa girmeye hazır.'
      },
      {
        type: 'play',
        title: '7. yataya gir',
        text: 'Şimdi kaleni 7. yataya sok.',
        fen: '5k2/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1',
        line: ['Rd7'],
        success: 'Kale b7 ve f7 piyonlarına saldırıyor, siyah şah da son yatayda sıkıştı. Buna "yedinci yatayda domuz" derler: önüne geleni yer.'
      },
      {
        type: 'mate',
        title: 'İki kale 7. yatayda',
        text: '7. yataydaki iki kale çoğu zaman mat ya da sonsuz şah demektir. Mat et.',
        fen: '6k1/RR6/8/8/8/8/8/6K1 w - - 0 1',
        n: 1,
        success: 'Bir kale yatayı tutar, diğeri mat eder.'
      },
      {
        type: 'choice',
        text: 'Tek bir açık sütun var ve iki taraf da kalesini oraya koydu. Genellikle en iyi fikir?',
        options: ['Kaleleri hemen değişmek', 'İkinci kaleyi de aynı sütuna getirip dubl yapmak', 'Kaleyi geri çekmek'],
        answer: 1,
        success: 'Sütunun hâkimi kim daha çok ağır taş koyarsa odur.'
      }
    ],
    quiz: [
      {
        type: 'play',
        text: 'Kaleyi en etkili karesine götür.',
        fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/2R3K1 w - - 0 1',
        line: ['Rc7'],
        success: '7. yatay: piyonlar yandan saldırı altında.'
      },
      {
        type: 'mate',
        text: 'Tek hamlede mat et.',
        fen: '5k2/1R6/R7/8/8/8/8/6K1 w - - 0 1',
        n: 1,
        success: '7. yatay tutuldu, 8. yataydan mat geldi.'
      },
      {
        type: 'choice',
        text: 'Kale 7. yatayda neden güçlüdür?',
        options: ['Piyonlara yandan saldırır ve şahı son yataya hapseder', 'Orada alınamaz', 'Terfi edebilir'],
        answer: 0,
        success: 'Piyonlar yandan gelen saldırıya karşı birbirini koruyamaz.'
      }
    ]
  },
  {
    id: 'l4-hesaplama',
    level: 4,
    title: 'Hesaplama: zorlayıcı hamleler',
    summary: 'Şah, alma, tehdit: aday hamleleri sırayla tara.',
    minutes: 9,
    steps: [
      {
        type: 'info',
        title: 'ŞAT yöntemi',
        text: 'Her pozisyonda önce zorlayıcı hamlelere bak, şu sırayla:\n1) Şahlar,\n2) Almalar,\n3) Tehditler.\nZorlayıcı hamlelere rakibin cevabı sınırlıdır; bu yüzden hesaplaması kolaydır. "Saçma" görünen şahları ve fedaları bile bir kez kontrol et: en güzel kombinezonlar oradadır.',
        fen: 'r6k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1'
      },
      {
        type: 'mate',
        title: 'Vezir fedası',
        text: 'İki hamlede mat et. Bütün şahları gözden geçir; en "imkânsız" olanı dene.',
        fen: 'r6k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1',
        n: 2,
        success: 'Vezir g8’e feda edildi, kale almak zorunda kaldı ve at f7’den boğmaca matı verdi. Bu kalıba "Philidor mirası" denir.',
        hint: 'Vezirle g8’den şah çek. Şah alamaz, çünkü at orayı koruyor.'
      },
      {
        type: 'info',
        title: 'Hesaplama disiplini',
        text: '• Aday hamleleri önce listele, sonra tek tek hesapla; daldan dala atlama.\n• Her varyantın sonunda dur ve tahtayı değerlendir: "Kim ne kazandı?"\n• Rakibin en iyi cevabını ara, en kötüsünü değil.\n• Emin değilsen bir hamle daha hesapla: "Rakibin şahı, alması ya da tehdidi kaldı mı?"',
        fen: '6rk/5Npp/8/8/8/8/8/6K1 b - - 0 1'
      },
      {
        type: 'mate',
        title: 'Arap matı',
        text: 'Tek hamlede mat et. At hangi kareleri kapatıyor?',
        fen: '7k/7p/5N2/8/8/8/8/6RK w - - 0 1',
        n: 1,
        success: 'At g8’i koruyor, kale mat ediyor: kale ve atın en eski iş birliği.'
      },
      {
        type: 'choice',
        text: 'Hesaplarken hangi hamlelere önce bakmalısın?',
        options: ['Sakin gelişim hamleleri', 'Şahlar, almalar ve tehditler', 'Piyon hamleleri'],
        answer: 1,
        success: 'Zorlayıcı hamleler ağacı daraltır.'
      }
    ],
    quiz: [
      {
        type: 'mate',
        text: 'İki hamlede mat et.',
        fen: 'k6r/pp6/N7/8/8/6Q1/8/1K6 w - - 0 1',
        n: 2,
        success: 'Aynı kalıbın ayna görüntüsü: vezir fedası ve boğmaca.'
      },
      {
        type: 'mate',
        text: 'İki hamlede mat et.',
        fen: '3q2k1/5ppp/8/8/4Q3/8/5PPP/4R1K1 w - - 0 1',
        n: 2,
        success: 'Son yatay zayıflığı ve vezir fedası.'
      },
      {
        type: 'choice',
        text: 'Bir varyantı hesaplamayı ne zaman bitirmelisin?',
        options: ['İlk hamleden sonra', 'Rakibin zorlayıcı cevabı kalmadığında ve sonucu değerlendirebildiğinde', 'Taş kazandığın anda'],
        answer: 1,
        success: 'Taş kazandıktan sonraki hamlede mat olmak, en sık yapılan hesap hatasıdır.'
      }
    ]
  },
  {
    id: 'l4-plan-yapma',
    level: 4,
    title: 'Plan yapma ve profilaksi',
    summary: 'Taktik yokken ne oynanır? En kötü taşını iyileştir, rakibin fikrini engelle.',
    minutes: 7,
    steps: [
      {
        type: 'info',
        title: 'Plan nedir?',
        text: 'Plan, pozisyonun özelliklerine dayanan kısa bir hedeftir: "atımı d6’ya götüreceğim", "c sütununu açacağım". Büyük planlar gerekmez; 2-3 hamlelik mini planlar yeter.\nPlanı bulmak için sor:\n1) Zayıflıklar nerede (iki tarafta da)?\n2) En kötü taşım hangisi?\n3) Rakibim ne yapmak istiyor?',
        fen: 'r4rk1/pp3ppp/2p1p3/4P3/3P4/2N5/PP3PPP/R4RK1 w - - 0 1'
      },
      {
        type: 'info',
        title: 'En kötü taşını iyileştir',
        text: 'Ne oynayacağını bilmiyorsan en az çalışan taşını bul ve ona daha iyi bir kare ara. Bütün taşların iyi durduğunda taktikler kendiliğinden ortaya çıkar.',
        fen: 'r4rk1/pp3ppp/2p1p3/4P3/3P4/2N5/PP3PPP/R4RK1 w - - 0 1',
        arrows: [
          ['c3', 'e4'],
          ['e4', 'd6']
        ]
      },
      {
        type: 'info',
        title: 'Profilaksi',
        text: 'Profilaksi, rakibin planını o daha başlamadan engellemektir. Her hamleden önce "rakibim sırası gelse ne oynardı?" diye sor. Cevap seni rahatsız ediyorsa önce onu engelle.\nEn basit örnek: son yatay matına karşı önceden h3 oynamak.',
        fen: 'r5k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        arrows: [['a8', 'a1']]
      },
      {
        type: 'play',
        title: 'Önlem al',
        text: 'Kalen d sütununu terk ederse ...Ka1 ile mat olursun. Kaleni serbest bırakmak için şahına bir kaçış karesi aç.',
        fen: 'r5k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        line: ['h3'],
        accept: ['g3', 'h4', 'g4'],
        free: true,
        success: 'Artık son yatay matı yok; kalen istediği yere gidebilir. Bir tempo harcadın ama bütün oyun boyunca rahat edeceksin.'
      },
      {
        type: 'choice',
        text: 'Pozisyonda taktik yok ve ne oynayacağını bilmiyorsun. En iyi yaklaşım?',
        options: ['Rastgele bir piyon sürmek', 'En kötü duran taşını daha iyi bir kareye götürmek', 'Vezirleri değişmek'],
        answer: 1,
        success: 'Taşlarının uyumu arttıkça fırsatlar gelir.'
      }
    ],
    quiz: [
      {
        type: 'choice',
        text: 'Profilaksi ne demektir?',
        options: ['Rakibin planını önceden engellemek', 'Taş feda etmek', 'Hızlı oynamak'],
        answer: 0,
        success: '"Rakibim ne istiyor?" sorusu profilaksinin başlangıcıdır.'
      },
      {
        type: 'choice',
        text: 'Plan yaparken sorulacak sorulardan biri hangisi DEĞİLDİR?',
        options: ['Zayıflıklar nerede?', 'En kötü taşım hangisi?', 'Rakibim kaç yaşında?'],
        answer: 2,
        success: 'Plan pozisyona dayanır, rakibin kimliğine değil.'
      },
      {
        type: 'choice',
        text: 'İyi bir plan genellikle ne kadar uzundur?',
        options: ['2-3 hamlelik somut bir hedef', 'Oyunun sonuna kadar 30 hamle', 'Plan gereksizdir'],
        answer: 0,
        success: 'Kısa, somut ve pozisyona uygun.'
      }
    ]
  }
]
