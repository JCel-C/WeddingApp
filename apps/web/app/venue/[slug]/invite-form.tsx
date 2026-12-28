'use client'

import { createInvitationSchema } from '@repo/core'
import { useRouter } from 'next/navigation'
import { useState, type SubmitEvent } from 'react'
import { Button, ErrorText, Field, Select } from '../../ui'
import { send } from './save'

type Target = { kind: 'couple'; weddingId: string } | { kind: 'venue'; venueId: string }

export function InviteForm({ target, hint }: { target: Target; hint?: string }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('staff')
  const [error, setError] = useState<string>()
  const [sentTo, setSentTo] = useState<string>()
  const [pending, setPending] = useState(false)

  async function invite(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setSentTo(undefined)
    setError(undefined)
    const parsed = createInvitationSchema.safeParse({ ...target, email, ...(target.kind === 'venue' && { role }) })
    if (!parsed.success) return setError('Enter a valid email address.')
    setPending(true)
    const reply = await send('POST', '/api/invitations', parsed.data)
    setPending(false)
    if (!reply.ok) return setError(reply.error)
    setSentTo(parsed.data.email)
    setEmail('')
    router.refresh()
  }

  return (
    <form noValidate onSubmit={invite} className="flex flex-col gap-3">
      <Field
        label="Email to invite"
        hint={hint}
        type="email"
        autoComplete="off"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      {target.kind === 'venue' && (
        <Select
          label="Role"
          hint="Staff can’t change the brand or the team."
          value={role}
          onChange={(event) => setRole(event.target.value)}
        >
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </Select>
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pending}>
          {pending ? 'Sending…' : target.kind === 'couple' ? 'Invite couple' : 'Send invitation'}
        </Button>
        <span role="status">{sentTo && `Invitation sent to ${sentTo}`}</span>
      </div>
    </form>
  )
}
