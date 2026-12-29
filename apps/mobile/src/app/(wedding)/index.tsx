import { formatPlainDate, formatRand, joinNames, weddingProgress, type ToDo } from '@repo/core'
import { useRouter, type Href } from 'expo-router'
import { useCallback, useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { AboutButtons } from '../../about-buttons'
import { readCosts, readProgress } from '../../lib/data'
import { supabase } from '../../lib/supabase'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { Button, Card, Heading, Page, StaleNotice, Txt, Waiting } from '../../ui'

const people = (count: number) => (count === 1 ? '1 guest' : `${count} guests`)

/** What to do next, and the screen that does it. */
function describe(toDo: ToDo): { text: string; action?: { label: string; href: Href } } {
  switch (toDo.kind) {
    case 'no-menu':
      return { text: 'Your venue hasn’t set your menu yet.' }
    case 'offer-dishes':
      return {
        text: `Choose which dishes to offer for: ${joinNames(toDo.courses)}.`,
        action: { label: 'Choose dishes', href: '/dishes' },
      }
    case 'add-guests':
      return { text: 'Add your guests.', action: { label: 'Add guests', href: '/guests' } }
    case 'waiting-for-replies':
      return { text: `${people(toDo.guests)} still to reply.` }
    case 'meals-missing':
      return { text: `${people(toDo.guests)} coming without a full meal choice.` }
    case 'no-room':
      return { text: 'Your venue hasn’t chosen your room yet.' }
    case 'place-tables':
      return { text: 'Place your tables.', action: { label: 'Place tables', href: '/plan' } }
    case 'fix-plan':
      return {
        text: 'Your venue changed something, so your room plan needs fixing.',
        action: { label: 'Fix the plan', href: '/plan' },
      }
    case 'seats-missing':
      return { text: `${people(toDo.guests)} coming without a seat.`, action: { label: 'Seat guests', href: '/plan' } }
  }
}

export default function HomeScreen() {
  const { wedding, refresh: refreshWedding } = useWedding()
  const { id, menuId, venueId, timeZone } = wedding
  const router = useRouter()
  const loaded = useLoad(
    useCallback(async () => {
      // The wedding too, because the venue can reopen it at any time.
      const [progress, costs] = await Promise.all([
        readProgress({ id, menuId, venueId }),
        readCosts({ id, timeZone }),
        refreshWedding(),
      ])
      return { progress, nextCost: costs.next }
    }, [id, menuId, venueId, timeZone, refreshWedding]),
    { live: true },
  )
  // Only a pull shows the spinner, not each quiet refresh.
  const [pulling, setPulling] = useState(false)

  if (!loaded.data) return <Waiting loaded={loaded} what="your wedding" />
  const { replies, total, toDo } = weddingProgress(loaded.data.progress)
  const { nextCost } = loaded.data

  async function pull() {
    setPulling(true)
    await loaded.refresh()
    setPulling(false)
  }

  return (
    <Page top onRefresh={pull} refreshing={pulling}>
      {wedding.cover && <Image source={{ uri: wedding.cover }} style={styles.cover} accessibilityIgnoresInvertColors />}
      {wedding.logo ? (
        <Image source={{ uri: wedding.logo }} style={styles.logo} resizeMode="contain" accessibilityLabel={wedding.venueName} />
      ) : (
        <Txt tone="mutedText">{wedding.venueName}</Txt>
      )}
      <Heading large>{wedding.coupleNames}</Heading>
      <Txt>{formatPlainDate(wedding.date)}</Txt>
      {wedding.welcomeText !== '' && <Txt>{wedding.welcomeText}</Txt>}
      <StaleNotice loaded={loaded} />
      {wedding.finalised && (
        <Card>
          <Txt>Your final numbers are in. Ask your venue if something needs to change.</Txt>
          <Button label="See your numbers" onPress={() => router.push('/final')} quiet />
        </Card>
      )}

      <Card>
        <Heading>Replies so far</Heading>
        {total === 0 ? (
          <Txt>No guests yet.</Txt>
        ) : (
          <View style={styles.counts}>
            <Count label="Coming" value={replies.attending} />
            <Count label="Not coming" value={replies.declined} />
            <Count label="No reply" value={replies.pending} />
          </View>
        )}
      </Card>

      {!wedding.finalised && (
        <Card>
          <Heading>Still to do</Heading>
          {toDo.length === 0 && (
            <>
              <Txt>Everyone has replied, chosen and has a seat. Send your venue the final numbers.</Txt>
              <Button label="Check and submit" onPress={() => router.push('/final')} />
            </>
          )}
          {toDo.map((item) => {
            const { text, action } = describe(item)
            return (
              <View key={item.kind} style={styles.toDo}>
                <Txt>{text}</Txt>
                {action && <Button label={action.label} onPress={() => router.push(action.href)} />}
              </View>
            )
          })}
        </Card>
      )}

      {nextCost && (
        <Card>
          <Heading>Next to pay</Heading>
          <Txt>{nextCost.description}</Txt>
          <Txt bold tone={nextCost.state === 'late' ? 'error' : 'text'}>
            {formatRand(nextCost.owed)}
            {nextCost.dueDate !== null &&
              `${nextCost.state === 'late' ? ', was due ' : ', due '}${formatPlainDate(nextCost.dueDate)}`}
          </Txt>
        </Card>
      )}

      <Button label={`Guests (${total})`} onPress={() => router.push('/guests')} quiet />
      <Button label="Room plan" onPress={() => router.push('/plan')} quiet />
      <Button label="Dishes" onPress={() => router.push('/dishes')} quiet />
      <Button label="Costs" onPress={() => router.push('/costs')} quiet />
      <Button label="Final numbers" onPress={() => router.push('/final')} quiet />
      <AboutButtons privacy="/privacy" />
      <Button label="Sign out" onPress={() => supabase.auth.signOut({ scope: 'local' })} quiet />
    </Page>
  )
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.count}>
      <Txt bold size={26} tone="primaryText">
        {value}
      </Txt>
      <Txt size={14}>{label}</Txt>
    </View>
  )
}

const styles = StyleSheet.create({
  cover: { width: '100%', height: 180, borderRadius: 12 },
  logo: { width: 200, height: 80 },
  counts: { flexDirection: 'row', gap: 8 },
  count: { flex: 1, gap: 2 },
  toDo: { gap: 8 },
})
