/**
 * Ders biçimi ve doğrulama (Electron'dan bağımsız, testli).
 * Dersler `src/shared/data/lessons/` altında TypeScript verisi olarak durur; bu proje için özgün yazılmıştır.
 * Her pozisyon ve hamle testte chess.js ile, taktik adımlar ayrıca gerçek motorla doğrulanır.
 */
import { Chess, type Move } from 'chess.js'

export type LessonLevel = 1 | 2 | 3 | 4
export type Arrow = [string, string]

interface StepBase {
  title?: string
  /** Açıklama metni (satır sonu = paragraf) */
  text: string
  /** Gösterilecek pozisyon; yoksa önceki adımın pozisyonu kalır */
  fen?: string
  arrows?: Arrow[]
  squares?: string[]
}

/** Yalnızca anlatım (pozisyon + ok/kare vurgusu). */
export interface InfoStep extends StepBase {
  type: 'info'
}

/**
 * Hamle alıştırması. `line` = kullanıcı hamlesi, rakip cevabı, kullanıcı hamlesi … (SAN).
 * `accept`: yalnızca tek hamlelik alıştırmada, ilk hamleye eşdeğer kabul edilen diğer hamleler.
 * `free`: "en iyi hamle" iddiası yok (hareket alıştırması, ilke örneği) → motor doğrulaması yapılmaz.
 */
export interface PlayStep extends StepBase {
  type: 'play'
  fen: string
  line: string[]
  accept?: string[]
  success: string
  hint?: string
  free?: boolean
  /** Satırın sonunda mat olmalı */
  mate?: boolean
}

/** "n hamlede mat et": her doğru çözüm kabul edilir (küçük arama ile denetlenir). n = 1 ya da 2. */
export interface MateStep extends StepBase {
  type: 'mate'
  fen: string
  n: 1 | 2
  success: string
  hint?: string
}

export interface ChoiceStep extends StepBase {
  type: 'choice'
  options: string[]
  answer: number
  success: string
}

export type LessonStep = InfoStep | PlayStep | MateStep | ChoiceStep
export type ExerciseStep = PlayStep | MateStep | ChoiceStep

export interface Lesson {
  id: string
  level: LessonLevel
  title: string
  summary: string
  /** Tahmini süre (dakika) */
  minutes: number
  steps: LessonStep[]
  /** Mini sınav: geçmek için en az %70 */
  quiz: ExerciseStep[]
}

export const QUIZ_PASS = 0.7

export const isExercise = (s: LessonStep): s is ExerciseStep => s.type !== 'info'

const SQUARE = /^[a-h][1-8]$/
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const uciOf = (m: Move): string => m.from + m.to + (m.promotion ?? '')

/** SAN → UCI (pozisyonda yasadışıysa null). */
export function sanToUci(fen: string, san: string): string | null {
  try {
    return uciOf(new Chess(fen).move(san))
  } catch {
    return null
  }
}

/** Sıradaki tarafın `n` hamlede zorla mat edip edemediği (n küçük tutulmalı). */
export function canMateIn(chess: Chess, n: number): boolean {
  for (const m of chess.moves({ verbose: true })) {
    chess.move(m)
    let ok = false
    if (chess.isCheckmate()) ok = true
    else if (n > 1 && !chess.isGameOver()) {
      ok = true
      for (const r of chess.moves({ verbose: true })) {
        chess.move(r)
        const mated = canMateIn(chess, n - 1)
        chess.undo()
        if (!mated) {
          ok = false
          break
        }
      }
    }
    chess.undo()
    if (ok) return true
  }
  return false
}

/**
 * "n hamlede mat" adımında oynanan hamlenin doğruluğu.
 *  - 'mate': hamle mat etti
 *  - 'ok': mat hâlâ zorunlu (n-1 hamlede) → rakip cevabı `reply` oynanmalı
 *  - 'wrong'
 */
export function checkMateMove(fen: string, uci: string, n: number): { result: 'mate' | 'ok' | 'wrong'; reply?: string; fen?: string } {
  const chess = new Chess(fen)
  try {
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return { result: 'wrong' }
  }
  if (chess.isCheckmate()) return { result: 'mate', fen: chess.fen() }
  if (n <= 1 || chess.isGameOver()) return { result: 'wrong' }
  let reply: Move | null = null
  for (const r of chess.moves({ verbose: true })) {
    chess.move(r)
    const mated = canMateIn(chess, n - 1)
    chess.undo()
    if (!mated) return { result: 'wrong' }
    reply ??= r
  }
  if (!reply) return { result: 'wrong' }
  chess.move(reply)
  return { result: 'ok', reply: uciOf(reply), fen: chess.fen() }
}

/** "n hamlede mat" pozisyonunda doğru bir ilk hamle (çözümü göstermek için); yoksa null. */
export function findMateMove(fen: string, n: number): string | null {
  const chess = new Chess(fen)
  for (const m of chess.moves({ verbose: true })) {
    const uci = uciOf(m)
    if (checkMateMove(fen, uci, n).result !== 'wrong') return uci
  }
  return null
}

/** Adım dizisinde `index`teki adımın gösterileceği pozisyon (kendi FEN'i yoksa önceki adımlarınki). */
export function stepFen(steps: readonly LessonStep[], index: number): string {
  for (let i = Math.min(index, steps.length - 1); i >= 0; i--) {
    const f = steps[i].fen
    if (f) return f
  }
  return START_FEN
}

/** Play adımının çözümü UCI olarak (kullanıcı ve rakip hamleleri sırayla) ve her hamleden sonraki FEN'ler. */
export function playSolution(step: PlayStep): { uci: string[]; fens: string[]; accept: string[] } {
  const chess = new Chess(step.fen)
  const uci: string[] = []
  const fens: string[] = []
  for (const san of step.line) {
    const m = chess.move(san)
    uci.push(uciOf(m))
    fens.push(chess.fen())
  }
  const accept = (step.accept ?? []).map((san) => sanToUci(step.fen, san)).filter((u): u is string => !!u)
  return { uci, fens, accept }
}

function validateStep(s: LessonStep, where: string, errors: string[]): void {
  const err = (m: string): void => void errors.push(`${where}: ${m}`)
  if (!s.text.trim()) err('metin boş')
  if (s.fen !== undefined) {
    try {
      new Chess(s.fen)
    } catch {
      err(`geçersiz FEN: ${s.fen}`)
      return
    }
  }
  for (const a of s.arrows ?? []) if (!SQUARE.test(a[0]) || !SQUARE.test(a[1])) err(`geçersiz ok: ${a.join('-')}`)
  for (const q of s.squares ?? []) if (!SQUARE.test(q)) err(`geçersiz kare: ${q}`)

  if (s.type === 'choice') {
    if (s.options.length < 2) err('en az iki seçenek gerekli')
    if (s.answer < 0 || s.answer >= s.options.length) err('cevap dizini aralık dışında')
    if (!s.success.trim()) err('açıklama boş')
    return
  }
  if (s.type === 'play') {
    if (s.line.length === 0 || s.line.length % 2 === 0) err('satır kullanıcı hamlesiyle bitmeli (tek sayıda hamle)')
    if (s.accept && s.line.length !== 1) err('accept yalnızca tek hamlelik adımda kullanılabilir')
    const chess = new Chess(s.fen)
    for (const san of s.line) {
      try {
        chess.move(san)
      } catch {
        err(`yasadışı hamle: ${san}`)
        return
      }
    }
    if (s.mate && !chess.isCheckmate()) err('satır matla bitmiyor')
    for (const san of s.accept ?? []) {
      const c = new Chess(s.fen)
      try {
        c.move(san)
      } catch {
        err(`yasadışı alternatif: ${san}`)
        continue
      }
      if (s.mate && !c.isCheckmate()) err(`alternatif mat etmiyor: ${san}`)
    }
    if (!s.success.trim()) err('başarı metni boş')
    return
  }
  if (s.type === 'mate') {
    const chess = new Chess(s.fen)
    if (s.n === 2 && canMateIn(chess, 1)) err('2 hamlede mat denmiş ama 1 hamlede mat var')
    if (!canMateIn(chess, s.n)) err(`${s.n} hamlede mat yok`)
  }
}

/** Dersin tüm adımlarını denetler; hata listesi döner (boş = geçerli). */
export function validateLesson(l: Lesson): string[] {
  const errors: string[] = []
  if (!/^[a-z0-9-]+$/.test(l.id)) errors.push(`${l.id}: kimlik biçimi`)
  if (l.steps.length < 3) errors.push(`${l.id}: en az 3 adım olmalı`)
  if (l.quiz.length < 2) errors.push(`${l.id}: sınavda en az 2 soru olmalı`)
  if (l.steps[0] && l.steps[0].type !== 'info') errors.push(`${l.id}: ilk adım anlatım olmalı`)
  l.steps.forEach((s, i) => validateStep(s, `${l.id} adım ${i + 1}`, errors))
  l.quiz.forEach((s, i) => validateStep(s, `${l.id} sınav ${i + 1}`, errors))
  return errors
}

export interface LessonProgress {
  done: boolean
  /** En iyi sınav yüzdesi (0-100) */
  best: number
  attempts: number
  at: number
}

export const lessonKey = (id: string): string => `lesson:${id}`

/** Sınav sonucu ilerlemeye işlenir. */
export function applyQuizResult(prev: LessonProgress | null, correct: number, total: number, now: number): LessonProgress {
  const pct = total > 0 ? Math.round((correct / total) * 100) : 100
  const passed = total === 0 || correct / total >= QUIZ_PASS
  return {
    done: (prev?.done ?? false) || passed,
    best: Math.max(prev?.best ?? 0, pct),
    attempts: (prev?.attempts ?? 0) + 1,
    at: now
  }
}

/** Rehberli yol: sıradaki (tamamlanmamış ilk) ders. */
export function nextLesson(lessons: Lesson[], progress: Record<string, LessonProgress | undefined>): Lesson | null {
  return lessons.find((l) => !progress[l.id]?.done) ?? null
}

export function levelProgress(
  lessons: Lesson[],
  progress: Record<string, LessonProgress | undefined>,
  level: LessonLevel
): { done: number; total: number; complete: boolean } {
  const list = lessons.filter((l) => l.level === level)
  const done = list.filter((l) => progress[l.id]?.done).length
  return { done, total: list.length, complete: list.length > 0 && done === list.length }
}
