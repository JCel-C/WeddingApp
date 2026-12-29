import { importSchema, invitedToLabels, joinNames, parseGuestList, repeatedNames, type InvitedTo } from '@repo/core'
import { useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { StyleSheet } from 'react-native'
import { readHouseholds } from '../../lib/data'
import { callApi } from '../../lib/requests'
import { ageLabels } from '../../rsvp'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { Button, Card, Choice, ErrorText, Field, Heading, Page, StaleNotice, Txt, Waiting } from '../../ui'

/** Nothing is saved until the couple has seen how their list was read. */
export default function ImportScreen() {
  const router = useRouter()
  const { id } = useWedding().wedding
  // The guests already added, to point out names that would appear twice.
  const loaded = useLoad(useCallback(() => readHouseholds(id), [id]))
  const [text, setText] = useState('')
  const [invitedTo, setInvitedTo] = useState<InvitedTo>('both')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  if (!loaded.data) return <Waiting loaded={loaded} what="your guests" />

  const households = parseGuestList(text).map((household) => ({ ...household, invitedTo }))
  const total = households.reduce((sum, household) => sum + household.guests.length, 0)
  const existing = loaded.data.flatMap((household) => household.guests.map((guest) => guest.name))
  const repeated = repeatedNames(households, existing)

  function check() {
    const parsed = importSchema.safeParse({ households })
    setError(parsed.success ? undefined : parsed.error.issues[0]?.message)
    setChecking(parsed.success)
  }

  async function add() {
    setBusy(true)
    setError(undefined)
    const result = await callApi('POST', `/weddings/${id}/households/import`, { households })
    if (result.ok) return router.dismissTo('/guests')
    setError(result.message)
    // If the answer got lost on the way back, this shows the guests as repeated.
    await loaded.refresh()
    setBusy(false)
  }

  if (!checking) {
    return (
      <Page>
        <StaleNotice loaded={loaded} />
        <Txt>
          Put each household on its own line, with commas between people. Add “(child)” after a child’s name, or “+1” for
          a guest whose name you don’t know yet.
        </Txt>
        <Field
          label="Guest list"
          placeholder={'Anna Botha, Johan Botha, Mia Botha (child)\nSam Dlamini +1'}
          value={text}
          onChangeText={setText}
          multiline
          autoCorrect={false}
          textAlignVertical="top"
          style={styles.list}
        />
        {error && <ErrorText>{error}</ErrorText>}
        <Button label="Check the list" onPress={check} />
      </Page>
    )
  }

  const addLabel = total === 1 ? 'Add 1 guest' : `Add ${total} guests`
  return (
    <Page>
      <Heading>
        {total === 1 ? '1 guest' : `${total} guests`} in{' '}
        {households.length === 1 ? '1 household' : `${households.length} households`}
      </Heading>
      <Txt>Check that people who should get one invitation are together.</Txt>
      {repeated.length > 0 && (
        <Card>
          <Txt accessibilityRole="alert">These names would be on your list more than once: {joinNames(repeated)}.</Txt>
        </Card>
      )}
      <Choice title="Invite them all to" label="Invite them all to" options={invitedToLabels} value={invitedTo} onChange={setInvitedTo} />
      {error && <ErrorText>{error}</ErrorText>}
      <Button label={addLabel} onPress={add} busy={busy} />
      <Button label="Change the list" onPress={() => setChecking(false)} quiet />
      <Card>
        {households.map((household, index) => (
          <Txt key={index}>
            {index + 1}.{' '}
            {household.guests
              .map(({ name, ageGroup }) => (ageGroup === 'child' ? `${name} (${ageLabels.child.toLowerCase()})` : name))
              .join(', ')}
          </Txt>
        ))}
      </Card>
    </Page>
  )
}

const styles = StyleSheet.create({ list: { minHeight: 220 } })
