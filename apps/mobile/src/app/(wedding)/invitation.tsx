import { invitationCardSchema, invitedToLabels, parseTime, type InvitedTo } from '@repo/core'
import { useCallback, useState } from 'react'
import { Linking, StyleSheet, View } from 'react-native'
import { readInvitation } from '../../lib/data'
import { callApi } from '../../lib/requests'
import { apiUrl } from '../../lib/supabase'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { partLabels } from '../../rsvp'
import { Button, Card, Choice, ErrorText, Field, Heading, Page, Txt, Waiting } from '../../ui'

/** What the couple tells their guests on the invitation. */
export default function InvitationScreen() {
  const { id, venueId } = useWedding().wedding
  const loaded = useLoad(useCallback(() => readInvitation({ id, venueId }), [id, venueId]))
  if (!loaded.data) return <Waiting loaded={loaded} what="your invitation" />
  // The form keeps what it started with, so a refresh never replaces typing.
  return <InvitationForm start={loaded.data} weddingId={id} />
}

function InvitationForm({ start, weddingId }: { start: Awaited<ReturnType<typeof readInvitation>>; weddingId: string }) {
  const [version, setVersion] = useState(start.version)
  const [words, setWords] = useState({
    message: start.card.message,
    startTime: start.card.startTime ?? '',
    address: start.card.address,
    receptionTime: start.card.receptionTime ?? '',
    receptionAddress: start.card.receptionAddress,
    dressCode: start.card.dressCode,
    note: start.card.note,
  })
  const [programme, setProgramme] = useState(() => start.card.programme.map((line, key) => ({ ...line, key })))
  const [previewFor, setPreviewFor] = useState<InvitedTo>('both')
  const [busy, setBusy] = useState<'save' | 'preview'>()
  const [error, setError] = useState<string>()
  const [saved, setSaved] = useState(false)

  /** Anything typed means that "saved" is no longer true. */
  function changed() {
    setSaved(false)
    setError(undefined)
  }
  const write = (part: keyof typeof words) => (value: string) => {
    setWords((all) => ({ ...all, [part]: value }))
    changed()
  }
  function line(key: number, values: { time?: string; title?: string; part?: InvitedTo }) {
    setProgramme((all) => all.map((each) => (each.key === key ? { ...each, ...values } : each)))
    changed()
  }

  async function save() {
    setSaved(false)
    const parsed = invitationCardSchema.safeParse({
      ...words,
      startTime: readTime(words.startTime),
      receptionTime: readTime(words.receptionTime),
      programme: programme
        .filter(({ time, title }) => time.trim() !== '' || title.trim() !== '')
        .map(({ time, title, part }) => ({ time: parseTime(time) ?? time, title, part })),
    })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message)
    setError(undefined)
    setBusy('save')
    const result = await callApi('PUT', `/weddings/${weddingId}/invitation`, { version, data: parsed.data })
    if (result.ok) {
      setVersion(Number(result.data.version))
      setSaved(true)
    } else {
      setError(result.message)
    }
    setBusy(undefined)
  }

  async function preview() {
    setBusy('preview')
    setError(undefined)
    const result = await callApi('GET', `/weddings/${weddingId}/invitation/preview`)
    if (result.ok) {
      await Linking.openURL(`${apiUrl}${String(result.data.path)}?for=${previewFor}`).catch(() => setError('Your browser didn’t open. Please try again.'))
    } else {
      setError(result.message)
    }
    setBusy(undefined)
  }

  return (
    <Page>
      <Txt>Your guests see this when they open their link, with your names, the date and your venue. Fill in only what you need.</Txt>
      <Card>
        <Field
          label="Your message"
          hint="In your own words. It follows “Dear …”. Every guest sees it, whatever part they’re invited to."
          value={words.message}
          onChangeText={write('message')}
          multiline
          style={styles.words}
          maxLength={600}
        />
      </Card>
      <Card>
        <Heading>Ceremony</Heading>
        <Field label="Start time" placeholder="15:00" value={words.startTime} onChangeText={write('startTime')} autoCorrect={false} maxLength={10} />
        <Field
          label="Address"
          hint={
            start.venueAddress === ''
              ? 'Guests can open this in their maps app.'
              : `Leave this empty to use your venue’s address: ${start.venueAddress}`
          }
          value={words.address}
          onChangeText={write('address')}
          multiline
          maxLength={300}
        />
      </Card>
      <Card>
        <Heading>Reception</Heading>
        <Txt size={14}>Leave this empty if the whole day is one event in one place.</Txt>
        <Field label="Reception time" placeholder="18:00" value={words.receptionTime} onChangeText={write('receptionTime')} autoCorrect={false} maxLength={10} />
        <Field
          label="Reception address"
          hint={start.venueAddress === '' ? 'Only if it isn’t at your venue.' : 'Leave this empty if it’s at your venue.'}
          value={words.receptionAddress}
          onChangeText={write('receptionAddress')}
          multiline
          maxLength={300}
        />
      </Card>
      <Card>
        <Field label="What to wear" placeholder="Garden formal" value={words.dressCode} onChangeText={write('dressCode')} maxLength={100} />
      </Card>
      <Card>
        <Heading>Programme</Heading>
        <Txt size={14}>Guests invited to only one part see the lines for that part, and those marked Both.</Txt>
        {programme.map(({ key, time, title, part }, index) => (
          <View key={key} style={styles.line}>
            <Field label={`Time ${index + 1}`} placeholder="16:00" value={time} onChangeText={(value) => line(key, { time: value })} autoCorrect={false} maxLength={10} />
            <Field label={`What happens ${index + 1}`} placeholder="Drinks on the lawn" value={title} onChangeText={(value) => line(key, { title: value })} maxLength={100} />
            <Choice label={`Line ${index + 1} is for`} options={partLabels} value={part} onChange={(value) => line(key, { part: value })} />
            <Button
              label={`Remove ${title.trim() || `line ${index + 1}`}`}
              onPress={() => {
                setProgramme((all) => all.filter((each) => each.key !== key))
                changed()
              }}
              removes
            />
          </View>
        ))}
        {programme.length < 12 && (
          <Button
            label="Add to the programme"
            onPress={() => setProgramme((all) => [...all, { key: Math.max(-1, ...all.map(({ key }) => key)) + 1, time: '', title: '', part: 'both' }])}
            quiet
          />
        )}
      </Card>
      <Card>
        <Field
          label="Good to know"
          hint="Such as parking, gifts, children or a place to stay. Every guest sees this too."
          value={words.note}
          onChangeText={write('note')}
          multiline
          style={styles.words}
          maxLength={600}
        />
      </Card>
      {error && <ErrorText>{error}</ErrorText>}
      {saved && <Txt accessibilityRole="alert">Saved. Your guests see it from now on, also through links you already sent.</Txt>}
      <Button label="Save" onPress={save} busy={busy === 'save'} />
      <Choice title="See it as someone invited to" label="See it as someone invited to" options={invitedToLabels} value={previewFor} onChange={setPreviewFor} />
      <Button label="See it as a guest" onPress={preview} busy={busy === 'preview'} quiet />
      <Txt size={14} tone="mutedText">
        This opens what you last saved in your browser. To invite someone, open their household under Guests and tap Share
        invitation.
      </Txt>
    </Page>
  )
}

const readTime = (typed: string) => (typed.trim() === '' ? null : (parseTime(typed) ?? typed))

const styles = StyleSheet.create({
  words: { minHeight: 140, textAlignVertical: 'top' },
  line: { gap: 8, paddingBottom: 12 },
})
