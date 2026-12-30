'use client'

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'

/** As long as the doors take to open in globals.css, and a little more. */
const openingTime = 2300

/** Until the page is loaded again. Someone who comes back from the privacy notice is still inside. */
let opened = false

/**
 * Two doors in front of the invitation, which open with a tap. The invitation is
 * always in the page behind them. Before the page is ready, or if its script never
 * loads, "Open invitation" is a plain link that takes the doors away.
 * People who ask for less movement never get the doors: see globals.css.
 */
export function Doors({ left, right, children }: { left: ReactNode; right: ReactNode; children: ReactNode }) {
  const [state, setState] = useState<'closed' | 'opening' | 'open'>(opened ? 'open' : 'closed')
  const doors = useRef<HTMLDivElement>(null)
  const inside = useRef<HTMLDivElement>(null)

  // While the doors are closed, the keyboard and screen readers can't get behind them.
  useEffect(() => {
    const isShut = state === 'closed' && doors.current !== null && getComputedStyle(doors.current).display !== 'none'
    if (inside.current) inside.current.inert = isShut
    document.documentElement.style.overflow = isShut ? 'hidden' : ''
    if (state !== 'opening') return
    inside.current?.focus({ preventScroll: true })
    const timer = setTimeout(() => setState('open'), openingTime)
    return () => clearTimeout(timer)
  }, [state])

  function open(event: MouseEvent) {
    event.preventDefault()
    window.scrollTo(0, 0)
    opened = true
    setState('opening')
  }

  return (
    <div data-doors={state}>
      {state !== 'open' && (
        <div ref={doors} className="doors fixed inset-0 z-10 overflow-hidden">
          <div aria-hidden className="door door-left">
            {left}
          </div>
          <div aria-hidden className="door door-right">
            {right}
          </div>
          <a
            href="#invitation"
            onClick={open}
            className="door-handle absolute inset-x-0 top-[76%] mx-auto flex min-h-12 w-fit items-center rounded-full border border-primary-text bg-surface px-8 text-primary-text focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-on-primary"
          >
            Open invitation
          </a>
        </div>
      )}
      <div ref={inside} id="invitation" tabIndex={-1} className="outline-none">
        {children}
      </div>
    </div>
  )
}
