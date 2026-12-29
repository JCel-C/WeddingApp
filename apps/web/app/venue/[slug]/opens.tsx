'use client'

import { useState, type ReactNode } from 'react'
import { PlainButton } from '../../ui'

/** A button that opens a form, and closes it again once it has saved. */
export function Opens({ label, name, children }: { label: string; name: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <PlainButton aria-label={`${label}: ${name}`} onClick={() => setOpen(true)}>
        {label}
      </PlainButton>
    )
  }
  return (
    <section aria-label={`${label}: ${name}`} className="flex w-full flex-col items-stretch gap-3 rounded-lg border border-line p-4">
      <h3 className="font-semibold">{label}</h3>
      {children(() => setOpen(false))}
      <div>
        <PlainButton onClick={() => setOpen(false)}>Close</PlainButton>
      </div>
    </section>
  )
}
