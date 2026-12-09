import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import thirdParty from '../src/shared/data/thirdParty.json'

const root = join(__dirname, '..')
const ver = (name: string): string => JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')).version

// Lisans dökümü güncel mi? Değilse: npm run licenses
describe('üçüncü taraf lisansları', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const must = [...Object.keys(pkg.dependencies), 'react', 'react-dom', 'react-router-dom', 'zustand', 'chess.js', 'chessground', 'stockfish', 'electron']

  it('pakete giren her kök bileşen, kurulu sürümüyle listede', () => {
    for (const name of must) {
      const entry = thirdParty.packages.find((p) => p.name === name)
      expect(entry, name).toBeTruthy()
      expect(entry!.version, name).toBe(ver(name))
    }
  })

  it('her paketin lisans metni var ve lisans türü izinli', () => {
    for (const p of thirdParty.packages) {
      expect(p.text.length, p.name).toBeGreaterThan(200)
      expect(p.license, p.name).toMatch(/^(MIT|0BSD|ISC|BSD-2-Clause|BSD-3-Clause|Apache-2\.0|BlueOak-1\.0\.0|Python-2\.0|OFL-1\.1|GPL-3\.0(-or-later)?)$/)
    }
  })

  it('görsel/veri varlıklarının lisansı belirli', () => {
    for (const a of thirdParty.assets) expect(a.license, a.id).not.toMatch(/unknown|belirsiz/i)
  })
})
