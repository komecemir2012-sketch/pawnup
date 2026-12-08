/**
 * BOT GÜCÜ KALİBRASYONU (ELO 400–3000)
 * ===================================
 *
 * Sorun: Stockfish'in `UCI_LimitStrength` + `UCI_Elo` ayarı yalnızca 1320–3190 aralığını kabul eder
 * (motor `option name UCI_Elo ... min 1320` bildirir). Başlangıç seviyesi (400–1300) için bu yetmez.
 *
 * Çözüm: iki rejim.
 *
 * 1) ELO ≥ 1320 → "limit" rejimi
 *    Stockfish'in kendi zayıflatması kullanılır: UCI_LimitStrength=true, UCI_Elo=ELO.
 *    Motor bu ayarda içeride MultiPV ≥ 4 ile arar ve rastgeleliği kendisi ekler. Hamle süresi ELO ile artar
 *    (yüksek ELO'da daha derin arama gerekir). Ek rastgele hata eklenmez.
 *
 * 2) ELO < 1320 → "skill" rejimi: dört katmanın birleşimi
 *    a) `Skill Level` (0–20): Stockfish'in yerleşik hata mekanizması.
 *    b) Derinlik sınırı: sığ arama taktikleri kaçırır (1–2 ply derinlik = tek hamlelik görüş).
 *    c) Hamle süresi sınırı: aramanın üst süre sınırı.
 *    d) Kontrollü hata: motor MultiPV ile N aday hamle döndürür. `errorProb` olasılıkla en iyi hamle yerine
 *       adaylar arasından, kayıpla üstel olarak azalan ağırlıklarla örneklem alınır:
 *          ağırlık_i = exp(−kayıp_i / T)          (kayıp = en iyi skor − aday skoru, santipiyon)
 *       `maxLossCp`'den fazla kaybettiren adaylar bu havuza giremez (ör. 1200'de vezir hediye etmez).
 *       Ayrıca `randomMoveProb` olasılıkla tamamen rastgele yasal bir hamle oynanır — 400–600 seviyesindeki
 *       "taş asma" davranışının modeli budur.
 *
 * Tablo (satırlar arasında doğrusal ara değer alınır):
 *
 *   ELO  | Skill | Derinlik | Süre ms | MultiPV | errorProb | T (cp) | randomProb | maxLoss cp
 *   -----+-------+----------+---------+---------+-----------+--------+------------+-----------
 *    400 |   0   |    1     |    50   |    8    |   0.60    |  350   |   0.25     |   1500
 *    600 |   0   |    2     |    80   |    7    |   0.45    |  260   |   0.14     |   1000
 *    800 |   2   |    3     |   100   |    6    |   0.33    |  190   |   0.07     |    700
 *   1000 |   4   |    5     |   150   |    5    |   0.22    |  130   |   0.03     |    450
 *   1200 |   6   |    7     |   200   |    4    |   0.12    |   80   |   0.01     |    300
 *   1319 |   7   |    8     |   250   |    4    |   0.08    |   60   |   0.005    |    220
 *   -----+-------+----------+---------+---------+-----------+--------+------------+-----------
 *   1320+| UCI_LimitStrength + UCI_Elo; süre 300 ms (1320) → 600 (2000) → 1000 (2600) → 1500 (3000)
 *
 * Gerekçe: Değerler, başlangıç oyuncularının tipik hatalarını (tek hamlelik tehditleri görmeme, sık taş
 * kaybı) taklit edecek şekilde seçilmiştir ve 1320 sınırında Stockfish'in kendi zayıflatmasına yumuşak
 * geçiş yapacak biçimde azalır. ÖNEMLİ: Bu tablo insan oyun verisiyle istatistiksel olarak doğrulanmamış,
 * sezgisel bir yaklaşımdır. Oyuncunun Glicko-2 puanı botlara karşı sonuçlarla güncellendiğinden, tablo
 * gerekirse yalnızca bu dosyadan ayarlanabilir. Stockfish'in kendi UCI_Elo ölçeği de uzun süre kontrolünde
 * (motor havuzuna karşı) ayarlanmıştır; kısa hamle sürelerinde biraz daha zayıf oynayabilir.
 */

export interface StrengthParams {
  mode: 'skill' | 'limit'
  elo: number
  /** limit rejiminde motora gönderilen UCI_Elo */
  uciElo: number | null
  skillLevel: number
  depth: number | null
  movetimeMs: number
  multipv: number
  errorProb: number
  temperatureCp: number
  randomMoveProb: number
  maxLossCp: number
}

export const ELO_MIN = 400
export const ELO_MAX = 3000
/** Stockfish 16+ için UCI_Elo alt sınırı. Motor farklı bildirirse `strengthFor` parametresiyle değişir. */
export const UCI_ELO_FLOOR = 1320

type Row = [elo: number, skill: number, depth: number, movetime: number, multipv: number, errorProb: number, temp: number, randomProb: number, maxLoss: number]

export const SKILL_TABLE: readonly Row[] = [
  [400, 0, 1, 50, 8, 0.6, 350, 0.25, 1500],
  [600, 0, 2, 80, 7, 0.45, 260, 0.14, 1000],
  [800, 2, 3, 100, 6, 0.33, 190, 0.07, 700],
  [1000, 4, 5, 150, 5, 0.22, 130, 0.03, 450],
  [1200, 6, 7, 200, 4, 0.12, 80, 0.01, 300],
  [1319, 7, 8, 250, 4, 0.08, 60, 0.005, 220]
]

/** limit rejiminde ELO → hamle süresi (ms) */
const LIMIT_MOVETIME: readonly [number, number][] = [
  [1320, 300],
  [2000, 600],
  [2600, 1000],
  [3000, 1500]
]

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

function interpolate(points: readonly [number, number][], x: number): number {
  if (x <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i]
    if (x <= x1) {
      const [x0, y0] = points[i - 1]
      return lerp(y0, y1, (x - x0) / (x1 - x0))
    }
  }
  return points[points.length - 1][1]
}

export const clampElo = (elo: number): number => Math.max(ELO_MIN, Math.min(ELO_MAX, Math.round(elo)))

export function strengthFor(eloInput: number, uciEloFloor = UCI_ELO_FLOOR): StrengthParams {
  const elo = clampElo(eloInput)
  if (elo >= uciEloFloor) {
    return {
      mode: 'limit',
      elo,
      uciElo: elo,
      skillLevel: 20,
      depth: null,
      movetimeMs: Math.round(interpolate(LIMIT_MOVETIME, elo)),
      multipv: 1,
      errorProb: 0,
      temperatureCp: 0,
      randomMoveProb: 0,
      maxLossCp: 0
    }
  }
  const col = (c: number): [number, number][] => SKILL_TABLE.map((r) => [r[0], r[c]])
  return {
    mode: 'skill',
    elo,
    uciElo: null,
    skillLevel: Math.round(interpolate(col(1), elo)),
    depth: Math.max(1, Math.round(interpolate(col(2), elo))),
    movetimeMs: Math.round(interpolate(col(3), elo)),
    multipv: Math.round(interpolate(col(4), elo)),
    errorProb: interpolate(col(5), elo),
    temperatureCp: interpolate(col(6), elo),
    randomMoveProb: interpolate(col(7), elo),
    maxLossCp: Math.round(interpolate(col(8), elo))
  }
}

/** Motora gönderilecek UCI seçenekleri. */
export function engineOptionsFor(p: StrengthParams): Record<string, string | number | boolean> {
  if (p.mode === 'limit') {
    return { UCI_LimitStrength: true, UCI_Elo: p.uciElo ?? UCI_ELO_FLOOR, 'Skill Level': 20 }
  }
  return { UCI_LimitStrength: false, 'Skill Level': p.skillLevel }
}

/**
 * Saat varsa hamle süresini kalan zamana göre kısaltır: kalan/40 + artış·0.6 bütçesi.
 * (Bot süre aşımıyla kaybetmesin, hızlı oyunlarda hızlı oynasın.)
 */
export function thinkBudgetMs(baseMs: number, clock: { remainingMs: number; incrementMs: number } | null): number {
  if (!clock) return baseMs
  const budget = clock.remainingMs / 40 + clock.incrementMs * 0.6
  return Math.max(40, Math.min(baseMs, budget))
}

/**
 * İnsan benzeri bekleme: bot anında oynamasın. Süresiz oyunda 0.5–1.4 sn,
 * saatli oyunda kalan sürenin en fazla 1/60'ı (zaman sıkıntısında hiç beklemez).
 */
export function humanDelayMs(rng: () => number, clock: { remainingMs: number } | null, scale = 1): number {
  const base = (500 + rng() * 900) * scale
  if (!clock) return base
  if (clock.remainingMs < 15_000) return 0
  return Math.min(base, clock.remainingMs / 60)
}

/** ELO'ya göre kısa seviye etiketi anahtarı (i18n). */
export function levelKey(elo: number): 'level.beginner' | 'level.novice' | 'level.intermediate' | 'level.advanced' | 'level.expert' | 'level.master' {
  if (elo < 700) return 'level.beginner'
  if (elo < 1100) return 'level.novice'
  if (elo < 1500) return 'level.intermediate'
  if (elo < 1900) return 'level.advanced'
  if (elo < 2300) return 'level.expert'
  return 'level.master'
}
