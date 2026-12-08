// Stockfish WASM motorunu npm paketinden renderer'ın statik klasörüne kopyalar.
// Uygulama motoru buradan yükler; çalışma zamanında hiçbir şey indirilmez.
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'node_modules', 'stockfish', 'bin')
const outDir = join(root, 'src', 'renderer', 'public', 'engine')
const licenseOut = join(root, 'LICENSES')

// "lite-single": tek iş parçacıklı, küçük NNUE ağı (~1.8 MB). Özel başlık (COOP/COEP) gerektirmez.
const FILES = ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']

if (!existsSync(srcDir)) {
  console.error('[copy-engine] node_modules/stockfish bulunamadı. Önce `npm install` çalıştırın.')
  process.exit(1)
}
mkdirSync(outDir, { recursive: true })
mkdirSync(licenseOut, { recursive: true })
for (const f of FILES) {
  copyFileSync(join(srcDir, f), join(outDir, f))
  console.log(`[copy-engine] ${f} (${(statSync(join(outDir, f)).size / 1024).toFixed(0)} KB)`)
}
copyFileSync(join(root, 'node_modules', 'stockfish', 'Copying.txt'), join(licenseOut, 'Stockfish-GPL-3.0.txt'))
