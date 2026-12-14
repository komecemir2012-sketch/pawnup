/** 1.4.0 uçtan uca: ana sayfada günlük görevler (masaüstü uygulaması, bulmaca veritabanı gerekmez) */
import { test, expect } from '@playwright/test'
import { launchApp } from './helpers'

test('günlük görevler: üç görev, bot oyunu oynanınca oyun görevi biter, rozetlerde görev rozetleri', async () => {
  const launched = await launchApp()
  const page = launched.page
  try {
    await page.getByTestId('nav-home').click()
    const quests = page.getByTestId('home-quests')
    await expect(quests.locator('li.quest')).toHaveCount(3)
    await expect(quests).toHaveAttribute('data-done', '0')
    await expect(quests.locator('li.quest').nth(1)).toHaveAttribute('data-done', '0')

    // bugün iki bot oyunu, biri galibiyet → oyun görevi (1 oyun / 2 oyun / 1 galibiyet) her durumda biter
    await page.evaluate(async () => {
      const h = (globalThis as any).hamle
      const base = {
        mode: 'bot', rated: true, white: 'Oyuncu', black: 'Bot', userColor: 'w', botId: 'b1', botElo: 900,
        timeControl: '5+0', startFen: null, termination: 'checkmate', plies: 40, eco: null, opening: null
      }
      await h.games.save({ ...base, result: '1-0', pgn: '1. e4 e5 1-0' })
      await h.games.save({ ...base, result: '0-1', pgn: '1. d4 d5 0-1' })
    })
    await page.getByTestId('nav-insights').click()
    await expect(page.getByTestId('ach-quests-1')).toHaveAttribute('data-earned', '0')
    await page.getByTestId('nav-home').click()
    await expect(quests.locator('li.quest').nth(1)).toHaveAttribute('data-done', '1')
    await expect(quests).toHaveAttribute('data-done', /[1-3]/)
    // bitmemiş görevin "Başla" düğmesi ilgili bölüme götürür
    await quests.locator('li.quest').first().getByRole('button').click()
    await expect(page).toHaveURL(/#\/puzzles/)
  } finally {
    await launched.close()
  }
})
