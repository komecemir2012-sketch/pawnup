import { cpSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/** Uygulamanın eski adıyla (Hamle) kullanılan veri klasörünün adı. */
export const LEGACY_DIR_NAME = 'Hamle'

/** Kullanıcı verisi sayılan girdiler: profiller ve (profillerden önceki sürümlerin) tek veritabanı. */
const DATA_ENTRIES = ['profiles.json', 'profiles', 'hamle.db', 'hamle.db-wal', 'hamle.db-shm', 'backups']

const hasData = (dir: string): boolean => existsSync(dir) && DATA_ENTRIES.some((e) => existsSync(join(dir, e)))

/**
 * Uygulama "Hamle"den "PawnUp"a yeniden adlandırıldığında Electron'un userData klasörü de değişir
 * (%APPDATA%\Hamle → %APPDATA%\PawnUp). Yeni klasörde veri yoksa ve eskisinde varsa kullanıcı verisini kopyalar.
 * Eski klasör silinmez (geri dönüş ve güvenlik için). Kopyalanan girdilerin listesini döndürür.
 */
export function migrateLegacyData(appDataDir: string, userDataDir: string): string[] {
  const legacy = join(appDataDir, LEGACY_DIR_NAME)
  if (legacy.toLowerCase() === userDataDir.toLowerCase()) return []
  if (!hasData(legacy) || hasData(userDataDir)) return []
  const copied: string[] = []
  for (const entry of readdirSync(legacy)) {
    if (!DATA_ENTRIES.includes(entry)) continue
    cpSync(join(legacy, entry), join(userDataDir, entry), { recursive: true, errorOnExist: false, force: false })
    copied.push(entry)
  }
  return copied
}
