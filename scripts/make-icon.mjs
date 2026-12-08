// build/icon.png (512×512) ve build/icon.svg üretir — logo SVG'sini Chromium ile rasterleştirir.
// Yalnızca geliştirme sırasında çalıştırılır: node scripts/make-icon.mjs
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 48 48">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#95c95a"/><stop offset="1" stop-color="#5a8f2f"/></linearGradient></defs>
<rect x="2" y="2" width="44" height="44" rx="11" fill="url(#g)"/>
<g fill="#fff"><circle cx="20" cy="15" r="5.6"/><path d="M13.6 22.4h12.8l-1.4 3H15z"/>
<path d="M15.4 25.4h9.2c0 4.8 1.4 8.2 3.8 10.6H11.6c2.4-2.4 3.8-5.8 3.8-10.6z"/><rect x="9.5" y="36" width="21" height="4.6" rx="2.2"/></g>
<path d="M29.5 21.5L38.5 12.5 M32.5 12.2h6.3v6.3" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
mkdirSync(join(root, 'build'), { recursive: true })
writeFileSync(join(root, 'build', 'icon.svg'), svg)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 512, height: 512 } })
await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`)
await page.locator('svg').screenshot({ path: join(root, 'build', 'icon.png'), omitBackground: true })
await browser.close()
console.log('build/icon.png yazıldı')
