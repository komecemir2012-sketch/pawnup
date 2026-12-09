// Üçüncü taraf lisans dökümünü üretir:
//   LICENSES/THIRD-PARTY.txt                 → pakete girer (tam metinler)
//   src/shared/data/thirdParty.json          → uygulama içi "Lisanslar / Hakkında" ekranı
// Kullanım: npm run licenses   (bağımlılık değişince yeniden çalıştır; testi bunu denetler)
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

// Ana süreçte çalışan (pakete node_modules olarak giren) + renderer paketine gömülen kökler.
const RENDERER_BUNDLED = ['react', 'react-dom', 'react-router-dom', 'zustand', 'chess.js', 'chessground', 'stockfish']
// Ana sürece paketlenen (devDependencies'ten bundle edilen) kütüphaneler
const MAIN_BUNDLED = ['@supabase/supabase-js']
// Yalnızca web sürümünde (pawnup.net/play): tarayıcıda SQLite
const WEB_BUNDLED = ['sql.js']
const roots = [...Object.keys(pkg.dependencies ?? {}), ...RENDERER_BUNDLED, ...MAIN_BUNDLED, ...WEB_BUNDLED, 'electron']

/** npm dışı bileşenler (görseller, yazı tipleri, veriler). Yeni bir varlık eklenince buraya yaz. */
const MANUAL = JSON.parse(readFileSync(join(root, 'LICENSES', 'assets.json'), 'utf8'))

const seen = new Map()
function findPkgDir(name, from) {
  let dir = from
  for (;;) {
    const cand = join(dir, 'node_modules', name)
    if (existsSync(join(cand, 'package.json'))) return cand
    const up = dirname(dir)
    if (up === dir) return null
    dir = up
  }
}
function licenseText(dir) {
  const f = readdirSync(dir).find((n) => /^(licen[sc]e|copying)(\.|$|-)/i.test(n))
  return f ? readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n').trim() : ''
}
/** Lisans dosyası olmayan MIT paketleri için standart metin (package.json yazarıyla). */
function mitText(p) {
  const author = typeof p.author === 'string' ? p.author : p.author?.name ?? p.name + ' authors'
  return `MIT License\n\nCopyright (c) ${author}\n\n` + MIT_BODY
}
// react'in MIT metninden telif satırı sonrası gövde
const MIT_BODY = readFileSync(join(root, 'node_modules', 'react', 'LICENSE'), 'utf8')
  .replace(/\r\n/g, '\n')
  .split('\n')
  .slice(4)
  .join('\n')
  .trim()
function walk(name, from) {
  const dir = findPkgDir(name, from)
  if (!dir) throw new Error(`Paket bulunamadı: ${name}`)
  const p = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  const key = `${p.name}@${p.version}`
  if (seen.has(key)) return
  const license = typeof p.license === 'string' ? p.license : p.license?.type ?? (p.licenses?.[0]?.type ?? 'UNKNOWN')
  const repo = typeof p.repository === 'string' ? p.repository : p.repository?.url ?? p.homepage ?? ''
  seen.set(key, {
    name: p.name,
    version: p.version,
    license,
    url: repo.replace(/^git\+/, '').replace(/\.git$/, '').replace(/^git:/, 'https:'),
    text: licenseText(dir) || (license === 'MIT' ? mitText(p) : '')
  })
  if (name === 'electron') return // electron'un kendi bağımlılıkları (indirici) pakete girmez
  for (const dep of Object.keys(p.dependencies ?? {})) walk(dep, dir)
}
for (const r of roots) walk(r, root)

const packages = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
const ALLOWED = /^(MIT|ISC|BSD-2-Clause|BSD-3-Clause|Apache-2\.0|0BSD|BlueOak-1\.0\.0|GPL-3\.0(-or-later)?|GPL-3\.0-only|Unlicense|Python-2.0|CC0-1\.0|OFL-1\.1|\(MIT OR CC0-1\.0\))$/
const bad = packages.filter((p) => !ALLOWED.test(p.license) || !p.text)
if (bad.length) {
  for (const b of bad) console.error(`! ${b.name}@${b.version}: lisans=${b.license} metin=${b.text ? 'var' : 'YOK'}`)
  if (bad.some((b) => !ALLOWED.test(b.license))) process.exit(1)
}

const out = { generated: 'scripts/gen-licenses.mjs', assets: MANUAL, packages }
writeFileSync(join(root, 'src', 'shared', 'data', 'thirdParty.json'), JSON.stringify(out, null, 1) + '\n')

const lines = [
  'PawnUp — üçüncü taraf bileşenler / Third-party components / Drittanbieter-Komponenten',
  'PawnUp is licensed under GPL-3.0-or-later. Source code: see README / About screen.',
  ''
]
for (const a of MANUAL) {
  lines.push('='.repeat(72), `${a.name} — ${a.license}`, `${a.use}`, a.url, '')
}
for (const p of packages) {
  lines.push('='.repeat(72), `${p.name} ${p.version} — ${p.license}`, p.url, '', p.text || '(lisans metni pakette yok; lisans türü yukarıda)', '')
}
writeFileSync(join(root, 'LICENSES', 'THIRD-PARTY.txt'), lines.join('\n'))
console.log(`${packages.length} paket + ${MANUAL.length} varlık yazıldı.`)
