import { householdSchema, joinNames, type AgeGroup, type Rsvp } from '@repo/core'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { readHousehold } from '../../../lib/data'
import { save } from '../../../lib/requests'
import { useLoad } from '../../../lib/use-load'
import { useWedding } from '../../../lib/wedding'
import { ageLabels, rsvpLabels } from '../../../rsvp'
import { Button, Card, Choice, Confirm, ErrorText, Field, Heading, Page, Txt, Waiting } from '../../../ui'

export default function HouseholdScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return id === 'new' ? <HouseholdForm /> : <ExistingHousehold id={id} />
}

type Existing = NonNullable<Awaited<ReturnType<typeof readHousehold>>>

function ExistingHousehold({ id }: { id: string }) {
  const weddingId = useWedding().wedding.id
  const router = useRouter()
  const loaded = useLoad(useCallback(() => readHousehold(weddingId, id), [weddingId, id]))
  if (loaded.data === undefined) return <Waiting loaded={loaded} what="this household" />
  if (loaded.data === null) {
    return (
      <Page>
        <Heading>No longer on your list</Heading>
        <Txt>This household has been removed.</Txt>
        <Button label="Back to guests" onPress={() => router.dismissTo('/guests')} />
      </Page>
    )
  }
  // The form keeps what it started with, so a refresh never replaces typing.
  return <HouseholdForm existing={loaded.data} />
}

interface GuestDraft {
  key: number
  id?: string
  name: string
  ageGroup: AgeGroup
  rsvp: Rsvp
}
const newGuest = (key: number): GuestDraft => ({ key, name: '', ageGroup: 'adult', rsvp: 'pending' })

function HouseholdForm({ existing }: { existing?: Existing }) {
  const router = useRouter()
  const weddingId = useWedding().wedding.id
  const [start] = useState(existing)
  const [name, setName] = useState(start?.name ?? '')
  const [guests, setGuests] = useState<GuestDraft[]>(
    () => start?.guests.map((guest, key) => ({ ...guest, key })) ?? [newGuest(0)],
  )
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState<'save' | 'delete'>()
  const [deleting, setDeleting] = useState(false)

  const suggestedName = joinNames(guests.map((guest) => guest.name.trim()).filter(Boolean))
  const change = (key: number, values: Partial<GuestDraft>) =>
    setGuests((all) => all.map((guest) => (guest.key === key ? { ...guest, ...values } : guest)))

  async function submit() {
    const parsed = householdSchema.safeParse({ name: name.trim() || suggestedName, guests })
    if (!parsed.success) {
      // Point at the missing guest name, rather than the household name made from it.
      const issue = parsed.error.issues.find(({ path }) => path[0] === 'guests') ?? parsed.error.issues[0]
      return setError(issue?.message)
    }
    setBusy('save')
    setError(undefined)
    const path = `/weddings/${weddingId}/households`
    const result = start
      ? await save('PUT', `${path}/${start.id}`, { version: start.version, data: parsed.data })
      : await save('POST', path, { data: parsed.data })
    if (result.ok) return router.dismissTo('/guests')
    setError(result.message)
    setBusy(undefined)
  }

  async function remove() {
    if (!start) return
    setBusy('delete')
    setError(undefined)
    const result = await save('DELETE', `/weddings/${weddingId}/households/${start.id}`)
    if (result.ok) return router.dismissTo('/guests')
    setError(result.message)
    setBusy(undefined)
    setDeleting(false)
  }

  return (
    <Page>
      {guests.map((guest, index) => (
        <Card key={guest.key}>
          <Field
            label={`Guest ${index + 1}`}
            value={guest.name}
            onChangeText={(value) => change(guest.key, { name: value })}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={100}
          />
          <Choice
            label={`Guest ${index + 1} age`}
            options={ageLabels}
            value={guest.ageGroup}
            onChange={(ageGroup) => change(guest.key, { ageGroup })}
          />
          <Choice
            label={`Guest ${index + 1} reply`}
            options={rsvpLabels}
            value={guest.rsvp}
            onChange={(rsvp) => change(guest.key, { rsvp })}
          />
          {start?.guests.find(({ id }) => id === guest.id)?.rsvp === 'attending' && guest.rsvp !== 'attending' && (
            <Txt size={14}>Saving this clears their meal choices and seat.</Txt>
          )}
          {guests.length > 1 && (
            <Button
              label={`Remove ${guest.name.trim() || `guest ${index + 1}`}`}
              onPress={() => setGuests((all) => all.filter(({ key }) => key !== guest.key))}
              quiet
            />
          )}
        </Card>
      ))}
      <Button
        label="Add another guest"
        onPress={() => setGuests((all) => [...all, newGuest(Math.max(...all.map(({ key }) => key)) + 1)])}
        quiet
      />
      <Field
        label="Household name"
        hint="Guests see this on their invitation."
        placeholder={suggestedName}
        value={name}
        onChangeText={setName}
        maxLength={200}
      />
      {error && <ErrorText>{error}</ErrorText>}
      <Button label="Save" onPress={submit} busy={busy === 'save'} />
      {start &&
        (deleting ? (
          <Confirm
            message={`This removes ${start.name}, with their replies and choices. It can’t be undone.`}
            action="Yes, delete household"
            busy={busy === 'delete'}
            onConfirm={remove}
            onCancel={() => setDeleting(false)}
          />
        ) : (
          <Button label="Delete household" onPress={() => setDeleting(true)} quiet />
        ))}
    </Page>
  )
}
