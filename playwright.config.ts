import { defineConfig } from '@playwright/test'

// Uçtan uca testler derlenmiş Electron uygulamasını (out/) açar.
// `npm run test:e2e` önce derler, sonra bu testleri çalıştırır.
export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  outputDir: './test-results'
})
