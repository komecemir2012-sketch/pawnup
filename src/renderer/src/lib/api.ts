import type { HamleApi } from '@shared/api'

/** Preload'ın açtığı güvenli API. */
export const api = (): HamleApi => window.hamle
