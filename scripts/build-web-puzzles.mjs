// Web sürümü için küçük bulmaca veritabanı: resources/data/puzzles.db'den (önce `npm run build:puzzles`)
// dengeli bir alt küme seçer ve src/web/public/data/puzzles.db.gz olarak yazar (git'e girmez; tarayıcı
// DecompressionStream ile açar).
//
// Kullanım: npm run build:web-puzzles [-- --target 30000]
// Seçim tekrar üretilebilir (bulmaca kimliğinin karması): her puan kovasından eşit pay +
// her tema/açılış için en az --floor bulmaca (varsa). Şema masaüstüyle aynıdır, aynı kod okur.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { PUZZLE_DB_SCHEMA } from '../src/shared/puzzleSchema.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(ROOT, 'resources/data/puzzles.db')
const OUT = join(ROOT, 'src/web/public/data/puzzles.db')
const OUT_GZ = OUT + '.gz'
const args = process.argv.slice(2)
const argNum = (name, def) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? Number(args[i + 1]) : def
}
const TARGET = argNum('target', 30_000)
const FLOOR = argNum('floor', 40)

if (!existsSync(SRC)) {
  console.error('[web-puzzles] resources/data/puzzles.db yok. Önce `npm run build:puzzles`.')
  process.exit(1)
}

function hash01(s) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0) / 2 ** 32
}

const src = new Database(SRC, { readonly: true })
const rows = src.prepare('SELECT * FROM puzzles').all()
const bucket = (r) => Math.min(28, Math.max(4, Math.floor(r.rating / 100)))
const byBucket = new Map()
for (const r of rows) {
  r.h = hash01(r.id)
  const b = bucket(r)
  if (!byBucket.has(b)) byBucket.set(b, [])
  byBucket.get(b).push(r)
}
const chosen = new Set()
// 1) Puan kovaları: eşit kota, karma sırasıyla
const quota = Math.floor((TARGET * 0.8) / byBucket.size)
for (const list of byBucket.values()) {
  list.sort((a, b) => a.h - b.h)
  for (const r of list.slice(0, quota)) chosen.add(r)
}
// 2) Tema / açılış tabanı
const tagRows = new Map()
for (const r of rows) {
  const tags = [...(r.themes ? r.themes.split(' ').map((t) => 'theme:' + t) : []), ...(r.openings ? ['opening:' + r.openings.split(' ')[0]] : [])]
  for (const t of tags) {
    if (!tagRows.has(t)) tagRows.set(t, [])
    tagRows.get(t).push(r)
  }
}
for (const list of tagRows.values()) {
  const have = list.filter((r) => chosen.has(r)).length
  if (have >= FLOOR) continue
  list.sort((a, b) => a.h - b.h)
  let need = FLOOR - have
  for (const r of list) {
    if (need <= 0) break
    if (!chosen.has(r)) {
      chosen.add(r)
      need--
    }
  }
}
// 3) Hedefe kadar karma sırasıyla doldur
if (chosen.size < TARGET) {
  for (const r of [...rows].sort((a, b) => a.h - b.h)) {
    if (chosen.size >= TARGET) break
    chosen.add(r)
  }
}

mkdirSync(dirname(OUT), { recursive: true })
rmSync(OUT, { force: true })
const out = new Database(OUT)
out.pragma('journal_mode = DELETE')
out.pragma('page_size = 4096')
out.exec(PUZZLE_DB_SCHEMA)
const ins = out.prepare(
  'INSERT INTO puzzles(rid, id, fen, moves, rating, rd, popularity, plays, themes, openings) VALUES(?,?,?,?,?,?,?,?,?,?)'
)
const tagIns = out.prepare('INSERT INTO tags(kind, name, count) VALUES(?, ?, 0) ON CONFLICT(kind, name) DO UPDATE SET count = count')
const tagId = out.prepare('SELECT id FROM tags WHERE kind = ? AND name = ?')
const tagBump = out.prepare('UPDATE tags SET count = count + 1 WHERE id = ?')
const ptIns = out.prepare('INSERT OR IGNORE INTO puzzle_tags(tag_id, rating, rid) VALUES(?, ?, ?)')
const list = [...chosen].sort((a, b) => a.rating - b.rating || a.h - b.h)
out.transaction(() => {
  let rid = 0
  for (const r of list) {
    rid++
    ins.run(rid, r.id, r.fen, r.moves, r.rating, r.rd, r.popularity, r.plays, r.themes, r.openings)
    const tags = [
      ...(r.themes ? r.themes.split(' ').map((n) => ['theme', n]) : []),
      ...(r.openings ? [['opening', r.openings.split(' ')[0]]] : [])
    ]
    for (const [kind, name] of tags) {
      tagIns.run(kind, name)
      const id = tagId.get(kind, name).id
      tagBump.run(id)
      ptIns.run(id, r.rating, rid)
    }
  }
  const info = out.prepare('INSERT INTO info(key, value) VALUES(?, ?)')
  for (const r of src.prepare('SELECT key, value FROM info').all()) {
    if (r.key === 'count') info.run('count', String(list.length))
    else if (r.key === 'criteria') info.run('criteria', JSON.stringify({ web: true, TARGET, FLOOR, from: JSON.parse(r.value) }))
    else info.run(r.key, r.value)
  }
})()
out.exec('VACUUM')
out.close()
writeFileSync(OUT_GZ, gzipSync(readFileSync(OUT), { level: 9 }))
const mb = (f) => (statSync(f).size / 1024 / 1024).toFixed(1)
console.log(`[web-puzzles] ${list.length} bulmaca → ${OUT_GZ} (${mb(OUT)} MB, sıkıştırılmış ${mb(OUT_GZ)} MB)`)
rmSync(OUT, { force: true })
