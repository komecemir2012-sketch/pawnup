/// <reference types="vite/client" />
import type { HamleApi } from '@shared/api'

declare global {
  interface Window {
    hamle: HamleApi
  }
}

export {}
