import { countReplies, filterHouseholds, invitedToLabels, replyFilters, type ReplyFilter } from '@repo/core'
import { useRouter } from 'expo-router'
import { memo, useCallback, useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useHasBar } from '../../lib/bar'
import { readGuests, type HouseholdWithDishes } from '../../lib/data'
import { useTheme } from '../../lib/theme'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { Icon } from '../../icon'
import { needs } from '../../needs'
import { rsvpLabels } from '../../rsvp'
import { Button, Choice, Field, Pill, StaleNotice, Txt, Waiting } from '../../ui'

const filterNames: Record<ReplyFilter, string> = { all: 'All', pending: 'No reply', replied: 'Replied', attending: 'Coming', declined: 'Not coming' }
/** What the count under the filter says. */
const described: Record<ReplyFilter, string> = {
  all: '',
  pending: ' still to reply',
  replied: ' who replied',
  attending: ' coming',
  declined: ' not coming',
}

export default function GuestsScreen() {
  const theme = useTheme()
  const router = useRouter()
  const { id, menuId } = useWedding().wedding
  const loaded = useLoad(useCallback(() => readGuests({ id, menuId }), [id, menuId]), { live: true })
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ReplyFilter>('all')
  const [pulling, setPulling] = useState(false)
  const bottom = useSafeAreaInsets().bottom
  const hasBar = useHasBar()

  const open = useCallback(
    (householdId: string) => router.push({ pathname: '/households/[id]', params: { id: householdId } }),
    [router],
  )
  const households = loaded.data
  const shown = useMemo(() => filterHouseholds(households ?? [], filter, search), [households, filter, search])

  if (!households) return <Waiting loaded={loaded} what="your guests" />
  const replies = countReplies(households.flatMap((household) => household.guests))
  const total = replies.all
  const listed = shown.reduce((sum, household) => sum + household.guests.length, 0)
  const options = Object.fromEntries(replyFilters.map((each) => [each, `${filterNames[each]} (${replies[each]})`])) as Record<ReplyFilter, string>

  async function pull() {
    setPulling(true)
    await loaded.refresh()
    setPulling(false)
  }

  return (
    <FlatList
      testID="guest-list"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.list, { paddingBottom: (hasBar ? 0 : bottom) + 24 }]}
      data={shown}
      keyExtractor={(household) => household.id}
      renderItem={({ item }) => <HouseholdCard household={item} onOpen={open} />}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} tintColor={theme.primaryText} />}
      // An element, not a component, so that typing in the search keeps its focus.
      ListHeaderComponent={
        <View style={styles.header}>
          <StaleNotice loaded={loaded} />
          <View style={styles.actions}>
            <Button
              label="Add a household"
              icon="add"
              onPress={() => router.push({ pathname: '/households/[id]', params: { id: 'new' } })}
            />
            <Button label="Paste a list" onPress={() => router.push('/import')} quiet />
          </View>
          {total > 0 && (
            <>
              <Field label="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
              <Choice label="Show guests by reply" options={options} value={filter} onChange={setFilter} />
              <Txt tone="mutedText" size={14}>
                {listed === 1 ? '1 guest' : `${listed} guests`}
                {described[filter]} in {shown.length === 1 ? '1 household' : `${shown.length} households`}
              </Txt>
            </>
          )}
        </View>
      }
      ListEmptyComponent={
        <Txt>
          {total === 0
            ? 'No guests yet. Paste a list, or add one household at a time.'
            : search.trim() === ''
              ? 'No guests here at the moment.'
              : filter === 'all'
                ? 'No guest has that name.'
                : 'No guest with that name and reply.'}
        </Txt>
      }
    />
  )
}

const describeGuest = (guest: HouseholdWithDishes['guests'][number]) =>
  [guest.name, rsvpLabels[guest.rsvp], ...needs(guest)].join(', ')

/** Memoised, so a long list redraws only the rows that changed. */
const HouseholdCard = memo(function HouseholdCard({
  household,
  onOpen,
}: {
  household: HouseholdWithDishes
  onOpen: (id: string) => void
}) {
  const theme = useTheme()
  const only = household.invitedTo === 'both' ? '' : invitedToLabels[household.invitedTo]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${household.name}. ${only ? `${only}. ` : ''}${household.guests.map((guest) => describeGuest(guest)).join('. ')}`}
      onPress={() => onOpen(household.id)}
      style={({ pressed }) => [styles.household, { backgroundColor: theme.surface, borderColor: theme.line }, pressed && styles.pressed]}
    >
      <View style={styles.title}>
        <Txt bold size={17} style={styles.name}>
          {household.name}
        </Txt>
        <Icon name="next" size={16} colour={theme.mutedText} />
      </View>
      {only !== '' && (
        <Txt tone="primaryText" size={14}>
          {only}
        </Txt>
      )}
      {household.guests.map((guest) => (
        <View key={guest.id}>
          <View style={styles.guest}>
            <Txt style={styles.name}>
              {guest.name}
              {guest.ageGroup === 'child' && ' (child)'}
            </Txt>
            <Pill strong={guest.rsvp === 'attending'}>{rsvpLabels[guest.rsvp]}</Pill>
          </View>
          {needs(guest).map((line) => (
            <Txt key={line} size={14}>
              {line}
            </Txt>
          ))}
        </View>
      ))}
    </Pressable>
  )
})

const styles = StyleSheet.create({
  list: { gap: 12, paddingHorizontal: 20, paddingTop: 12 },
  header: { gap: 14 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  household: { gap: 8, padding: 16, borderWidth: 1, borderRadius: 18 },
  pressed: { opacity: 0.8 },
  guest: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  name: { flex: 1 },
})
