/**
 * Glicko-2 puanlama sistemi (Mark Glickman, "Example of the Glicko-2 system", 2013).
 *
 * Puan (r), puan sapması (RD) ve oynaklık (σ) üçlüsüyle çalışır. Uygulamada her oyun / bulmaca
 * kendi başına bir "derecelendirme dönemi" sayılır (Lichess'in yaptığı gibi), böylece puan anında güncellenir.
 *
 * Adımlar (Glickman'ın makalesindeki numaralandırma):
 *  2. Ölçeği dönüştür: μ = (r − 1500) / 173.7178, φ = RD / 173.7178
 *  3. v = [ Σ g(φj)² E(μ, μj, φj) (1 − E) ]⁻¹
 *  4. Δ = v Σ g(φj) (sj − E)
 *  5. Yeni oynaklık σ' — Illinois algoritmasıyla f(x) = 0 kökü
 *  6. φ* = √(φ² + σ'²)
 *  7. φ' = 1 / √(1/φ*² + 1/v),  μ' = μ + φ'² Σ g(φj)(sj − E)
 *  8. Geri dönüştür: r' = 173.7178 μ' + 1500, RD' = 173.7178 φ'
 */

export interface Glicko2Rating {
  rating: number
  rd: number
  vol: number
}

export interface Glicko2Opponent {
  rating: number
  rd: number
  /** Oyuncunun bakış açısından skor: 1 = galibiyet, 0.5 = beraberlik, 0 = mağlubiyet */
  score: number
}

export interface Glicko2Options {
  /** Sistem sabiti τ: oynaklığın zamanla ne kadar değişebileceğini sınırlar (0.3–1.2 makul). */
  tau?: number
  minRating?: number
  maxRd?: number
  minRd?: number
}

const SCALE = 173.7178
const EPSILON = 0.000001

const g = (phi: number): number => 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI))
const expected = (mu: number, muJ: number, phiJ: number): number => 1 / (1 + Math.exp(-g(phiJ) * (mu - muJ)))

export function updateGlicko2(
  player: Glicko2Rating,
  results: Glicko2Opponent[],
  options: Glicko2Options = {}
): Glicko2Rating {
  const tau = options.tau ?? 0.5
  const maxRd = options.maxRd ?? 350
  const minRd = options.minRd ?? 30
  const minRating = options.minRating ?? 100

  const mu = (player.rating - 1500) / SCALE
  const phi = player.rd / SCALE
  const sigma = player.vol

  // Hiç oyun yoksa yalnızca RD büyür (adım 6).
  if (results.length === 0) {
    const phiStar = Math.sqrt(phi * phi + sigma * sigma)
    return { rating: player.rating, rd: Math.min(maxRd, phiStar * SCALE), vol: sigma }
  }

  let vInv = 0
  let deltaSum = 0
  for (const r of results) {
    const muJ = (r.rating - 1500) / SCALE
    const phiJ = r.rd / SCALE
    const gJ = g(phiJ)
    const e = expected(mu, muJ, phiJ)
    vInv += gJ * gJ * e * (1 - e)
    deltaSum += gJ * (r.score - e)
  }
  const v = 1 / vInv
  const delta = v * deltaSum

  // Adım 5: yeni oynaklık (Illinois algoritması)
  const a = Math.log(sigma * sigma)
  const f = (x: number): number => {
    const ex = Math.exp(x)
    const num = ex * (delta * delta - phi * phi - v - ex)
    const den = 2 * Math.pow(phi * phi + v + ex, 2)
    return num / den - (x - a) / (tau * tau)
  }
  let A = a
  let B: number
  if (delta * delta > phi * phi + v) {
    B = Math.log(delta * delta - phi * phi - v)
  } else {
    let k = 1
    while (f(a - k * tau) < 0) k++
    B = a - k * tau
  }
  let fA = f(A)
  let fB = f(B)
  let guard = 0
  while (Math.abs(B - A) > EPSILON && guard++ < 1000) {
    const C = A + ((A - B) * fA) / (fB - fA)
    const fC = f(C)
    if (fC * fB <= 0) {
      A = B
      fA = fB
    } else {
      fA = fA / 2
    }
    B = C
    fB = fC
  }
  const newSigma = Math.exp(A / 2)

  const phiStar = Math.sqrt(phi * phi + newSigma * newSigma)
  const newPhi = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v)
  const newMu = mu + newPhi * newPhi * deltaSum

  return {
    rating: Math.max(minRating, newMu * SCALE + 1500),
    rd: Math.min(maxRd, Math.max(minRd, newPhi * SCALE)),
    vol: newSigma
  }
}

/** Tek bir sonuç için kolaylık fonksiyonu. */
export function rateSingle(
  player: Glicko2Rating,
  opponent: { rating: number; rd: number },
  score: number,
  options?: Glicko2Options
): Glicko2Rating {
  return updateGlicko2(player, [{ ...opponent, score }], options)
}

/** Oyuncunun rakibe karşı beklenen skoru (0..1). */
export function expectedScore(player: Glicko2Rating, opponent: { rating: number; rd: number }): number {
  const mu = (player.rating - 1500) / SCALE
  const muJ = (opponent.rating - 1500) / SCALE
  const phiJ = opponent.rd / SCALE
  return expected(mu, muJ, phiJ)
}

/** RD yüksekken puan "geçici"dir (Lichess eşiği: 110). */
export const isProvisional = (r: { rd: number }): boolean => r.rd > 110

/** İki oyunculu dereceli oyunun sonucu: iki taraf aynı anda, oyun öncesi değerlerle güncellenir. */
export function rateGame(
  white: Glicko2Rating,
  black: Glicko2Rating,
  result: '1-0' | '0-1' | '1/2-1/2'
): { white: Glicko2Rating; black: Glicko2Rating; whiteDelta: number; blackDelta: number } {
  const ws = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5
  const w = rateSingle(white, black, ws)
  const b = rateSingle(black, white, 1 - ws)
  return { white: w, black: b, whiteDelta: w.rating - white.rating, blackDelta: b.rating - black.rating }
}
