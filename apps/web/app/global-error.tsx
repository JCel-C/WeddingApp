'use client'

import { useEffect } from 'react'
import './globals.css'

/** Shown when a page fails. Uses no brand, because loading it may be what failed. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    // The server has already reported its own errors, which arrive here with a digest.
    if (!error.digest) window.reportError(error)
  }, [error])

  return (
    <html lang="en">
      <body className="bg-white text-black">
        <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
          <title>Something went wrong</title>
          <h1 className="text-3xl font-semibold">Something went wrong</h1>
          <p>Please try again in a moment. Nothing you had already saved is lost.</p>
          <button className="self-start rounded-lg border px-4 py-3" onClick={() => window.location.reload()}>
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
