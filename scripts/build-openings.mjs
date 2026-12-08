/**
 * Açılış adları veritabanı: Lichess "chess-openings" deposu (CC0 1.0).
 * https://github.com/lichess-org/chess-openings — a.tsv … e.tsv (eco, name, pgn)
 *
 * Çıktı: src/shared/data/openings.json  →  [eco, ad, uci hamleler, epd][]
 *   epd: son pozisyonun FEN'i (yarım hamle sayaçları olmadan) — hamle sırası farklı olsa da
 *   aynı pozisyona varan oyunlar (transpozisyon) aynı açılış adını alır.
 * Her satır chess.js ile doğrulanır; geçersiz satır varsa betik hata verir.
 *
 * Kullanım: node scripts/build-openings.mjs   (ham dosyalar resources/data/raw/openings/ altına iner)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Chess } from 'chess.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RAW = join(ROOT, 'resources', 'data', 'raw', 'openings')
const OUT = join(ROOT, 'src', 'shared', 'data', 'openings.json')
const BASE = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master/'

mkdirSync(RAW, { recursive: true })
mkdirSync(dirname(OUT), { recursive: true })

const epdOf = (fen) => fen.split(' ').slice(0, 4).join(' ')

const rows = []
for (const part of ['a', 'b', 'c', 'd', 'e']) {
  const file = join(RAW, `${part}.tsv`)
  if (!existsSync(file)) {
    console.log(`İndiriliyor: ${part}.tsv`)
    const res = await fetch(BASE + `${part}.tsv`)
    if (!res.ok) throw new Error(`${part}.tsv indirilemedi: ${res.status}`)
    writeFileSync(file, await res.text())
  }
  const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)
  for (const line of lines.slice(1)) {
    const [eco, name, pgn] = line.split('\t')
    const chess = new Chess()
    const uci = []
    for (const tok of pgn.split(/\s+/)) {
      if (/^\d+\.+$/.test(tok) || tok === '') continue
      const mv = chess.move(tok) // geçersizse fırlatır
      uci.push(mv.from + mv.to + (mv.promotion ?? ''))
    }
    rows.push([eco, name, uci.join(' '), epdOf(chess.fen())])
  }
}

rows.sort((a, b) => a[2].split(' ').length - b[2].split(' ').length || a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]))
writeFileSync(OUT, JSON.stringify(rows))
console.log(`${rows.length} açılış → ${OUT} (${(JSON.stringify(rows).length / 1024).toFixed(0)} KB)`)
