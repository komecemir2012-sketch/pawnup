import { useSettings } from '@/store/settings'
import { renderSound, soundForMove, type SoundKind } from './soundSynth'

export { soundForMove, type SoundKind }

let ctx: AudioContext | null = null

function audio(): AudioContext {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function playSound(kind: SoundKind): void {
  const { sound, volume } = useSettings.getState()
  if (!sound || volume <= 0) return
  try {
    const ac = audio()
    const master = ac.createGain()
    master.gain.value = Math.min(1, Math.max(0, volume))
    master.connect(ac.destination)
    renderSound(ac, master, ac.currentTime + 0.005, kind)
  } catch {
    /* ses aygıtı yoksa sessiz devam */
  }
}
