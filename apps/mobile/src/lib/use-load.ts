import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { OfflineError } from './requests'

export interface Loaded<T> {
  /** Stays available while refreshing, and if a refresh fails. */
  data?: T
  problem?: 'offline' | 'failed'
  busy: boolean
  refresh: () => Promise<void>
}

function useLoader<T>(load: () => Promise<T>): Loaded<T> {
  const [state, setState] = useState<Omit<Loaded<T>, 'refresh'>>({ busy: true })
  // Only the newest request may change the screen.
  const newest = useRef(0)

  const refresh = useCallback(async () => {
    const request = ++newest.current
    setState((current) => ({ ...current, busy: true }))
    try {
      const data = await load()
      if (request === newest.current) setState({ data, busy: false })
    } catch (error) {
      if (request !== newest.current) return
      const problem = error instanceof OfflineError ? 'offline' : 'failed'
      setState((current) => ({ data: current.data, problem, busy: false }))
    }
  }, [load])

  return { ...state, refresh }
}

/** Loads now, and again each time the app comes back to the front. */
function loadWhileOpen(refresh: () => Promise<void>) {
  void refresh()
  const listener = AppState.addEventListener('change', (state) => {
    if (state === 'active') void refresh()
  })
  return () => listener.remove()
}

/**
 * Loads data when its screen opens, is returned to, or the app comes back to
 * the front, so each partner sees what the other changed.
 * Wrap `load` in useCallback, because a new function loads again.
 */
export function useLoad<T>(load: () => Promise<T>): Loaded<T> {
  const loaded = useLoader(load)
  const { refresh } = loaded
  useFocusEffect(useCallback(() => loadWhileOpen(refresh), [refresh]))
  return loaded
}

/** The same for a layout, which gets no focus until it shows its screens. */
export function useLayoutLoad<T>(load: () => Promise<T>): Loaded<T> {
  const loaded = useLoader(load)
  const { refresh } = loaded
  useEffect(() => loadWhileOpen(refresh), [refresh])
  return loaded
}
