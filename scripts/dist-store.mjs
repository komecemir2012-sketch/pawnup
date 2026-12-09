// Microsoft Store paketi (MSIX/AppX) üretir: dist/PawnUp-Store-<sürüm>.appx
// electron-builder'ın indirdiği makeappx bazı Windows sürümlerinde "yan yana yapılandırma" hatasıyla
// açılmıyor; kurulu bir Windows SDK varsa onun araçları kullanılır (ELECTRON_BUILDER_WINDOWS_KITS_PATH).
// Ek argümanlar electron-builder'a geçer.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const env = { ...process.env }
if (process.platform === 'win32' && !env.ELECTRON_BUILDER_WINDOWS_KITS_PATH) {
  const base = join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Windows Kits', '10', 'bin')
  if (existsSync(base)) {
    const versions = readdirSync(base)
      .filter((v) => /^10\.\d+\.\d+\.\d+$/.test(v) && existsSync(join(base, v, 'x64', 'makeappx.exe')))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    const latest = versions.at(-1)
    if (latest) {
      env.ELECTRON_BUILDER_WINDOWS_KITS_PATH = join(base, latest, 'x64')
      console.log(`Windows SDK araçları: ${env.ELECTRON_BUILDER_WINDOWS_KITS_PATH}`)
    }
  }
}

const args = ['electron-builder', '--win', 'appx', '--x64', '--publish', 'never', ...process.argv.slice(2)]
const r = spawnSync('npx', args, { stdio: 'inherit', env, shell: true })
process.exit(r.status ?? 1)
