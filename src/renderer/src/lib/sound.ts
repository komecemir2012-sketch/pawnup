import { useSettings } from '@/store/settings'

/**
 * Ses efektleri WebAudio ile kodla üretilir — ses dosyası ve lisans gerektirmez.
 * move: kısa ahşap "tok"; capture: daha dolgun çift vuruş; check: kısa ince ton;
 * castle: iki hızlı tok; gameStart/gameEnd: kısa akorlar; lowTime: uyarı bip'i.
 */
export type SoundKind = 'move' | 'capture' | 'check' | 'castle' | 'promote' | 'gameStart' | 'gameEnd' | 'lowTime' | 'error'

let ctx: AudioContext | null = null
let noiseBuffer: AudioBuffer | null = null

function audio(): AudioContext {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function noise(ac: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer
  const len = Math.floor(ac.sampleRate * 0.25)
  noiseBuffer = ac.createBuffer(1, len, ac.sampleRate)
  const data = noiseBuffer.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  return noiseBuffer
}

function knock(ac: AudioContext, out: AudioNode, t: number, freq: number, gain: number, dur: number): void {
  const src = ac.createBufferSource()
  src.buffer = noise(ac)
  const bp = ac.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = freq
  bp.Q.value = 1.4
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.003)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(bp).connect(g).connect(out)
  src.start(t)
  src.stop(t + dur + 0.02)

  const osc = ac.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq / 8, t)
  osc.frequency.exponentialRampToValueAtTime(freq / 14, t + dur)
  const og = ac.createGain()
  og.gain.setValueAtTime(gain * 0.9, t)
  og.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(og).connect(out)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function tone(ac: AudioContext, out: AudioNode, t: number, freq: number, gain: number, dur: number, type: OscillatorType = 'sine'): void {
  const osc = ac.createOscillator()
  osc.type = type
  osc.frequency.value = freq
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(out)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

export function playSound(kind: SoundKind): void {
  const { sound, volume } = useSettings.getState()
  if (!sound || volume <= 0) return
  try {
    const ac = audio()
    const master = ac.createGain()
    master.gain.value = Math.min(1, Math.max(0, volume))
    master.connect(ac.destination)
    const t = ac.currentTime + 0.005
    switch (kind) {
      case 'move':
        knock(ac, master, t, 1900, 0.9, 0.07)
        break
      case 'capture':
        knock(ac, master, t, 1300, 1.0, 0.09)
        knock(ac, master, t + 0.035, 2200, 0.6, 0.06)
        break
      case 'castle':
        knock(ac, master, t, 1900, 0.8, 0.06)
        knock(ac, master, t + 0.09, 1700, 0.8, 0.06)
        break
      case 'check':
        knock(ac, master, t, 1900, 0.7, 0.06)
        tone(ac, master, t + 0.01, 988, 0.18, 0.16, 'triangle')
        break
      case 'promote':
        knock(ac, master, t, 1900, 0.8, 0.06)
        tone(ac, master, t + 0.02, 1318, 0.14, 0.2, 'triangle')
        break
      case 'gameStart':
        tone(ac, master, t, 523, 0.18, 0.18, 'triangle')
        tone(ac, master, t + 0.12, 784, 0.18, 0.25, 'triangle')
        break
      case 'gameEnd':
        tone(ac, master, t, 523, 0.16, 0.5, 'triangle')
        tone(ac, master, t + 0.08, 659, 0.16, 0.5, 'triangle')
        tone(ac, master, t + 0.16, 784, 0.16, 0.6, 'triangle')
        break
      case 'lowTime':
        tone(ac, master, t, 1046, 0.2, 0.12, 'square')
        tone(ac, master, t + 0.18, 1046, 0.2, 0.12, 'square')
        break
      case 'error':
        tone(ac, master, t, 220, 0.2, 0.15, 'sawtooth')
        break
    }
  } catch {
    /* ses aygıtı yoksa sessiz devam */
  }
}

/** chess.js hamle bilgisinden uygun sesi seçer. */
export function soundForMove(m: { san: string; captured?: string; flags: string; promotion?: string }): SoundKind {
  if (m.san.includes('+') || m.san.includes('#')) return 'check'
  if (m.promotion) return 'promote'
  if (m.captured) return 'capture'
  if (m.flags.includes('k') || m.flags.includes('q')) return 'castle'
  return 'move'
}
