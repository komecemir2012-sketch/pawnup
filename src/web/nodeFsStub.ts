/**
 * Tarayıcıda `node:fs` yok. Web sürümü `src/main/puzzleDb.ts`'yi içe aktarır ama yalnızca
 * `createPuzzleSource`'u kullanır; `openPuzzleSource` (dosya yolu) çağrılmaz. Geliştirme sunucusunda
 * adlandırılmış içe aktarma hata vermesin diye boş karşılıklar.
 */
export const existsSync = (): boolean => false
export const readFileSync = (): never => {
  throw new Error('web sürümünde dosya sistemi yok')
}
export default { existsSync, readFileSync }
