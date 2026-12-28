'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button, ErrorText, PlainButton } from '../../../../ui'
import { send } from '../../save'

export function ReopenButton({ url }: { url: string }) {
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function reopen() {
    setBusy(true)
    const reply = await send('POST', url)
    setBusy(false)
    setAsking(false)
    setError(reply.ok ? undefined : reply.error)
    router.refresh()
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {asking ? (
        <>
          <p>
            The couple can then change anything, and guests can change their reply until the last day to reply. This
            version stays as it is, and the couple submits a new one.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void reopen()}>
              Yes, reopen
            </Button>
            <PlainButton onClick={() => setAsking(false)}>Keep it closed</PlainButton>
          </div>
        </>
      ) : (
        <PlainButton onClick={() => setAsking(true)}>Reopen the wedding</PlainButton>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
