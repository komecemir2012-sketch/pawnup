import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * PawnUp web sürümü (tarayıcı). Aynı arayüz kodu (src/renderer/src) + tarayıcı içi veri katmanı (src/web).
 *   npm run build:web   → out/web   (pawnup.net/play altına konacak statik dosyalar)
 *   npm run dev:web     → http://localhost:5174
 * `better-sqlite3` sql.js uyarlayıcısına (src/web/sqlite.ts) yönlenir; masaüstünün veri kodu değişmeden çalışır.
 */
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
const shared = resolve('src/shared')
const webPublic = resolve('src/web/public')

/** İki statik klasör: motor (src/renderer/public, masaüstüyle ortak) + web'e özel (bulmaca verisi, simge). */
function webPublicDir(): Plugin {
  const files = (dir: string, base = ''): string[] =>
    readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f), `${base}${f}/`) : [`${base}${f}`]))
  return {
    name: 'pawnup-web-public',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\/+/, '')
        const file = join(webPublic, path)
        if (path && file.startsWith(webPublic) && statSync(file, { throwIfNoEntry: false })?.isFile()) {
          res.end(readFileSync(file))
          return
        }
        next()
      })
    },
    generateBundle() {
      for (const f of files(webPublic)) {
        // service worker: her derlemede yeni önbellek adı (eski dosyalar telefonda kalmasın)
        const source =
          f === 'sw.js'
            ? readFileSync(join(webPublic, f), 'utf8').replace('__PAWNUP_VERSION__', `${pkg.version}-${Date.now().toString(36)}`)
            : readFileSync(join(webPublic, f))
        this.emitFile({ type: 'asset', fileName: f, source })
      }
    }
  }
}

export default defineConfig({
  root: 'src/web',
  base: './',
  publicDir: resolve('src/renderer/public'),
  resolve: {
    alias: [
      { find: '@shared', replacement: shared },
      { find: '@', replacement: resolve('src/renderer/src') },
      { find: /^better-sqlite3$/, replacement: resolve('src/web/sqlite.ts') },
      { find: /^node:fs$/, replacement: resolve('src/web/nodeFsStub.ts') }
    ]
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // 'site' = yayın (her bölüm açık, tek gizli profil, giriş ekranı), 'full' = testler (yerel profiller de var),
    // 'locked' = eski "yalnızca oyun" sürümü (PAWNUP_WEB_MODE=locked; 2026-12-14'ten beri yayında değil)
    __PAWNUP_WEB_MODE__: JSON.stringify(
      process.env.PAWNUP_WEB_FULL === '1' ? 'full' : process.env.PAWNUP_WEB_MODE === 'locked' ? 'locked' : 'site'
    ),
    'process.env': JSON.stringify({
      NODE_ENV: process.env.NODE_ENV ?? 'production',
      PAWNUP_SUPABASE_URL: process.env.PAWNUP_SUPABASE_URL ?? '',
      PAWNUP_SUPABASE_KEY: process.env.PAWNUP_SUPABASE_KEY ?? ''
    })
  },
  plugins: [react(), webPublicDir()],
  server: { port: 5174 },
  build: {
    outDir: resolve('out/web'),
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 4000
  }
})
