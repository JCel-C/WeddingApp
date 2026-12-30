import {
  countdown,
  dateInZone,
  formatPlainDate,
  formatRand,
  hasVenueDetails,
  joinNames,
  weddingProgress,
  type CostsOverview,
  type ToDo,
} from '@repo/core'
import { useRouter, type Href } from 'expo-router'
import { useCallback, useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { AboutButtons } from '../../about-buttons'
import { readCosts, readInvitation, readProgress, readVenueDetails } from '../../lib/data'
import { supabase } from '../../lib/supabase'
import { useTheme } from '../../lib/theme'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { Button, Card, Heading, Page, Row, Rows, StaleNotice, Tile, Txt, Waiting } from '../../ui'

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
  const theme = useTheme()
  const loaded = useLoad(
    useCallback(async () => {
      // The wedding too, because the venue can reopen it at any time.
      const [progress, costs, invitation, venue] = await Promise.all([
        readProgress({ id, menuId, venueId }),
        readCosts({ id, timeZone }),
        readInvitation({ id, venueId }),
        readVenueDetails(venueId),
        refreshWedding(),
      ])
      return { progress, costs, invitation, venue }
    }, [id, menuId, venueId, timeZone, refreshWedding]),
    { live: true },
  )
  // Only a pull shows the spinner, not each quiet refresh.
  const [pulling, setPulling] = useState(false)

  if (!loaded.data) return <Waiting loaded={loaded} what="your wedding" />
  const { progress, costs, invitation, venue } = loaded.data
  const { replies, dining, total, mealsMissing, toDo } = weddingProgress(progress)
  const receptionOnly = progress.guests.some(({ invitedTo }) => invitedTo === 'reception')
  const nextCost = costs.next
  const firstAction = toDo.findIndex((item) => describe(item).action)

  async function pull() {
    setPulling(true)
    await loaded.refresh()
    setPulling(false)
  }

  return (
    <Page top onRefresh={pull} refreshing={pulling}>
      {wedding.logo ? (
        <Image source={{ uri: wedding.logo }} style={styles.logo} resizeMode="contain" accessibilityLabel={wedding.venueName} />
      ) : (
        <Txt tone="mutedText" bold size={14}>
          {wedding.venueName}
        </Txt>
      )}
      <View style={[styles.hero, { backgroundColor: theme.primary }]}>
        {wedding.cover && <Image source={{ uri: wedding.cover }} style={styles.cover} accessibilityIgnoresInvertColors />}
        <View style={styles.heroWords}>
          <Txt accessibilityRole="header" tone="onPrimary" bold size={30}>
            {wedding.coupleNames}
          </Txt>
          <Txt tone="onPrimary">
            {formatPlainDate(wedding.date)} · {countdown(wedding.date, dateInZone(new Date(), timeZone))}
          </Txt>
          {wedding.welcomeText !== '' && (
            <Txt tone="onPrimary" size={14} style={styles.welcome}>
              {wedding.welcomeText}
            </Txt>
          )}
        </View>
      </View>
      <StaleNotice loaded={loaded} />
      {wedding.finalised && (
        <Card>
          <Txt>Your final numbers are in. Ask your venue if something needs to change.</Txt>
          <Button label="See your numbers" onPress={() => router.push('/final')} quiet />
        </Card>
      )}

      {!wedding.finalised && (
        <Card>
          <Heading>Still to do</Heading>
          {toDo.length === 0 && (
            <>
              <Txt>Everyone has replied, chosen and has a seat. Send your venue the final numbers.</Txt>
              <Button label="Check and submit" onPress={() => router.push('/final')} />
            </>
          )}
          {toDo.map((item, index) => {
            const { text, action } = describe(item)
            return (
              <View key={item.kind} style={[styles.toDo, index > 0 && { borderTopWidth: 1, borderColor: theme.line, paddingTop: 14 }]}>
                <Txt>{text}</Txt>
                {/* Only the first is the main action, so it is clear where to begin. */}
                {action && <Button label={action.label} onPress={() => router.push(action.href)} quiet={index !== firstAction} />}
              </View>
            )
          })}
        </Card>
      )}

      <View style={styles.tiles}>
        <Tile
          icon="people"
          title={`Guests (${total})`}
          value={total === 0 ? 'No guests yet.' : `${replies.attending} coming`}
          detail={total === 0 ? undefined : `${replies.pending} no reply, ${replies.declined} not coming`}
          part={total === 0 ? undefined : (total - replies.pending) / total}
          onPress={() => router.push('/guests')}
        />
        <Tile icon="mail" title="Invitation" {...written(invitation, receptionOnly)} onPress={() => router.push('/invitation')} />
        <Tile icon="plan" title="Room plan" {...seating(progress.plan, dining)} onPress={() => router.push('/plan')} />
        <Tile
          icon="dishes"
          title="Dishes"
          {...meals(progress.courses.length > 0, dining, mealsMissing)}
          onPress={() => router.push('/dishes')}
        />
        <Tile icon="money" title="Costs" {...money(costs)} onPress={() => router.push('/costs')} />
        <Tile
          icon="checklist"
          title="Final numbers"
          value={wedding.finalised ? 'Sent to your venue' : 'Not sent yet'}
          onPress={() => router.push('/final')}
        />
        <Tile
          icon="place"
          title="Your venue"
          value={hasVenueDetails(venue) ? 'Address and details' : 'No details yet'}
          onPress={() => router.push('/venue')}
        />
      </View>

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

      <Rows>
        <AboutButtons privacy="/privacy" />
        <Row label="Sign out" icon="leave" onPress={() => supabase.auth.signOut({ scope: 'local' })} last />
      </Rows>
    </Page>
  )
}

/** Shown on a tile. */
interface Standing {
  value: string
  detail?: string
  part?: number
  alarm?: boolean
}

function written({ version, card, hasAddress }: Awaited<ReturnType<typeof readInvitation>>, receptionOnly: boolean): Standing {
  if (version === 0) return { value: 'Not written yet' }
  const missing = [
    ...(card.startTime ? [] : ['time']),
    // Someone invited only to the reception would not know when to come.
    ...(receptionOnly && !card.receptionTime ? ['reception time'] : []),
    ...(hasAddress ? [] : ['address']),
  ]
  return { value: 'Written', detail: missing.length > 0 ? `no ${missing.join(' or ')} yet` : undefined }
}

function seating({ hasRoom, tables, seated }: { hasRoom: boolean; tables: number; seated: number }, coming: number): Standing {
  if (!hasRoom) return { value: 'No room yet' }
  if (tables === 0) return { value: 'No tables yet' }
  if (coming === 0) return { value: tables === 1 ? '1 table' : `${tables} tables` }
  return { value: `${seated} of ${coming}`, detail: 'have a seat', part: Math.min(seated / coming, 1) }
}

function meals(hasMenu: boolean, coming: number, missing: number): Standing {
  if (!hasMenu) return { value: 'No menu yet' }
  if (coming === 0) return { value: 'No choices yet' }
  return { value: `${coming - missing} of ${coming}`, detail: 'have chosen', part: (coming - missing) / coming }
}

function money({ costs, total, paid, owed, late }: CostsOverview): Standing {
  if (costs.length === 0) return { value: 'None yet' }
  if (owed === 0) return { value: 'Paid in full', part: 1 }
  return {
    value: formatRand(owed),
    detail: late > 0 ? `owed, ${formatRand(late)} late` : 'still owed',
    part: paid / total,
    alarm: late > 0,
  }
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, overflow: 'hidden' },
  heroWords: { gap: 6, padding: 22 },
  welcome: { marginTop: 6 },
  cover: { width: '100%', height: 190 },
  logo: { width: 180, height: 64 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  toDo: { gap: 12 },
})
