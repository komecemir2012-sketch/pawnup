/**
 * Zayıf yön raporu: oyunlar (incelenenler dahil) ve bulmaca geçmişinden, öncelik sırasına
 * dizilmiş bulgular ve her biri için bir alıştırma önerisi üretir. Saf fonksiyonlar; arayüzden
 * ve platformdan (Electron / ileride web) bağımsızdır.
 */
import {
  colorStats,
  openingStats,
  phaseStats,
  tally,
  weakThemes,
  NON_TOPIC_THEMES,
  type StatsGame,
  type StatsRaw
} from './insights'
import type { GamePhase } from './review'

export type FindingKind = 'theme' | 'phase' | 'color' | 'opening' | 'speed' | 'accuracy' | 'unreviewed' | 'due'

/** 3 = acil, 2 = önemli, 1 = küçük */
export type Severity = 1 | 2 | 3

export interface Finding {
  kind: FindingKind
  severity: Severity
  /** Önerilen alıştırmanın yolu (uygulama içi rota) */
  route: string
  /** Bulguya özgü ayrıntılar (metinlerde kullanılır) */
  theme?: string
  phase?: GamePhase
  color?: 'w' | 'b'
  opening?: string
  /** Başarı / isabet yüzdesi */
  value?: number
  /** Karşılaştırma değeri (ör. diğer renk, en iyi evre) */
  other?: number
  count?: number
}

export type StrengthKind = 'theme' | 'phase' | 'opening' | 'color'

export interface Strength {
  kind: StrengthKind
  theme?: string
  phase?: GamePhase
  opening?: string
  color?: 'w' | 'b'
  value: number
}

export interface WeaknessReport {
  findings: Finding[]
  strengths: Strength[]
  /** Raporun dayandığı veri miktarı */
  basis: { games: number; imported: number; reviewed: number; puzzles: number }
  /** Sağlam bir rapor için veri yeterli mi (en az 5 oyun ya da 30 bulmaca) */
  enough: boolean
}

export const PHASE_ROUTE: Record<GamePhase, string> = {
  opening: '/openings',
  middlegame: '/puzzles/themes',
  endgame: '/endgames'
}

/** Süre kontrolü dizgesinden ("3+2", "600+0", "-") başlangıç dakikası; süresizse null. */
export function baseMinutes(tc: string): number | null {
  const m = /^(\d+)(?:\+\d+)?$/.exec(tc.trim())
  if (!m) return null
  const n = Number(m[1])
  // PGN biçimi saniye ("600+0"), uygulama biçimi dakika ("10+0")
  return n > 60 ? n / 60 : n
}

const sev = (v: number, hard: number, mid: number): Severity => (v <= hard ? 3 : v <= mid ? 2 : 1)

export function weaknessReport(raw: StatsRaw): WeaknessReport {
  const games = [...raw.games, ...(raw.importedGames ?? [])]
  const findings: Finding[] = []
  const strengths: Strength[] = []

  // 1) bulmaca temaları
  for (const w of weakThemes(raw.themes, 3, 5)) {
    if (w.rate >= 65) continue
    findings.push({ kind: 'theme', severity: sev(w.rate, 40, 55), route: `/puzzles/train?theme=${w.theme}`, theme: w.theme, value: w.rate, count: w.attempts })
  }
  const bestTheme = raw.themes
    .filter((x) => !NON_TOPIC_THEMES.has(x.theme) && x.attempts >= 5)
    .map((x) => ({ theme: x.theme, rate: Math.round((x.solved / x.attempts) * 100) }))
    .sort((a, b) => b.rate - a.rate || a.theme.localeCompare(b.theme))[0]
  if (bestTheme && bestTheme.rate >= 75) strengths.push({ kind: 'theme', theme: bestTheme.theme, value: bestTheme.rate })

  // 2) oyun evreleri (incelenen oyunlardan)
  const ph = phaseStats(games)
  const known = (['opening', 'middlegame', 'endgame'] as GamePhase[]).filter((p) => ph.phases[p].accuracy !== null)
  if (known.length >= 2 && ph.weakest) {
    const best = known.reduce((a, b) => (ph.phases[b].accuracy! > ph.phases[a].accuracy! ? b : a))
    const gap = ph.phases[best].accuracy! - ph.phases[ph.weakest].accuracy!
    if (gap >= 5) {
      findings.push({
        kind: 'phase',
        severity: gap >= 15 ? 3 : gap >= 8 ? 2 : 1,
        route: PHASE_ROUTE[ph.weakest],
        phase: ph.weakest,
        value: Math.round(ph.phases[ph.weakest].accuracy!),
        other: Math.round(ph.phases[best].accuracy!)
      })
      strengths.push({ kind: 'phase', phase: best, value: Math.round(ph.phases[best].accuracy!) })
    }
  }

  // 3) renk dengesizliği
  const cs = colorStats(games)
  if (cs.w.games >= 4 && cs.b.games >= 4) {
    const weak: 'w' | 'b' = cs.w.score <= cs.b.score ? 'w' : 'b'
    const strong = weak === 'w' ? 'b' : 'w'
    const diff = cs[strong].score - cs[weak].score
    if (diff >= 20) {
      findings.push({ kind: 'color', severity: diff >= 35 ? 3 : 2, route: '/openings', color: weak, value: cs[weak].score, other: cs[strong].score })
      strengths.push({ kind: 'color', color: strong, value: cs[strong].score })
    }
  }

  // 4) kötü giden açılışlar
  const ops = openingStats(games, 50)
  for (const o of ops.filter((x) => x.games >= 3 && x.score < 40).sort((a, b) => a.score - b.score).slice(0, 2)) {
    findings.push({ kind: 'opening', severity: o.score < 25 ? 3 : 2, route: '/openings', opening: o.name, value: o.score, count: o.games })
  }
  const goodOp = ops.filter((x) => x.games >= 3 && x.score >= 65).sort((a, b) => b.score - a.score)[0]
  if (goodOp) strengths.push({ kind: 'opening', opening: goodOp.name, value: goodOp.score })

  // 5) hızlı oyunlarda düşüş
  const fast: StatsGame[] = []
  const slow: StatsGame[] = []
  for (const g of games) {
    const m = baseMinutes(g.timeControl)
    if (m === null) continue
    ;(m <= 3 ? fast : m >= 10 ? slow : []).push(g)
  }
  if (fast.length >= 4 && slow.length >= 4) {
    const f = tally(fast).score
    const s = tally(slow).score
    if (s - f >= 20) findings.push({ kind: 'speed', severity: 1, route: '/tools/coords', value: f, other: s })
  }

  // 6) genel isabet
  const accs = games.flatMap((g) => (g.accuracy === null ? [] : [g.accuracy]))
  if (accs.length >= 3) {
    const a = Math.round(accs.reduce((x, y) => x + y, 0) / accs.length)
    if (a < 70) findings.push({ kind: 'accuracy', severity: a < 55 ? 3 : 2, route: '/puzzles/mine', value: a, count: accs.length })
  }

  // 7) incelenmemiş oyunlar ve biriken tekrarlar
  const unreviewed = games.length - accs.length
  if (games.length >= 3 && unreviewed > games.length / 2) findings.push({ kind: 'unreviewed', severity: 1, route: '/library', count: unreviewed })
  if (raw.due.puzzles >= 15) findings.push({ kind: 'due', severity: 1, route: '/puzzles/review', count: raw.due.puzzles })

  findings.sort((a, b) => b.severity - a.severity || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
  const puzzles = raw.totals.puzzleAttempts
  return {
    findings,
    strengths,
    basis: { games: games.length, imported: raw.importedGames?.length ?? 0, reviewed: accs.length, puzzles },
    enough: games.length >= 5 || puzzles >= 30
  }
}

const ORDER: FindingKind[] = ['phase', 'theme', 'accuracy', 'opening', 'color', 'speed', 'due', 'unreviewed']
