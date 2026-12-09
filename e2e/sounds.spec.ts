/// <reference lib="dom" />
/**
 * Ses efektleri: her tür, gerçek Chromium WebAudio'sunda (OfflineAudioContext) çizilir.
 * Kırpılma yok, duyulabilir, taş sesleri kısa; mat sesi diğerlerinden belirgin uzun (üç vuruş).
 */
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { launchApp, type LaunchedApp } from './helpers'

let launched: LaunchedApp
test.afterAll(async () => {
  await launched?.close()
})

type Stat = { peak: number; durMs: number }

test('ses efektleri kırpılmadan ve ayırt edilebilir çiziliyor', async () => {
  // bağımlılıksız modül: CommonJS'e çevirip sayfada bir `exports` nesnesiyle çalıştır
  const js = ts.transpileModule(readFileSync('src/renderer/src/lib/soundSynth.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const code = `var Synth = (function(){ var exports = {}; ${js}; return exports })()`
  launched = await launchApp()
  const page = launched.page
  const stats = (await page.evaluate(async (src) => {
    // eslint-disable-next-line no-eval
    const Synth = (0, eval)(src + ';Synth')
    const out: Record<string, { peak: number; durMs: number }> = {}
    for (const k of Synth.SOUND_KINDS as string[]) {
      const ac = new OfflineAudioContext(1, 48000 * 2, 48000)
      let seed = 7
      const rand = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647
      Synth.renderSound(ac, ac.destination, 0, k, rand)
      const d = (await ac.startRendering()).getChannelData(0)
      let peak = 0
      let last = 0
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i])
        if (a > peak) peak = a
        if (a > 0.01) last = i
      }
      out[k] = { peak, durMs: Math.round(last / 48) }
    }
    return out
  }, code)) as Record<string, Stat>
  console.log(JSON.stringify(stats))
  for (const [k, s] of Object.entries(stats)) {
    expect(s.peak, `${k} çok sessiz`).toBeGreaterThan(0.05)
    expect(s.peak, `${k} kırpılıyor`).toBeLessThan(0.95)
  }
  expect(stats.move.durMs).toBeLessThan(150)
  expect(stats.capture.peak).toBeGreaterThan(stats.move.peak)
  expect(stats.mate.durMs).toBeGreaterThan(stats.check.durMs + 150)
})
