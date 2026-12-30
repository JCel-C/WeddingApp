import {
  dietaryNeedLabels,
  formatMoment,
  formatPlainDate,
  householdSchema,
  invitedToLabels,
  joinNames,
  noAnswers,
  occasion,
  type AgeGroup,
  type Answers,
  type InvitedTo,
} from '@repo/core'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Share } from 'react-native'
import { offeredCourses, readHousehold, readMenu } from '../../../lib/data'
import { callApi } from '../../../lib/requests'
import { apiUrl } from '../../../lib/supabase'
import { useLoad } from '../../../lib/use-load'
import { useWedding } from '../../../lib/wedding'
import { ageLabels, rsvpLabels } from '../../../rsvp'
import { Button, Card, Choice, Choices, Confirm, ErrorText, Field, Heading, Page, Txt, Waiting } from '../../../ui'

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

interface GuestDraft extends Answers {
  key: number
  id?: string
  name: string
  ageGroup: AgeGroup
}
const newGuest = (key: number): GuestDraft => ({ key, name: '', ageGroup: 'adult', ...noAnswers })

function HouseholdForm({ existing }: { existing?: Existing }) {
  const router = useRouter()
  const { id: weddingId, menuId } = useWedding().wedding
  const menu = useLoad(useCallback(() => readMenu({ id: weddingId, menuId }), [weddingId, menuId]))
  const courses = menu.data && offeredCourses(menu.data)
  const [start] = useState(existing)
  const [name, setName] = useState(start?.name ?? '')
  const [invitedTo, setInvitedTo] = useState<InvitedTo>(start?.invitedTo ?? 'both')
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
    // Leaves out any dish that has been withdrawn. Without the menu, the server checks.
    const answered = guests.map((guest) => ({
      ...guest,
      meals: Object.fromEntries(
        Object.entries(guest.meals).filter(
          ([course, dish]) => !courses || courses.some(({ id, dishes }) => id === course && dishes.some((d) => d.id === dish)),
        ),
      ),
    }))
    const parsed = householdSchema.safeParse({ name: name.trim() || suggestedName, invitedTo, guests: answered })
    if (!parsed.success) {
      // Point at the missing guest name, rather than the household name made from it.
      const issue = parsed.error.issues.find(({ path }) => path[0] === 'guests') ?? parsed.error.issues[0]
      return setError(issue?.message)
    }
    setBusy('save')
    setError(undefined)
    const path = `/weddings/${weddingId}/households`
    const result = start
      ? await callApi('PUT', `${path}/${start.id}`, { version: start.version, data: parsed.data })
      : await callApi('POST', path, { data: parsed.data })
    if (result.ok) return router.dismissTo('/guests')
    setError(result.message)
    setBusy(undefined)
  }

  async function remove() {
    if (!start) return
    setBusy('delete')
    setError(undefined)
    const result = await callApi('DELETE', `/weddings/${weddingId}/households/${start.id}`)
    if (result.ok) return router.dismissTo('/guests')
    setError(result.message)
    setBusy(undefined)
    setDeleting(false)
  }

  return (
    <Page>
      {start && <Invitation household={start} weddingId={weddingId} />}
      <Card>
        <Choice title="Invited to" label="Invited to" options={invitedToLabels} value={invitedTo} onChange={setInvitedTo} />
        {invitedTo === 'ceremony' && <Txt size={14}>They reply yes or no, and don’t need a meal or a seat.</Txt>}
        {invitedTo === 'reception' && (
          <Txt size={14}>Their invitation leaves out the ceremony. Add the reception’s time under Invitation.</Txt>
        )}
        {invitedTo === 'ceremony' && start?.invitedTo !== 'ceremony' && start?.guests.some(({ rsvp }) => rsvp === 'attending') && (
          <Txt size={14}>Saving this clears their meal choices, dietary details and seats.</Txt>
        )}
      </Card>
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
          {start?.guests.find(({ id }) => id === guest.id)?.rsvp === 'attending' && guest.rsvp !== 'attending' && start.invitedTo !== 'ceremony' && (
            <Txt size={14}>Saving this clears their meal choices, dietary details and seat.</Txt>
          )}
          {guest.rsvp === 'attending' && invitedTo !== 'ceremony' && (
            <>
              {!courses && menu.problem && <ErrorText>The dishes couldn’t be loaded. You can still save the rest.</ErrorText>}
              {courses?.map((course) => (
                <Choice
                  key={course.id}
                  title={course.name}
                  label={`Guest ${index + 1} ${course.name}`}
                  options={Object.fromEntries(course.dishes.map((dish) => [dish.id, dish.name]))}
                  value={guest.meals[course.id]}
                  onChange={(dish) => change(guest.key, { meals: { ...guest.meals, [course.id]: dish } })}
                />
              ))}
              <Choices
                title="Dietary needs"
                label={`Guest ${index + 1} dietary needs`}
                options={dietaryNeedLabels}
                values={guest.dietaryTags}
                onChange={(dietaryTags) => change(guest.key, { dietaryTags })}
              />
              <Field
                label="Allergies"
                accessibilityLabel={`Guest ${index + 1} allergies`}
                hint="The kitchen sees this exactly as written."
                value={guest.allergyText}
                onChangeText={(allergyText) => change(guest.key, { allergyText })}
                multiline
                maxLength={500}
              />
            </>
          )}
          {guests.length > 1 && (
            <Button
              label={`Remove ${guest.name.trim() || `guest ${index + 1}`}`}
              onPress={() => setGuests((all) => all.filter(({ key }) => key !== guest.key))}
              removes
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
        hint="A short name for your own list."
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
          <Button label="Delete household" onPress={() => setDeleting(true)} removes />
        ))}
    </Page>
  )
}

/** The household's private link. The phone's share sheet sends it, or copies it. */
function Invitation({ household, weddingId }: { household: Existing; weddingId: string }) {
  const { wedding } = useWedding()
  const [busy, setBusy] = useState<'share' | 'cancel'>()
  const [asking, setAsking] = useState(false)
  const [cancelled, setCancelled] = useState(false)
  const [error, setError] = useState<string>()
  const path = `/weddings/${weddingId}/households/${household.id}/link`

  async function share() {
    setBusy('share')
    setError(undefined)
    const result = await callApi('GET', path)
    if (result.ok) {
      // The ceremony can be somewhere else, and the invitation says where.
      const where = `${formatPlainDate(wedding.date)}${household.invitedTo === 'ceremony' ? '' : ` at ${wedding.venueName}`}`
      const link = `${apiUrl}${String(result.data.path)}`
      // Closing the share sheet without sending is not a problem.
      await Share.share({
        message: `You’re invited to the ${occasion[household.invitedTo]} of ${wedding.coupleNames}, ${where}. Please reply here: ${link}`,
      }).catch(() => {})
      setCancelled(false)
    } else {
      setError(result.message)
    }
    setBusy(undefined)
  }

  async function cancel() {
    setBusy('cancel')
    setError(undefined)
    const result = await callApi('DELETE', path)
    if (result.ok) setCancelled(true)
    else setError(result.message)
    setAsking(false)
    setBusy(undefined)
  }

  return (
    <Card>
      <Heading>Invitation</Heading>
      <Txt>{household.repliedAt ? `Last replied ${formatMoment(household.repliedAt, wedding.timeZone)}.` : 'No reply through the link yet.'}</Txt>
      {cancelled && <Txt accessibilityRole="alert">The old link no longer works. Share the invitation again to send a new one.</Txt>}
      {error && <ErrorText>{error}</ErrorText>}
      <Button label="Share invitation" onPress={share} busy={busy === 'share'} />
      {asking ? (
        <Confirm
          message="Anyone who has the current link won’t be able to open it. Replies are kept."
          action="Yes, cancel the link"
          busy={busy === 'cancel'}
          onConfirm={cancel}
          onCancel={() => setAsking(false)}
        />
      ) : (
        <Button label="Cancel the link" onPress={() => setAsking(true)} removes />
      )}
    </Card>
  )
}
