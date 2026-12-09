import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

/** Oturum belirteçlerini diske şifreli yazar (Electron'da safeStorage = Windows DPAPI). */
export interface Cipher {
  available(): boolean
  encrypt(plain: string): Buffer
  decrypt(data: Buffer): string
}

/** Supabase auth `storage` arayüzü (getItem/setItem/removeItem). */
export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/**
 * Tek dosyada şifreli anahtar-değer deposu. Şifreleme yoksa yalnızca bellekte tutar
 * (belirteç düz metin olarak asla diske yazılmaz). Bozuk/okunamayan dosya yok sayılır.
 */
export function createEncryptedFileStorage(file: string, cipher: Cipher): KeyValueStorage {
  let data: Record<string, string> = {}
  const persist = cipher.available()
  if (persist && existsSync(file)) {
    try {
      const parsed: unknown = JSON.parse(cipher.decrypt(readFileSync(file)))
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) if (typeof v === 'string') data[k] = v
      }
    } catch {
      data = {}
    }
  }
  const flush = (): void => {
    if (!persist) return
    if (Object.keys(data).length === 0) rmSync(file, { force: true })
    else writeFileSync(file, cipher.encrypt(JSON.stringify(data)))
  }
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem(k, v) {
      data[k] = v
      flush()
    },
    removeItem(k) {
      if (!(k in data)) return
      delete data[k]
      flush()
    }
  }
}
