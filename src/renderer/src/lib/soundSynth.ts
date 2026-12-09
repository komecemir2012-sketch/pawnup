/**
 * Ses efektleri WebAudio ile kodda üretilir (ses dosyası ve lisans yok). Saf modül: herhangi bir
 * BaseAudioContext'e (gerçek ya da OfflineAudioContext) çizer, böylece test edilebilir.
 *
 * Taş sesi "modal" sentezle yapılır: çok kısa, yumuşatılmış bir gürültü darbesi (taşın tahtaya değmesi)
 * birkaç dar bant geçiren rezonatörü uyarır (tahta ve taşın gövde tınıları). Sonuç tiz bir "cıt" değil,
 * tok ve kısa bir ahşap "tak" sesidir. Her çalışta perde ±%4 oynar; aynı ses tekrar tekrar çalınca yormaz.
 */
export type SoundKind =
  | 'move'
  | 'capture'
  | 'check'
  | 'castle'
  | 'promote'
  | 'mate'
  | 'gameStart'
  | 'gameEnd'
  | 'lowTime'
  | 'error'

export const SOUND_KINDS: SoundKind[] = ['move', 'capture', 'check', 'castle', 'promote', 'mate', 'gameStart', 'gameEnd', 'lowTime', 'error']

type Rand = () => number

interface Mode {
  f: number
  q: number
  g: number
}

/** Ahşap taş + ahşap tahta: alçak gövde, orta "tok", hafif üst tını. */
const WOOD: Mode[] = [
  { f: 190, q: 12, g: 1.0 },
  { f: 520, q: 14, g: 0.8 },
  { f: 1180, q: 18, g: 0.35 },
  { f: 2350, q: 22, g: 0.12 }
]

function burst(ac: BaseAudioContext, ms: number, rand: Rand): AudioBuffer {
  const len = Math.max(8, Math.floor((ac.sampleRate * ms) / 1000))
  const buf = ac.createBuffer(1, len, ac.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) {
    const env = Math.sin((Math.PI * i) / len) // yumuşak başlangıç/bitiş: tıkırtı yok
    d[i] = (rand() * 2 - 1) * env
  }
  return buf
}

/** Bir ahşap vuruşu. pitch: perde çarpanı; hard: 0 yumuşak … 1 sert (alma). */
function knock(ac: BaseAudioContext, out: AudioNode, t: number, gain: number, pitch: number, hard: number, rand: Rand): void {
  const src = ac.createBufferSource()
  src.buffer = burst(ac, 2.5 + (1 - hard) * 2.5, rand)
  const pre = ac.createGain()
  pre.gain.value = gain
  src.connect(pre)
  for (const m of WOOD) {
    const bp = ac.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = m.f * pitch
    bp.Q.value = m.q
    const g = ac.createGain()
    // sert vuruşta üst tınılar biraz daha belirgin
    g.gain.value = m.g * (m.f > 1000 ? 0.6 + hard * 0.8 : 1) * 16
    pre.connect(bp).connect(g).connect(out)
  }
  src.start(t)
}

/** Yumuşak, çan benzeri nota (temel + hafif üst harmonik, üstel sönüm). */
function bell(ac: BaseAudioContext, out: AudioNode, t: number, freq: number, gain: number, dur: number): void {
  for (const [mult, g] of [
    [1, 1],
    [2.01, 0.25],
    [3.02, 0.08]
  ] as const) {
    const osc = ac.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq * mult
    const env = ac.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(gain * g * 1.6, t + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur / mult)
    osc.connect(env).connect(out)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }
}

/** Alçak, yumuşak "dum" (hata). */
function thud(ac: BaseAudioContext, out: AudioNode, t: number, gain: number): void {
  const osc = ac.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(180, t)
  osc.frequency.exponentialRampToValueAtTime(110, t + 0.18)
  const env = ac.createGain()
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
  osc.connect(env).connect(out)
  osc.start(t)
  osc.stop(t + 0.3)
}

/** Sesi `out` düğümüne `t` anından itibaren çizer. */
export function renderSound(ac: BaseAudioContext, out: AudioNode, t: number, kind: SoundKind, rand: Rand = Math.random): void {
  // Sertliği alan ortak süzgeç: 4,5 kHz üstü kesilir.
  const lp = ac.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 4500
  lp.Q.value = 0.5
  lp.connect(out)
  const p = 0.96 + rand() * 0.08
  switch (kind) {
    case 'move':
      knock(ac, lp, t, 0.55, p, 0.2, rand)
      break
    case 'capture':
      // iki taşın çarpışması: daha sert, hemen ardından alınan taşın kısa takırtısı
      knock(ac, lp, t, 0.75, p * 1.08, 0.9, rand)
      knock(ac, lp, t + 0.028, 0.35, p * 1.35, 0.7, rand)
      break
    case 'castle':
      knock(ac, lp, t, 0.5, p, 0.25, rand)
      knock(ac, lp, t + 0.11, 0.5, p * 0.9, 0.25, rand)
      break
    case 'check':
      knock(ac, lp, t, 0.55, p, 0.35, rand)
      bell(ac, lp, t + 0.015, 880, 0.08, 0.35)
      break
    case 'promote':
      knock(ac, lp, t, 0.55, p, 0.25, rand)
      bell(ac, lp, t + 0.03, 784, 0.07, 0.3)
      bell(ac, lp, t + 0.13, 1175, 0.07, 0.45)
      break
    case 'mate':
      // belirgin farklı: sert vuruş + alçalan ve oturan üç nota (Do minör'den Do'ya)
      knock(ac, lp, t, 0.75, p * 0.92, 0.8, rand)
      bell(ac, lp, t + 0.06, 622, 0.09, 0.6)
      bell(ac, lp, t + 0.24, 523, 0.09, 0.6)
      bell(ac, lp, t + 0.42, 392, 0.1, 0.8)
      bell(ac, lp, t + 0.42, 262, 0.08, 1.2)
      break
    case 'gameStart':
      bell(ac, lp, t, 523, 0.07, 0.35)
      bell(ac, lp, t + 0.11, 784, 0.07, 0.5)
      break
    case 'gameEnd':
      bell(ac, lp, t, 659, 0.07, 0.5)
      bell(ac, lp, t + 0.14, 523, 0.07, 0.8)
      break
    case 'lowTime':
      knock(ac, lp, t, 0.4, 1.6, 0.6, rand)
      knock(ac, lp, t + 0.16, 0.4, 1.6, 0.6, rand)
      break
    case 'error':
      thud(ac, lp, t, 0.3)
      break
  }
}

/** chess.js hamle bilgisinden uygun sesi seçer. */
export function soundForMove(m: { san: string; captured?: string; flags: string; promotion?: string }): SoundKind {
  if (m.san.includes('#')) return 'mate'
  if (m.san.includes('+')) return 'check'
  if (m.promotion) return 'promote'
  if (m.captured) return 'capture'
  if (m.flags.includes('k') || m.flags.includes('q')) return 'castle'
  return 'move'
}
