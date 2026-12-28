'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Loads the page's data again every 10 seconds, while someone can see it. Forms keep what was typed. */
export function RefreshOften() {
  const router = useRouter()
  useEffect(() => {
    const refresh = () => document.visibilityState === 'visible' && router.refresh()
    const timer = setInterval(refresh, 10_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [router])
  return null
}
