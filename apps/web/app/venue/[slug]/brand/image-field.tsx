'use client'

import { useState } from 'react'
import { maximumImageBytes } from '../../../../lib/images'
import { ErrorText, Field, PlainButton } from '../../../ui'
import { send } from '../save'

/** Saves a picture as soon as it is chosen. */
export function ImageField(props: {
  label: string
  url: string
  path: string | null
  onChange: (path: string | null) => void
}) {
  const [error, setError] = useState<string>()
  const [status, setStatus] = useState('')

  async function save(file: File | null) {
    setError(undefined)
    if (file && file.size > maximumImageBytes) return setError('Choose a picture smaller than 8 MB.')
    setStatus('Saving…')
    const body = new FormData()
    if (file) body.set('file', file)
    const reply = await (file ? send('PUT', props.url, body) : send('DELETE', props.url))
    setStatus(reply.ok ? 'Saved' : '')
    if (!reply.ok) return setError(reply.error)
    props.onChange(reply.path ?? null)
  }

  return (
    <div className="flex flex-col gap-2">
      <Field
        label={props.label}
        hint="JPEG, PNG or WebP, up to 8 MB. Saved as soon as you choose it."
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void save(file)
        }}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex items-center gap-3">
        {props.path && (
          <PlainButton onClick={() => void save(null)}>Remove {props.label.toLowerCase()}</PlainButton>
        )}
        <span role="status">{status}</span>
      </div>
    </div>
  )
}
