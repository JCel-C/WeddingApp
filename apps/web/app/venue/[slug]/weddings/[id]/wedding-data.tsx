'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button, ErrorText, Field, PlainButton } from '../../../../ui'
import { send } from '../../save'

/** Taking a copy of a wedding's data, and deleting it for good. */
export function WeddingData({ url, coupleNames, home }: { url: string; coupleNames: string; home: string }) {
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function download() {
    setBusy(true)
    const reply = await send('POST', `${url}/export`)
    setBusy(false)
    if (!reply.ok) return setError(reply.error)
    setError(undefined)
    // `ok` is ours, and not part of the data.
    const text = JSON.stringify({ ...reply, ok: undefined }, null, 2)
    const file = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = file
    link.download = 'wedding-data.json'
    link.click()
    URL.revokeObjectURL(file)
  }

  async function remove() {
    setBusy(true)
    const reply = await send('DELETE', url, { coupleNames: typed })
    setBusy(false)
    if (!reply.ok) return setError(reply.error)
    router.push(home)
    router.refresh()
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p>
        The download holds guests’ names, dietary needs and allergies, and what the couple owes and paid, so keep it somewhere private and delete it when
        you’re done.
      </p>
      <PlainButton disabled={busy} onClick={() => void download()}>
        Download the data
      </PlainButton>
      {deleting ? (
        <form
          className="flex w-full max-w-md flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            void remove()
          }}
        >
          <p>
            This deletes the guests, their answers, the room plan, costs, payments and every submitted version, and the couple can no
            longer sign in. Guest links stop working. <strong>It can’t be undone.</strong>
          </p>
          <Field
            label={`Type “${coupleNames}” to confirm`}
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy}>Delete for good</Button>
            <PlainButton onClick={() => setDeleting(false)}>Keep the wedding</PlainButton>
          </div>
        </form>
      ) : (
        <PlainButton onClick={() => setDeleting(true)}>Delete this wedding</PlainButton>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
