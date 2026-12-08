// Lichess bulmaca veritabanından (CC0) dengeli bir örneklem seçip resources/data/puzzles.db üretir.
//
// Kullanım:  npm run build:puzzles            (ham dosya yoksa indirir)
//            npm run build:puzzles -- --target 220000
//
// Kaynak: https://database.lichess.org/#puzzles — lichess_db_puzzle.csv.zst (CC0 1.0)
// Sütunlar: PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
//
// Örnekleme (tekrar üretilebilir, rastgelelik bulmaca kimliğinin karmasından gelir):
//  1. Uygunluk: Popularity ≥ MIN_POP, NbPlays ≥ MIN_PLAYS, RatingDeviation ≤ MAX_RD
//     (iyi ölçülmüş ve oyuncuların beğendiği bulmacalar).
//  2. Puan kovaları: 400-499, 500-599, … , 3000+ (27 kova). Her kovaya eşit kota.
//  3. Tema tabanı: her kova × tema için en az THEME_FLOOR bulmaca (varsa) alınır; böylece nadir
//     temalar (boğmaca mat, alt terfi …) her zorlukta temsil edilir.
//     Bir bulmacanın seçilme olasılığı = min(1, max(k × kova kotası / kova sayısı,
//                                                  tema tabanı / (kova, tema) sayısı)),
//     k toplam beklenen sayı TARGET olacak şekilde ikili aramayla bulunur.
//  4. Her seçilen bulmacanın tüm hamleleri chess.js ile doğrulanır; yasal olmayan atılır.

import { createReadStream, createWriteStream, existsSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createZstdDecompress } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { Chess } from 'chess.js'
import { PUZZLE_DB_SCHEMA, PUZZLE_DB_VERSION } from '../src/shared/puzzleSchema.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst'
const RAW = join(ROOT, 'resources/data/raw/lichess_db_puzzle.csv.zst')
const OUT = join(ROOT, 'resources/data/puzzles.db')

const args = process.argv.slice(2)
const argNum = (name, def) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? Number(args[i + 1]) : def
}

const TARGET = argNum('target', 220_000)
const MIN_POP = argNum('min-pop', 75)
const MIN_PLAYS = argNum('min-plays', 50)
const MAX_RD = argNum('max-rd', 90)
const THEME_FLOOR = argNum('theme-floor', 150)
const MIN_BUCKET = 4 // 400-499
const MAX_BUCKET = 30 // 3000+
const NB = MAX_BUCKET - MIN_BUCKET + 1

// Kota hesabında tema tabanı uygulanmayan genel etiketler (zaten çok sık görülürler)
const GENERIC = new Set(['short', 'long', 'veryLong', 'oneMove', 'middlegame', 'advantage', 'crushing', 'mate'])

const bucketOf = (rating) => Math.min(MAX_BUCKET, Math.max(MIN_BUCKET, Math.floor(rating / 100))) - MIN_BUCKET

/** FNV-1a 32 bit → [0, 1) */
function hash01(s) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0) / 4294967296
}

async function download() {
  if (existsSync(RAW) && statSync(RAW).size > 100_000_000) return
  mkdirSync(dirname(RAW), { recursive: true })
  console.log(`İndiriliyor: ${URL}`)
  const res = await fetch(URL)
  if (!res.ok || !res.body) throw new Error(`İndirme başarısız: HTTP ${res.status}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(RAW))
  console.log(`İndirildi: ${(statSync(RAW).size / 1e6).toFixed(0)} MB`)
}

/** Ham dosyadaki her uygun satır için cb(row) çağırır. */
async function scan(cb) {
  const rl = createInterface({ input: createReadStream(RAW).pipe(createZstdDecompress()), crlfDelay: Infinity })
  let first = true
  let total = 0
  for await (const line of rl) {
    if (first) {
      first = false
      if (line.startsWith('PuzzleId')) continue
    }
    total++
    const c = line.split(',')
    if (c.length < 9) continue
    const rating = Number(c[3])
    const rd = Number(c[4])
    const pop = Number(c[5])
    const plays = Number(c[6])
    if (!(pop >= MIN_POP && plays >= MIN_PLAYS && rd <= MAX_RD)) continue
    cb({
      id: c[0],
      fen: c[1],
      moves: c[2],
      rating,
      rd,
      pop,
      plays,
      themes: c[7] ? c[7].split(' ') : [],
      openings: c[9] ? c[9].trim() : ''
    })
  }
  return total
}

function validMoves(fen, moves) {
  try {
    const chess = new Chess(fen)
    const list = moves.split(' ')
    if (list.length < 2) return false
    for (const uci of list) {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    }
    return true
  } catch {
    return false
  }
}

async function main() {
  const t0 = Date.now()
  await download()

  // 1. geçiş: sayımlar
  const bucketCount = new Array(NB).fill(0)
  const themeCount = Array.from({ length: NB }, () => new Map())
  const total = await scan((p) => {
    const b = bucketOf(p.rating)
    bucketCount[b]++
    const m = themeCount[b]
    for (const t of p.themes) if (!GENERIC.has(t)) m.set(t, (m.get(t) ?? 0) + 1)
  })
  const eligible = bucketCount.reduce((a, b) => a + b, 0)
  console.log(`Toplam ${total} bulmaca, uygun ${eligible}  (${((Date.now() - t0) / 1000).toFixed(0)} sn)`)

  // Kova kotaları: eşit pay; dolmayan kovaların artığı diğerlerine dağıtılır
  const quota = new Array(NB).fill(0)
  let remaining = TARGET
  let open = [...Array(NB).keys()]
  while (open.length && remaining > 0) {
    const share = remaining / open.length
    const next = []
    for (const b of open) {
      const want = quota[b] + share
      if (bucketCount[b] <= want) {
        remaining -= bucketCount[b] - quota[b]
        quota[b] = bucketCount[b]
      } else next.push(b)
    }
    if (next.length === open.length) {
      for (const b of next) quota[b] += share
      remaining = 0
    }
    open = next
  }
  const baseRate = quota.map((q, b) => (bucketCount[b] ? q / bucketCount[b] : 0))

  /** Bulmacanın tema tabanından gelen seçilme olasılığı */
  const floorProb = (b, themes) => {
    let pf = 0
    const m = themeCount[b]
    for (const t of themes) {
      if (GENERIC.has(t)) continue
      const n = m.get(t)
      if (n) pf = Math.max(pf, THEME_FLOOR / n)
    }
    return pf
  }

  // 1b. geçiş: tema tabanı yüzünden hedef aşılmasın diye kova oranlarını bir ölçekle küçült.
  // Beklenen toplam E(k) = Σ min(1, max(k · kova oranı, tema tabanı)); E(k) ≈ TARGET olacak k ikili aramayla bulunur.
  const pfArr = new Float32Array(eligible)
  const bArr = new Uint8Array(eligible)
  let idx = 0
  await scan((p) => {
    const b = bucketOf(p.rating)
    bArr[idx] = b
    pfArr[idx] = floorProb(b, p.themes)
    idx++
  })
  const expected = (k) => {
    let e = 0
    for (let i = 0; i < idx; i++) e += Math.min(1, Math.max(k * baseRate[bArr[i]], pfArr[i]))
    return e
  }
  let lo = 0
  let hi = 4
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (expected(mid) > TARGET) hi = mid
    else lo = mid
  }
  const scale = lo
  console.log(`Ölçek ${scale.toFixed(3)} → beklenen ${Math.round(expected(scale))} bulmaca  (${((Date.now() - t0) / 1000).toFixed(0)} sn)`)

  // 2. geçiş: seçim + doğrulama + yazma (etiketler de burada yazılır)
  rmSync(OUT, { force: true })
  const db = new Database(OUT)
  db.pragma('journal_mode = OFF')
  db.pragma('synchronous = OFF')
  db.exec(PUZZLE_DB_SCHEMA)
  const insert = db.prepare(
    'INSERT INTO puzzles(id, fen, moves, rating, rd, popularity, plays, themes, openings) VALUES (?,?,?,?,?,?,?,?,?)'
  )
  const tagId = new Map()
  const insTag = db.prepare('INSERT INTO tags(kind, name, count) VALUES (?, ?, 0)')
  const insPT = db.prepare('INSERT OR IGNORE INTO puzzle_tags(tag_id, rating, rid) VALUES (?, ?, ?)')
  const getTag = (kind, name) => {
    const key = `${kind}:${name}`
    let id = tagId.get(key)
    if (id === undefined) {
      id = Number(insTag.run(kind, name).lastInsertRowid)
      tagId.set(key, id)
    }
    return id
  }
  let picked = 0
  let invalid = 0
  const pickedPerBucket = new Array(NB).fill(0)
  db.exec('BEGIN')
  await scan((p) => {
    const b = bucketOf(p.rating)
    const prob = Math.min(1, Math.max(scale * baseRate[b], floorProb(b, p.themes)))
    if (hash01(p.id) >= prob) return
    if (!validMoves(p.fen, p.moves)) {
      invalid++
      return
    }
    const rid = Number(
      insert.run(p.id, p.fen, p.moves, p.rating, p.rd, p.pop, p.plays, p.themes.join(' '), p.openings).lastInsertRowid
    )
    for (const t of p.themes) if (t) insPT.run(getTag('theme', t), p.rating, rid)
    const family = p.openings.split(' ')[0]
    if (family) insPT.run(getTag('opening', family), p.rating, rid)
    picked++
    pickedPerBucket[b]++
  })
  db.exec('COMMIT')
  console.log(`Seçilen ${picked} bulmaca, geçersiz atılan ${invalid}  (${((Date.now() - t0) / 1000).toFixed(0)} sn)`)

  db.exec('BEGIN')
  db.exec('UPDATE tags SET count = (SELECT COUNT(*) FROM puzzle_tags pt WHERE pt.tag_id = tags.id)')
  const info = db.prepare('INSERT INTO info(key, value) VALUES (?, ?)')
  info.run('version', String(PUZZLE_DB_VERSION))
  info.run('source', 'Lichess puzzle database (https://database.lichess.org/#puzzles), CC0 1.0')
  info.run('built_at', new Date().toISOString())
  info.run('count', String(picked))
  info.run(
    'criteria',
    JSON.stringify({ TARGET, MIN_POP, MIN_PLAYS, MAX_RD, THEME_FLOOR, buckets: `${MIN_BUCKET * 100}-${MAX_BUCKET * 100}+` })
  )
  db.exec('COMMIT')
  db.exec('ANALYZE')
  db.pragma('journal_mode = DELETE')
  db.exec('VACUUM')
  db.close()

  const size = statSync(OUT).size / 1e6
  console.log('Kova dağılımı (puan: sayı):')
  console.log(
    pickedPerBucket.map((n, i) => `${(i + MIN_BUCKET) * 100}${i + MIN_BUCKET === MAX_BUCKET ? '+' : ''}: ${n}`).join('  ')
  )
  console.log(`Yazıldı: ${OUT}  (${size.toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} sn)`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
