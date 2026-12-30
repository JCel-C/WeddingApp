'use client'

import { useEffect, useState } from 'react'
import type { VenueBrand } from '../../../branded'

/** The real invitation page in a frame the size of a phone, so it always matches what guests get. */
export function InvitationPreview({ slug, look }: { slug: string; look: VenueBrand }) {
  const { name, primaryColour, accentColour, font, welcomeText, coverPath, logoPath, ceremonyPath, receptionPath } = look
  const page = `/invitation-preview/${slug}?${new URLSearchParams({ name, primaryColour, accentColour, font, welcomeText })}`
  // The page reads the photos itself. This only loads it again when one changes.
  const next = `${page}&photos=${[coverPath, logoPath, ceremonyPath, receptionPath].map((path) => path?.slice(-12) ?? '').join()}`
  const [shown, setShown] = useState(next)
  // Waits for a pause in typing.
  useEffect(() => {
    const timer = setTimeout(() => setShown(next), 700)
    return () => clearTimeout(timer)
  }, [next])

  return (
    <>
      <p className="text-sm text-muted">An example with invented names, in the look above. Scroll in it to see every part.</p>
      <iframe
        title="Example invitation"
        src={shown}
        loading="lazy"
        className="mx-auto h-160 w-full max-w-94 rounded-3xl border border-line shadow-card"
      />
      <a className="self-center py-2 underline" href={`${page}&doors=1`} target="_blank" rel="noreferrer">
        Open it with its doors
      </a>
    </>
  )
}
