/** Çok küçük IndexedDB anahtar-değer deposu: profil veritabanlarının baytları burada durur. */
const DB_NAME = 'pawnup'
const STORE = 'files'

let dbp: Promise<IDBDatabase> | null = null
function open(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbp
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode)
    const req = fn(t.objectStore(STORE))
    t.oncomplete = () => resolve(req.result)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error)
  })
}

export const idb = {
  get: (key: string): Promise<Uint8Array | undefined> => tx('readonly', (s) => s.get(key) as IDBRequest<Uint8Array | undefined>),
  set: (key: string, value: Uint8Array | string): Promise<IDBValidKey> => tx('readwrite', (s) => s.put(value, key)),
  remove: (key: string): Promise<undefined> => tx('readwrite', (s) => s.delete(key)),
  keys: (): Promise<IDBValidKey[]> => tx('readonly', (s) => s.getAllKeys())
}

/** Tarayıcıdan verinin silinmemesini iste (destekleniyorsa; sessizce geçer). */
export function requestPersistence(): void {
  try {
    void navigator.storage?.persist?.()
  } catch {
    /* yoksay */
  }
}
