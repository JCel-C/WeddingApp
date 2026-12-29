import { formatMoment, type FinalProblem, type PeopleCount } from '@repo/core'
import { useRouter, type Href } from 'expo-router'
import { useCallback, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { readReadiness } from '../../lib/data'
import { callApi } from '../../lib/requests'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { Button, Card, Confirm, ErrorText, Heading, Page, StaleNotice, Txt, Waiting } from '../../ui'

/** The screen that fixes each problem. The venue has to fix the others. */
const fixes: Partial<Record<FinalProblem['kind'], { label: string; href: Href }>> = {
  'no-dishes': { label: 'Choose dishes', href: '/dishes' },
  'nobody-coming': { label: 'Go to guests', href: '/guests' },
  replies: { label: 'Go to guests', href: '/guests' },
  meals: { label: 'Choose their meals', href: '/guests' },
  plan: { label: 'Fix the plan', href: '/arrange' },
  seats: { label: 'Seat guests', href: '/plan' },
}

const split = ({ adults, children }: PeopleCount) =>
  `${adults === 1 ? '1 adult' : `${adults} adults`}, ${children === 1 ? '1 child' : `${children} children`}`

export default function FinalScreen() {
  const { wedding, refresh: refreshWedding } = useWedding()
  const { id, timeZone } = wedding
  const router = useRouter()
  const loaded = useLoad(useCallback(() => readReadiness(id), [id]), { live: true })
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  if (!loaded.data) return <Waiting loaded={loaded} what="your final numbers" />
  const { finalised, problems, numbers, latest } = loaded.data

  async function submit() {
    setBusy(true)
    setError(undefined)
    const result = await callApi('POST', `/weddings/${id}/final`)
    if (!result.ok) setError(result.message)
    // After a refusal too, to show what has changed.
    await Promise.all([loaded.refresh(), refreshWedding()])
    setAsking(false)
    setBusy(false)
  }

  return (
    <Page>
      <StaleNotice loaded={loaded} />
      {latest && (
        <Card>
          <Heading>{finalised ? 'Your final numbers are in' : 'Your venue has reopened your numbers'}</Heading>
          <Txt>
            You submitted version {latest.number} on {formatMoment(latest.submittedAt, timeZone)}.
          </Txt>
          <Txt>
            {finalised
              ? 'Nothing can change now. Ask your venue if something needs to.'
              : 'Make your changes, then submit again so your venue has the latest.'}
          </Txt>
        </Card>
      )}
      {error && <ErrorText>{error}</ErrorText>}

      {!finalised && problems.length > 0 && (
        <>
          <Txt>You can submit once everything here is done.</Txt>
          {problems.map(({ kind, title, items }) => {
            const fix = fixes[kind]
            return (
              <Card key={kind}>
                <Heading>{items.length > 1 ? `${title} (${items.length})` : title}</Heading>
                {items.map((item, index) => (
                  <Txt key={index}>{item}</Txt>
                ))}
                {fix && <Button label={fix.label} onPress={() => router.push(fix.href)} quiet />}
              </Card>
            )
          })}
        </>
      )}

      {(finalised || problems.length === 0) && (
        <>
          <Card>
            <Heading>
              {numbers.coming.total === 1 ? '1 guest' : `${numbers.coming.total} guests`} {numbers.hasParts ? 'at the reception' : 'coming'}
            </Heading>
            <Txt>{split(numbers.coming)}</Txt>
            {numbers.hasParts && (
              <Txt>
                At the ceremony: {numbers.ceremony.total} ({split(numbers.ceremony)})
              </Txt>
            )}
          </Card>
          {numbers.courses.map((course) => (
            <Card key={course.id}>
              <Heading>{course.name}</Heading>
              {course.dishes.map((dish) => (
                <View key={dish.id} accessible accessibilityLabel={`${dish.name}: ${dish.total}`} style={styles.dish}>
                  <Txt style={styles.name}>{dish.name}</Txt>
                  <Txt bold>{dish.total}</Txt>
                </View>
              ))}
            </Card>
          ))}
        </>
      )}
      {!finalised &&
        problems.length === 0 &&
        (asking ? (
          <Confirm
            message="After you submit, you and your guests can’t change anything unless your venue reopens it."
            action="Submit now"
            busy={busy}
            onConfirm={submit}
            onCancel={() => setAsking(false)}
          />
        ) : (
          <Button label="Submit final numbers" onPress={() => setAsking(true)} />
        ))}
    </Page>
  )
}

const styles = StyleSheet.create({
  dish: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  name: { flex: 1 },
})
