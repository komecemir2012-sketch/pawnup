import type { Lang } from '../lang'
import { localize } from '../i18n/content'
/** Satranç terimleri sözlüğü (özgün Türkçe tanımlar, İngilizce karşılıklarıyla). */
export interface GlossaryTerm {
  term: string
  en: string
  def: string
}

const TERMS: GlossaryTerm[] = [
  { term: 'Açık sütun', en: 'Open file', def: 'Üzerinde hiç piyon bulunmayan sütun. Kaleler ve vezir için en iyi yoldur.' },
  { term: 'Açarak saldırı', en: 'Discovered attack', def: 'Bir taş çekilerek arkasındaki taşın saldırı hattını açar; çoğu zaman iki tehdit birden doğar.' },
  { term: 'Açarak şah', en: 'Discovered check', def: 'Çekilen taşın arkasındaki taş şah çeker. Çekilen taş bu sırada istediği yere gidebilir.' },
  { term: 'Açılış', en: 'Opening', def: 'Oyunun ilk evresi: taşlar geliştirilir, merkez için savaşılır ve şah güvene alınır.' },
  { term: 'Açmaz', en: 'Pin', def: 'Bir taşın, arkasındaki daha değerli taş açığa çıkacağı için oynayamaması ya da oynamaması gerekmesi.' },
  { term: 'Aktif taş', en: 'Active piece', def: 'Çok kareyi kontrol eden, oyuna katılan taş. Pasif taşın tersidir.' },
  { term: 'Aralıklı tekrar', en: 'Spaced repetition', def: 'Bilgiyi unutmak üzereyken yeniden sorarak kalıcı hale getiren çalışma yöntemi. Bu uygulamada tekrar kutuları bununla çalışır.' },
  { term: 'Arka sıra matı', en: 'Back-rank mate', def: 'Kendi piyonlarının arkasına sıkışmış şahın son yatayda kale ya da vezirle mat edilmesi.' },
  { term: 'Askıda taş', en: 'Hanging piece', def: 'Hiçbir taşın korumadığı ve bedavaya alınabilecek taş.' },
  { term: 'At çatalı', en: 'Knight fork', def: 'Atın aynı anda iki ya da daha fazla taşa saldırması. Saldırılan taşlar ata karşılık veremez.' },
  { term: 'Berabere', en: 'Draw', def: 'Kazananı olmayan sonuç: pat, üç kez tekrar, 50 hamle kuralı, yetersiz malzeme ya da anlaşma.' },
  { term: 'Boğmaca matı', en: 'Smothered mate', def: 'Kendi taşlarıyla çevrili, kaçacak karesi olmayan şahın at tarafından mat edilmesi.' },
  { term: 'Büyük hata', en: 'Blunder', def: 'Oyunun değerlendirmesini ciddi biçimde değiştiren hamle: taş kaybı, mat ya da kazancın kaçması.' },
  { term: 'Çatal', en: 'Fork', def: 'Tek taşla aynı anda iki ya da daha fazla hedefe saldırmak.' },
  { term: 'Çifte piyon', en: 'Doubled pawns', def: 'Aynı sütunda üst üste duran iki piyon. Birbirini koruyamadıkları için çoğu zaman zayıftır.' },
  { term: 'Çifte şah', en: 'Double check', def: 'İki taşın aynı anda şah çekmesi. Tek çare şahı oynatmaktır.' },
  { term: 'Değişim', en: 'Exchange', def: 'Eşit değerde taşların karşılıklı alınması. “Kalite” ise kaleye karşı hafif taş demektir.' },
  { term: 'Dış geçer piyon', en: 'Outside passed pawn', def: 'Diğer piyonlardan uzak kanattaki geçer piyon. Rakip şahı oyalar ve piyon sonlarında büyük avantajdır.' },
  { term: 'ECO', en: 'ECO code', def: 'Açılışları A00–E99 arasında sınıflandıran kod sistemi.' },
  { term: 'ELO', en: 'Elo rating', def: 'Oyuncu gücünü sayıyla gösteren puan sistemi. Bu uygulamada puanın Glicko-2 yöntemiyle hesaplanır.' },
  { term: 'En passant', en: 'En passant', def: '“Geçerken alma”: iki kare ilerleyip yanına gelen piyonu, hemen sonraki hamlede tek kare ilerlemiş gibi almak.' },
  { term: 'Feda', en: 'Sacrifice', def: 'Daha büyük bir kazanç (mat, saldırı, konum) için bilerek malzeme vermek.' },
  { term: 'FEN', en: 'FEN', def: 'Bir pozisyonu tek satırda yazan gösterim: taşların yeri, sıra, rok hakları ve hamle sayaçları.' },
  { term: 'Fil çifti', en: 'Bishop pair', def: 'İki filin birlikte olması. Açık pozisyonlarda fil ve ata karşı küçük ama kalıcı bir üstünlüktür.' },
  { term: 'Fianchetto', en: 'Fianchetto', def: 'Fili b2/g2 (ya da b7/g7) karesine, uzun çapraza yerleştirmek.' },
  { term: 'Gambit', en: 'Gambit', def: 'Açılışta gelişim ya da inisiyatif için piyon (bazen taş) feda etmek.' },
  { term: 'Geçer piyon', en: 'Passed pawn', def: 'Önünde ve komşu sütunlarda kendisini durdurabilecek rakip piyon kalmamış piyon.' },
  { term: 'Geri kalmış piyon', en: 'Backward pawn', def: 'Komşu piyonları ileride kaldığı için piyonla korunamayan ve ilerleyemeyen piyon.' },
  { term: 'Gelişim', en: 'Development', def: 'Taşları başlangıç karelerinden çıkarıp etkili karelere yerleştirmek.' },
  { term: 'Hafif taş', en: 'Minor piece', def: 'At ve fil. Kale ve vezire “ağır taş” denir.' },
  { term: 'İleri karakol', en: 'Outpost', def: 'Kendi piyonunla korunan ve rakip piyonla kovulamayan kare; özellikle atlar için idealdir.' },
  { term: 'İnisiyatif', en: 'Initiative', def: 'Tehdit oluşturarak rakibi cevap vermeye zorlama durumu. İnisiyatifi olan oyunun yönünü belirler.' },
  { term: 'İzole piyon', en: 'Isolated pawn', def: 'Komşu sütunlarında kendi piyonu olmayan piyon. Piyonla korunamaz; önündeki kare zayıftır.' },
  { term: 'Kalite', en: 'The exchange', def: 'Kale ile hafif taş arasındaki fark. “Kalite kazanmak”: hafif taş verip kale almak.' },
  { term: 'Kombinezon', en: 'Combination', def: 'Çoğu zaman fedayla başlayan ve somut bir kazançla biten zorunlu hamle dizisi.' },
  { term: 'Kötü fil', en: 'Bad bishop', def: 'Kendi piyonlarıyla aynı renkteki karelerde kalıp hareket alanı kısıtlanan fil.' },
  { term: 'Köprü kurmak', en: 'Building a bridge', def: 'Lucena pozisyonunda kalenin 4. yataya gelip şahı şahlardan koruması.' },
  { term: 'Lucena pozisyonu', en: 'Lucena position', def: 'Kale + piyona karşı kale sonunda, piyonu 7. yatayda olan tarafın kazandığı temel pozisyon.' },
  { term: 'Mat', en: 'Checkmate', def: 'Şah tehdit altında ve bu tehditten kurtulmanın hiçbir yolu yok: oyun biter.' },
  { term: 'Merkez', en: 'Center', def: 'd4, e4, d5, e5 kareleri. Merkezi kontrol eden taşlar tahtanın her yerine hızlı ulaşır.' },
  { term: 'Opozisyon', en: 'Opposition', def: 'İki şahın arada tek kare bırakarak karşı karşıya durması. Hamle sırası olmayan taraf opozisyona sahiptir.' },
  { term: 'Orta oyun', en: 'Middlegame', def: 'Açılıştan sonra gelen, planların ve taktiklerin belirleyici olduğu evre.' },
  { term: 'Oyun sonu', en: 'Endgame', def: 'Az taşın kaldığı evre. Şah etkin bir taşa dönüşür, piyon terfisi ana hedef olur.' },
  { term: 'Pat', en: 'Stalemate', def: 'Sırası gelen tarafın şahı tehdit altında değil ama yapabileceği yasal hamle yok: oyun berabere.' },
  { term: 'PGN', en: 'PGN', def: 'Oyunları hamle hamle kaydeden metin biçimi. Bu uygulamada oyunlar PGN olarak saklanır ve aktarılır.' },
  { term: 'Philidor pozisyonu', en: 'Philidor position', def: 'Kale sonunda piyon geride olan tarafın 6. yatayı tutarak berabere yaptığı temel savunma.' },
  { term: 'Piyon zinciri', en: 'Pawn chain', def: 'Çapraz dizilip birbirini koruyan piyonlar. Zincire tabanından saldırılır.' },
  { term: 'Profilaksi', en: 'Prophylaxis', def: 'Rakibin planını daha başlamadan engelleyen önlem hamlesi.' },
  { term: 'Repertuvar', en: 'Repertoire', def: 'Bir oyuncunun beyazla ve siyahla düzenli oynadığı açılışların tümü.' },
  { term: 'Rok', en: 'Castling', def: 'Şahın iki kare kaleye doğru gidip kalenin üzerinden atladığı özel hamle. Şahı güvene alır, kaleyi oyuna sokar.' },
  { term: 'Savunucuyu kaldırma', en: 'Removing the defender', def: 'Bir taşı ya da kareyi koruyan taşı alarak, kovarak ya da saptırarak savunmayı çökertmek.' },
  { term: 'Şah', en: 'Check', def: 'Şaha doğrudan saldırı. Şah kaçmalı, araya taş girmeli ya da saldıran taş alınmalıdır.' },
  { term: 'Şiş', en: 'Skewer', def: 'Açmazın tersi: önce değerli taşa saldırılır; o kaçınca arkasındaki taş alınır.' },
  { term: 'Taktik', en: 'Tactics', def: 'Kısa vadeli, somut hesaplanabilen hamle dizileri: çatal, açmaz, mat tehditleri gibi.' },
  { term: 'Tempo', en: 'Tempo', def: 'Bir hamlelik zaman. Rakibi tehdide cevap vermek zorunda bırakarak “tempo kazanılır”.' },
  { term: 'Terfi', en: 'Promotion', def: 'Son yataya ulaşan piyonun vezir, kale, fil ya da ata dönüşmesi.' },
  { term: 'Yarı açık sütun', en: 'Half-open file', def: 'Yalnızca rakibin piyonunun bulunduğu sütun. Kale o piyona baskı yapar.' },
  { term: 'Yedinci yatay', en: 'Seventh rank', def: 'Rakibin piyonlarının başlangıç yatayı. Buraya giren kale piyonlara saldırır ve şahı hapseder.' },
  { term: 'Zayıf kare', en: 'Weak square', def: 'Artık hiçbir piyonun koruyamadığı kare. Rakip taşlar için kalıcı bir üs olabilir.' },
  { term: 'Zugzwang', en: 'Zugzwang', def: 'Her hamlenin pozisyonu kötüleştirdiği, “oynamak zorunda olmanın” kaybettirdiği durum.' },
  { term: 'Zwischenzug', en: 'Intermediate move', def: '“Ara hamle”: beklenen cevap yerine önce daha güçlü bir tehdit (çoğu zaman şah) araya sokmak.' }
]

/** Türkçe alfabe sırasıyla */
export const GLOSSARY: GlossaryTerm[] = [...TERMS].sort((a, b) => a.term.localeCompare(b.term, 'tr'))

const fold = (s: string): string => s.toLocaleLowerCase('tr')

/** Terim, İngilizce karşılık ya da tanımda arama. */
/** Sözlüğü seçili dilde döndürür (terim + tanım çevrilir, terime göre sıralanır). */
export function glossaryFor(lang: Lang): GlossaryTerm[] {
  if (lang === 'tr') return GLOSSARY
  const cached = byLang.get(lang)
  if (cached) return cached
  const out = localize(GLOSSARY, lang, ['term', 'def']).slice().sort((a, b) => a.term.localeCompare(b.term, lang))
  byLang.set(lang, out)
  return out
}
const byLang = new Map<Lang, GlossaryTerm[]>()

export function searchGlossary(query: string, lang: Lang = 'tr'): GlossaryTerm[] {
  const list = glossaryFor(lang)
  const q = fold(query.trim())
  if (!q) return list
  const starts = list.filter((t) => fold(t.term).startsWith(q) || fold(t.en).startsWith(q))
  const rest = list.filter((t) => !starts.includes(t) && (fold(t.term).includes(q) || fold(t.en).includes(q) || fold(t.def).includes(q)))
  return [...starts, ...rest]
}
