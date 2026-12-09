// Store görselleri: 1:1 kutu görseli (2160×2160) ve 9:16 poster (1440×2160).
// Mor zemin + özgün beyaz şah (make-icons.mjs ile aynı çizim) + Inter ile "PawnUp" yazısı.
// Kullanım: node scripts/make-store-art.mjs <çıktı klasörü>
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = process.argv[2] ?? join(root, 'build', 'store-art')
mkdirSync(out, { recursive: true })

const KING_PATH = [
  'M46.5 6h7v7h6.5v7h-6.5v11h-7v-11h-6.5v-7h6.5z',
  'M36.5 66L29 41.5Q50 25 71 41.5L63.5 66z',
  'M33 69h34a2.5 2.5 0 0 1 0 5h-34a2.5 2.5 0 0 1 0-5z',
  'M30.5 77h39l5.5 12.5a2 2 0 0 1-1.8 2.5h-46.4a2 2 0 0 1-1.8-2.5z'
].join(' ')
const font = readFileSync(join(root, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')).toString('base64')

function html(w, h, kingH, kingCy, textSize, textY) {
  const s = kingH / 86
  const tx = w / 2 - 50 * s
  const ty = kingCy - 49 * s
  return `<html><head><style>
@font-face { font-family: InterV; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; }
body { margin: 0 }
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
  <radialGradient id="g" cx="50%" cy="35%" r="75%">
    <stop offset="0" stop-color="#8b5cf6"/><stop offset="0.55" stop-color="#6D28D9"/><stop offset="1" stop-color="#4c1d95"/>
  </radialGradient>
</defs>
<rect width="${w}" height="${h}" fill="url(#g)"/>
<path transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(4)})" fill="#fff" d="${KING_PATH}"/>
<text x="${w / 2}" y="${textY}" text-anchor="middle" font-family="InterV" font-weight="800" font-size="${textSize}" letter-spacing="${-textSize * 0.02}" fill="#fff">PawnUp</text>
</svg></body></html>`
}

const ARTS = [
  // ad, genişlik, yükseklik, şah yüksekliği, şah merkezi, yazı boyu, yazı tabanı
  ['PawnUp-BoxArt-2160x2160.png', 2160, 2160, 820, 900, 300, 1640],
  ['PawnUp-Poster-1440x2160.png', 1440, 2160, 700, 880, 250, 1520]
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, w, h, kh, kcy, ts, ty] of ARTS) {
  await page.setViewportSize({ width: w, height: h })
  await page.setContent(html(w, h, kh, kcy, ts, ty))
  await page.evaluate(() => document.fonts.ready)
  writeFileSync(join(out, name), await page.locator('svg').screenshot())
  console.log(name)
}
await browser.close()
