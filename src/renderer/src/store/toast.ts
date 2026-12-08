import { create } from 'zustand'

export interface Toast {
  id: number
  text: string
  kind: 'info' | 'success' | 'error'
}

interface ToastStore {
  toasts: Toast[]
  push(text: string, kind?: Toast['kind'], ms?: number): void
  dismiss(id: number): void
}

let nextId = 1

export const useToasts = create<ToastStore>((set, get) => ({
  toasts: [],
  push(text, kind = 'info', ms = 3500) {
    const id = nextId++
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }))
    setTimeout(() => get().dismiss(id), ms)
  },
  dismiss(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
  }
}))

export const toast = (text: string, kind?: Toast['kind'], ms?: number): void => useToasts.getState().push(text, kind, ms)
