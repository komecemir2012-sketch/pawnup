import type { RepColor } from '../../repertoire'

/**
 * Açılış kütüphanesi: her biri tek bir açılışı öğreten küçük kurs. Biçim hazır repertuvar paketleriyle
 * aynıdır (her satır 1. hamleden tam yazılır, yorumlar { } içinde), böylece "Öğren" bir tıkla
 * repertuvara dönüşür ve ezber / tekrar / quiz modlarıyla çalışılır.
 * Hamle dizileri bilinen ana hatlardır; açıklamalar bu proje için özgün yazılmıştır.
 * Her satır testte chess.js ile oynatılır, kursun gerçekten adını taşıyan açılışa ulaştığı
 * (`match`, açılış veritabanındaki İngilizce adın bir parçası) ve öğrencinin her pozisyonda
 * tek cevabı olduğu denetlenir.
 */
export type CourseGroup = 'open' | 'sicilian' | 'semiopen' | 'closed' | 'indian' | 'flank' | 'traps'

export type CourseLevel = 'başlangıç' | 'orta' | 'ileri'

export interface OpeningCourse {
  id: string
  /** Türkçe ad */
  name: string
  /** Uluslararası (İngilizce) ad — aramada kullanılır */
  en: string
  /** ECO kodu ya da aralığı, ör. "C60" veya "C60–C99" */
  eco: string
  /** İlk satır boyunca bir pozisyonun açılış adında geçmesi gereken metin (doğrulama) */
  match: string
  /** Öğrencinin oynadığı renk */
  color: RepColor
  group: CourseGroup
  level: CourseLevel
  /** Kartta görünen kısa tanıtım */
  desc: string
  /** Öğrenmeye başlarken gösterilen giriş (ağacın kök yorumu) */
  intro: string
  lines: string[]
}

export const COURSE_GROUPS: { id: CourseGroup; name: string }[] = [
  { id: 'open', name: 'Açık oyunlar (1.e4 e5)' },
  { id: 'sicilian', name: 'Sicilya Savunması' },
  { id: 'semiopen', name: '1.e4’e diğer cevaplar' },
  { id: 'closed', name: 'Vezir piyonu (1.d4 d5)' },
  { id: 'indian', name: 'Hint savunmaları (1.d4 Af6)' },
  { id: 'flank', name: 'Kanat açılışları' },
  { id: 'traps', name: 'Açılış tuzakları' }
]
