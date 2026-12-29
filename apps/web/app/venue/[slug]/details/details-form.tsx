'use client'

import { venueDetailsSchema, type VenueDetails } from '@repo/core'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button, ErrorText, Field, TextArea } from '../../../ui'
import { SaveForm, send } from '../save'

export function DetailsForm({ url, version, saved }: { url: string; version: number; saved: VenueDetails }) {
  const [details, setDetails] = useState(saved)
  const field = (name: keyof VenueDetails) => ({
    value: details[name],
    onChange: (event: { target: { value: string } }) => setDetails((all) => ({ ...all, [name]: event.target.value })),
  })
  return (
    <SaveForm
      url={url}
      schema={venueDetailsSchema}
      read={() => details}
      request={(data) => send('PUT', url, { version, data })}
    >
      <TextArea label="About the venue" hint="What makes it special, in a few sentences." rows={5} {...field('about')} />
      <TextArea
        label="Address"
        hint="Guests can open it in their maps app. If a couple writes another address on their invitation, guests see that one first."
        rows={3}
        {...field('address')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" type="tel" {...field('phone')} />
        <Field label="Email" type="email" {...field('email')} />
      </div>
      <Field label="Website" inputMode="url" placeholder="www.venue.example" {...field('website')} />
      <TextArea label="Parking and directions" {...field('parking')} />
      <TextArea label="Accessibility" hint="Such as steps, ramps, parking close by and toilets." {...field('accessibility')} />
      <TextArea label="Places to stay" {...field('stay')} />
      <TextArea label="House rules" hint="Such as confetti, candles, pets and when the music ends." {...field('rules')} />
    </SaveForm>
  )
}

export function PublishButton({ url, version }: { url: string; version: number }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setError(undefined)
          const reply = await send('POST', `${url}/publish`, { version })
          setBusy(false)
          if (reply.ok) router.refresh()
          else setError(reply.error)
        }}
      >
        {busy ? 'Publishing…' : 'Publish'}
      </Button>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
