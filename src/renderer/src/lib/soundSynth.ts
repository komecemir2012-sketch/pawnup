/**
 * Ses efektleri WebAudio ile kodda üretilir (ses dosyası ve lisans yok). Saf modül: herhangi bir
 * BaseAudioContext'e (gerçek ya da OfflineAudioContext) çizer, böylece test edilebilir.
 *
 * Taş sesi "modal" sentezle yapılır: çok kısa, yumuşatılmış bir gürültü darbesi (taşın tahtaya değmesi)
 * birkaç dar bant geçiren rezonatörü uyarır (tahta ve taşın gövde tınıları). Sonuç tiz bir "cıt" değil,
 * tok ve kısa bir ahşap "tak" sesidir. Her çalışta perde ±%4 oynar; aynı ses tekrar tekrar çalınca yormaz.
 * Emir'in isteği (2026-12-09): zil/çan/nota yok; bütün sesler tok vuruşların sayısı, sertliği ve perdesiyle ayrılır.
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
      // daha sert, biraz tiz vuruş + kısa yankı
      knock(ac, lp, t, 0.7, p * 1.18, 0.75, rand)
      knock(ac, lp, t + 0.05, 0.25, p * 1.18, 0.4, rand)
      break
    case 'promote':
      knock(ac, lp, t, 0.5, p, 0.25, rand)
      knock(ac, lp, t + 0.08, 0.55, p * 1.25, 0.5, rand)
      break
    case 'mate':
      // belirgin farklı: alçalan, giderek ağırlaşan üç tok vuruş
      knock(ac, lp, t, 0.7, p * 1.1, 0.8, rand)
      knock(ac, lp, t + 0.14, 0.75, p * 0.9, 0.8, rand)
      knock(ac, lp, t + 0.3, 0.9, p * 0.72, 0.9, rand)
      break
    case 'gameStart':
      knock(ac, lp, t, 0.45, p * 1.1, 0.2, rand)
      knock(ac, lp, t + 0.1, 0.45, p * 1.1, 0.2, rand)
      break
    case 'gameEnd':
      knock(ac, lp, t, 0.55, p * 0.85, 0.4, rand)
      knock(ac, lp, t + 0.16, 0.6, p * 0.75, 0.4, rand)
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
