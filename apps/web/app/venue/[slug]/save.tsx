'use client'

import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import type { z } from 'zod'
import { Button, ErrorText, PlainButton } from '../../ui'

interface Confirm {
  guests: number
  weddings: number
}
type Reply = { ok: true; id?: string; path?: string } | { ok: false; error: string; confirm?: Confirm }

export async function send(method: string, url: string, body?: object): Promise<Reply> {
  try {
    const response = await fetch(url, {
      method,
      ...(body instanceof FormData
        ? { body }
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }),
    })
    const reply = (await response.json()) as { error: string; confirm?: Confirm; id?: string; path?: string }
    return response.ok ? { ok: true, ...reply } : { ok: false, ...reply }
  } catch {
    return { ok: false, error: 'There’s no connection. Check it and try again.' }
  }
}

interface SaveFormProps<T extends z.ZodType> {
  /** Where the record lives. Without an ID, saving creates a new one. */
  url: string
  id?: string
  version?: number
  schema: T
  /** Reads the form as it is now. The schema then checks it. */
  read: () => unknown
  /** Where to go afterwards. Stays on the page if left out. */
  then?: (id: string) => string
  confirmText?: (confirm: Confirm) => string
  /** Replaces the usual request, for a record that has no ID. */
  request?: (data: z.infer<T>) => Promise<Reply>
  children: ReactNode
}

const people = (count: number) => (count === 1 ? '1 guest has' : `${count} guests have`)

/** Checks a form, saves it, and asks first if that affects choices already made. */
export function SaveForm<T extends z.ZodType>(props: SaveFormProps<T>) {
  const { url, id, version, schema, read, then, children } = props
  const router = useRouter()
  const [error, setError] = useState<string>()
  const [confirm, setConfirm] = useState<Confirm>()
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')

  async function save(confirmedGuests?: number) {
    setConfirm(undefined)
    setError(undefined)
    setStatus('idle')
    const parsed = schema.safeParse(read())
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Some details are not valid.')

    setStatus('saving')
    const body = { version, confirmedGuests, data: parsed.data }
    const reply = props.request
      ? await props.request(parsed.data)
      : await send(id ? 'PUT' : 'POST', id ? `${url}/${id}` : url, body)
    if (reply.ok) {
      setStatus('saved')
      if (then) router.push(then(reply.id ?? id!))
      router.refresh()
      return
    }
    setStatus('idle')
    if (reply.confirm) setConfirm(reply.confirm)
    else setError(reply.error)
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      {children}
      {error && <ErrorText>{error}</ErrorText>}
      {confirm ? (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-error p-4">
          <p>
            {props.confirmText?.(confirm)} {people(confirm.guests)} already chosen from what you’re removing. Their
            choices will be cleared, and they’ll need to choose again.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => void save(confirm.guests)}>
              Save anyway
            </Button>
            <PlainButton onClick={() => setConfirm(undefined)}>Go back</PlainButton>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <Button disabled={status === 'saving'}>{status === 'saving' ? 'Saving…' : 'Save'}</Button>
          <span role="status">{status === 'saved' && 'Saved'}</span>
        </div>
      )}
    </form>
  )
}

/** Asks once more before it deletes, cancels or removes something. */
export function DeleteButton({ url, label, then }: { url: string; label: string; then?: string }) {
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string>()

  async function remove() {
    const reply = await send('DELETE', url)
    setAsking(false)
    if (!reply.ok) return setError(reply.error)
    if (then) router.push(then)
    router.refresh()
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {asking ? (
        <>
          <PlainButton onClick={() => void remove()}>Yes, {label.toLowerCase()}</PlainButton>
          <PlainButton onClick={() => setAsking(false)}>Keep</PlainButton>
        </>
      ) : (
        <PlainButton onClick={() => setAsking(true)}>{label}</PlainButton>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
