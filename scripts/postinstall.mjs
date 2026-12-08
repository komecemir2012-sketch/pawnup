// npm install sonrası: motoru kopyala ve Electron ikilisinin indirildiğinden emin ol.
// (npm 11'in allowScripts özelliği bazı kurulum betiklerini atlayabiliyor.)
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

execFileSync(process.execPath, [join(root, 'scripts', 'copy-engine.mjs')], { stdio: 'inherit' })

const electronDir = join(root, 'node_modules', 'electron')
if (existsSync(electronDir) && !existsSync(join(electronDir, 'path.txt'))) {
  console.log('[postinstall] Electron ikilisi indiriliyor (yalnızca geliştirme sırasında)...')
  execFileSync(process.execPath, [join(electronDir, 'install.js')], { stdio: 'inherit', cwd: electronDir })
}
