import { create } from 'zustand'
import { api } from '@/lib/api'

/** Odak modu: sol menü gizlenir (kalıcı değil, uygulama açıkken geçerli). */
export const useFocus = create<{ on: boolean; set(on: boolean): void }>((set) => ({
  on: false,
  set: (on) => set({ on })
}))

export const toolKey = (id: string): string => `tool:${id}`

/** Araç rekoru: yalnızca daha iyiyse yazar; yeni rekorsa true döner. Her oturum etkinlik günlüğüne işlenir. */
export async function saveToolScore(id: string, score: number): Promise<{ best: number; record: boolean }> {
  const prev = (await api().store.get<{ best: number }>(toolKey(id)))?.best ?? 0
  const record = score > prev
  if (record) await api().store.set(toolKey(id), { best: score, at: Date.now() })
  await api().activity.add('tool', id, score)
  return { best: Math.max(prev, score), record: record && score > 0 }
}

export async function loadToolBest(id: string): Promise<number> {
  return (await api().store.get<{ best: number }>(toolKey(id)))?.best ?? 0
}
