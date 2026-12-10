// Web sürümünü derler, out/web'i yerel bir sunucuda /play/ altında yayınlar ve aynı Playwright testlerini
// tarayıcıda çalıştırır (e2e/helpers.ts → launchWeb). Ek argümanlar Playwright'a geçer:
//   npm run test:e2e:web -- e2e/puzzles.spec.ts
import { spawnSync, spawn } from 'node:child_process'
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const OUT = join(ROOT, 'out/web')
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.gz': 'application/gzip', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json'
}
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'

if (!process.argv.includes('--no-build')) {
  // Testler bütün bölümleri dener: kilitsiz web derlemesi (yayın derlemesinde yalnızca oyun açık)
  const b = spawnSync(npx, ['vite', 'build', '-c', 'vite.web.config.ts'], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    // PAWNUP_WEB_FULL=0: yayındaki gibi kilitli derleme (e2e/social.spec.ts tadımlık bölümleri dener)
    env: { ...process.env, PAWNUP_WEB_FULL: process.env.PAWNUP_WEB_FULL ?? '1' }
  })
  if (b.status !== 0) process.exit(b.status ?? 1)
}

const server = createServer((req, res) => {
  let path = decodeURIComponent((req.url ?? '/').split('?')[0])
  if (!path.startsWith('/play/')) {
    res.writeHead(404).end()
    return
  }
  path = path.slice('/play/'.length) || 'index.html'
  const file = normalize(join(OUT, path))
  if (!file.startsWith(OUT) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/play/`
  console.log(`[e2e-web] ${url}`)
  const args = ['playwright', 'test', '--trace', 'off', ...process.argv.slice(2).filter((a) => a !== '--no-build')]
  const p = spawn(npx, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, PAWNUP_E2E_WEB: url }, shell: process.platform === 'win32' })
  p.on('exit', (code) => {
    server.close()
    process.exit(code ?? 1)
  })
})
