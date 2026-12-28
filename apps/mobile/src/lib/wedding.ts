import { createContext, use } from 'react'
import type { Wedding } from './data'

export const WeddingContext = createContext<{ wedding: Wedding; refresh: () => Promise<void> } | null>(null)

/** The wedding being planned. Only for screens inside the (wedding) folder. */
export function useWedding() {
  const value = use(WeddingContext)
  if (!value) throw new Error('This screen is outside a wedding')
  return value
}
