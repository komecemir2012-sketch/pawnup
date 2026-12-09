// İçerik çeviri durumu: eksik çevirileri listeler. `--dump <dosya>` eksikleri JSON olarak yazar.
import { writeFileSync } from 'node:fs'
import { collectContentStrings } from '../src/shared/i18n/collect'
import { contentKey } from '../src/shared/i18n/content'
import { EN } from '../src/shared/i18n/content/en'
import { DE } from '../src/shared/i18n/content/de'

const all = collectContentStrings()
const cats = { en: EN, de: DE } as Record<string, Record<string, string>>
for (const [lang, cat] of Object.entries(cats)) {
  const missing = all.filter((s) => !cat[s.key])
  const stale = Object.keys(cat).filter((k) => !all.some((s) => s.key === k))
  console.log(`${lang}: ${all.length - missing.length}/${all.length} çevrili, ${missing.length} eksik, ${stale.length} artık`)
}
const i = process.argv.indexOf('--dump')
if (i > 0) writeFileSync(process.argv[i + 1], JSON.stringify(all.map((s) => ({ k: s.key, w: s.where, t: s.text })), null, 0))
const k = process.argv.indexOf('--key')
if (k > 0) for (const t of process.argv.slice(k + 1)) console.log(contentKey(t), t)
const m = process.argv.indexOf('--missing')
if (m > 0) {
  const cat = cats[process.argv[m + 1]]
  const filter = process.argv[m + 2] ?? ''
  for (const s of all) if (!cat[s.key] && s.where.startsWith(filter)) console.log(`${s.key}\t${s.text}`)
}
