// Uygulama logosu ve tüm simge boyutlarını üretir (Chromium ile SVG → PNG):
//   build/icon.svg, build/icon.png (512), build/icon.ico (16–256)
//   build/appx/*.png   → Microsoft Store / MSIX görselleri (scale-100/125/150/200/400 + targetsize)
//   src/web/public/icons/*.png → web sürümü (PWA: ana ekrana ekle) simgeleri
//   src/renderer/src/assets/logo-king.ts → uygulama içi LogoMark ile aynı şah yolu
// Kullanım: node scripts/make-icons.mjs
import { chromium } from '@playwright/test'
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
export const PURPLE = '#6D28D9'

// Özgün şah silüeti (100×100 kutu). Parçalar: haç, taç gövdesi, yaka, taban.
// Parçalar arasındaki boşluklar küçük boyutlarda kaybolur; silüet yine şah olarak okunur.
export const KING_PATH = [
  // haç
  'M46.5 6h7v7h6.5v7h-6.5v11h-7v-11h-6.5v-7h6.5z',
  // taç gövdesi: aşağı doğru daralan, üstü kubbeli
  'M36.5 66L29 41.5Q50 25 71 41.5L63.5 66z',
  // yaka
  'M33 69h34a2.5 2.5 0 0 1 0 5h-34a2.5 2.5 0 0 1 0-5z',
  // taban
  'M30.5 77h39l5.5 12.5a2 2 0 0 1-1.8 2.5h-46.4a2 2 0 0 1-1.8-2.5z'
].join(' ')

/** Şahı kutunun ortasına `ratio` yüksekliğinde yerleştiren SVG. */
function svg(w, h, { ratio = 0.62, rx = 0 } = {}) {
  const s = Math.min(w, h) * ratio / 86 // silüetin yüksekliği 86 birim (6→92)
  const tx = w / 2 - 50 * s
  const ty = h / 2 - 49 * s
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<rect width="${w}" height="${h}" rx="${rx}" fill="${PURPLE}"/>` +
    `<path transform="translate(${tx.toFixed(3)} ${ty.toFixed(3)}) scale(${s.toFixed(5)})" fill="#fff" d="${KING_PATH}"/></svg>`
}

const SCALES = [100, 125, 150, 200, 400]
/** ad → [genişlik, yükseklik] (scale-100), şah oranı */
const APPX = {
  StoreLogo: [50, 50, 0.66],
  Square44x44Logo: [44, 44, 0.7],
  SmallTile: [71, 71, 0.6],
  Square150x150Logo: [150, 150, 0.56],
  Wide310x150Logo: [310, 150, 0.56],
  LargeTile: [310, 310, 0.5],
  SplashScreen: [620, 300, 0.5]
}
const TARGET_SIZES = [16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 256]
const ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]

const browser = await chromium.launch()
const page = await browser.newPage()
async function png(svgText, w, h) {
  await page.setViewportSize({ width: w, height: h })
  await page.setContent(`<html><body style="margin:0;background:transparent">${svgText}</body></html>`)
  return page.locator('svg').screenshot({ omitBackground: true })
}

mkdirSync(join(root, 'build', 'appx'), { recursive: true })
for (const f of readdirSync(join(root, 'build', 'appx'))) rmSync(join(root, 'build', 'appx', f))

// Ana simge: köşeleri yumuşak kare (Windows 11 simge biçimi)
const master = svg(512, 512, { ratio: 0.64, rx: 96 })
writeFileSync(join(root, 'build', 'icon.svg'), master)
writeFileSync(join(root, 'build', 'icon.png'), await png(master, 512, 512))

// .ico (PNG gömülü girdiler)
const icoPngs = []
for (const n of ICO_SIZES) icoPngs.push(await png(svg(n, n, { ratio: n <= 24 ? 0.74 : 0.66, rx: Math.round(n * 0.19) }), n, n))
writeFileSync(join(root, 'build', 'icon.ico'), ico(icoPngs, ICO_SIZES))

let count = 0
for (const [name, [w, h, ratio]] of Object.entries(APPX)) {
  for (const sc of SCALES) {
    const W = Math.round((w * sc) / 100)
    const H = Math.round((h * sc) / 100)
    writeFileSync(join(root, 'build', 'appx', `${name}.scale-${sc}.png`), await png(svg(W, H, { ratio }), W, H))
    count++
  }
}
// Görev çubuğu / Başlat listesi: hedef boyutlu (düz mor zeminli) Square44x44 sürümleri
for (const n of TARGET_SIZES) {
  const buf = await png(svg(n, n, { ratio: n <= 24 ? 0.78 : 0.7 }), n, n)
  writeFileSync(join(root, 'build', 'appx', `Square44x44Logo.targetsize-${n}.png`), buf)
  writeFileSync(join(root, 'build', 'appx', `Square44x44Logo.targetsize-${n}_altform-unplated.png`), buf)
  count += 2
}
// Web (PWA): yuvarlatılmış 192/512, "maskable" (Android şekle kırpar: şah güvenli alanda) ve iOS 180
const webIcons = join(root, 'src', 'web', 'public', 'icons')
mkdirSync(webIcons, { recursive: true })
for (const n of [192, 512]) writeFileSync(join(webIcons, `icon-${n}.png`), await png(svg(n, n, { ratio: 0.64, rx: Math.round(n * 0.19) }), n, n))
writeFileSync(join(webIcons, 'maskable-512.png'), await png(svg(512, 512, { ratio: 0.5 }), 512, 512))
writeFileSync(join(webIcons, 'apple-touch-icon.png'), await png(svg(180, 180, { ratio: 0.6 }), 180, 180))
count += 4
await browser.close()

writeFileSync(
  join(root, 'src', 'renderer', 'src', 'assets', 'logo.ts'),
  `// scripts/make-icons.mjs tarafından üretilir — elle düzenleme.\nexport const LOGO_PURPLE = '${PURPLE}'\nexport const KING_PATH =\n  '${KING_PATH}'\n`
)
console.log(`build/icon.{svg,png,ico} + ${count} appx görseli yazıldı.`)

/** Basit ICO yazıcı: her boyut için PNG verisi gömülür (Vista+). */
function ico(pngs, sizes) {
  const head = Buffer.alloc(6 + 16 * pngs.length)
  head.writeUInt16LE(0, 0)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pngs.length, 4)
  let offset = head.length
  pngs.forEach((buf, i) => {
    const n = sizes[i]
    const e = 6 + 16 * i
    head.writeUInt8(n >= 256 ? 0 : n, e)
    head.writeUInt8(n >= 256 ? 0 : n, e + 1)
    head.writeUInt8(0, e + 2)
    head.writeUInt8(0, e + 3)
    head.writeUInt16LE(1, e + 4)
    head.writeUInt16LE(32, e + 6)
    head.writeUInt32LE(buf.length, e + 8)
    head.writeUInt32LE(offset, e + 12)
    offset += buf.length
  })
  return Buffer.concat([head, ...pngs])
}
