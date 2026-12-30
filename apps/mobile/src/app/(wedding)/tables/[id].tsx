import { isFed, type Seat } from '@repo/core'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { readGuests, readPlan, type HouseholdWithDishes } from '../../../lib/data'
import { callApi } from '../../../lib/requests'
import { useTheme } from '../../../lib/theme'
import { useLoad } from '../../../lib/use-load'
import { useWedding } from '../../../lib/wedding'
import { needs } from '../../../needs'
import { Button, ErrorText, Field, Heading, Page, StaleNotice, Tabs, Txt, Waiting } from '../../../ui'

type Guest = HouseholdWithDishes['guests'][number] & { household: string }

/** Who sits at one table, and everyone who still needs a seat. */
export default function TableScreen() {
  const { id: tableId } = useLocalSearchParams<{ id: string }>()
  const theme = useTheme()
  const router = useRouter()
  const bottom = useSafeAreaInsets().bottom
  const { id, venueId, menuId, finalised } = useWedding().wedding
  const loaded = useLoad(
    useCallback(async () => {
      const [plan, households] = await Promise.all([readPlan({ id, venueId }), readGuests({ id, menuId })])
      // Guests invited to the ceremony only don't need a seat.
      const guests = households.flatMap(({ name, guests }): Guest[] => guests.filter(isFed).map((guest) => ({ ...guest, household: name })))
      return { plan, guests }
    }, [id, venueId, menuId]),
    { live: true },
  )
  const { refresh, data } = loaded
  const [chosen, setChosen] = useState<number>()
  const [chosenView, setChosenView] = useState<'guests' | 'seats'>()
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState<string>()
  const [error, setError] = useState<string>()

  const { table, type, sitting, people, waiting } = useMemo(() => {
    const here = data?.plan.tables.find((each) => each.id === tableId)
    const seated = new Set(data?.plan.tables.flatMap((each) => each.seats.map((seat) => seat.guestId)))
    return {
      table: here,
      type: data?.plan.rules.tableTypes.find((each) => each.id === here?.tableTypeId),
      /** Who is in each seat. */
      sitting: Object.fromEntries(here?.seats.map((seat) => [seat.seatNumber, seat.guestId]) ?? []) as Record<number, string | undefined>,
      people: Object.fromEntries(data?.guests.map((guest) => [guest.id, guest]) ?? []) as Record<string, Guest | undefined>,
      waiting: data?.guests.filter((guest) => guest.rsvp === 'attending' && !seated.has(guest.id)) ?? [],
    }
  }, [data, tableId])
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase()
    return waiting.filter(({ name, household }) => [name, household].some((text) => text.toLowerCase().includes(words)))
  }, [waiting, search])

  const numbers = Array.from({ length: type?.seats ?? 0 }, (_, index) => index + 1)
  const free = numbers.filter((seat) => !sitting[seat])
  // The seat the next guest gets: the one that was tapped, or else the first free one.
  const next = chosen !== undefined && !sitting[chosen] ? chosen : free[0]

  async function change(guestId: string, from: Seat | null, to: Seat | null) {
    setSaving(guestId)
    setError(undefined)
    const result = await callApi('PUT', `/weddings/${id}/seats`, { guestId, from, to })
    if (!result.ok) setError(result.message)
    // After a refusal too, to show what the other partner did.
    await refresh()
    setSaving(undefined)
  }
  function seat(guestId: string) {
    if (next === undefined) return
    setChosen(undefined)
    void change(guestId, null, { tableId, seatNumber: next })
  }

  if (!data) return <Waiting loaded={loaded} what="this table" />
  if (!table || !type) {
    return (
      <Page>
        <Heading>No longer in your plan</Heading>
        <Txt>This table has been removed.</Txt>
        <Button label="Back to the plan" onPress={() => router.dismissTo('/plan')} />
      </Page>
    )
  }
  const nameOf = (guestId: string) => people[guestId]?.name ?? 'A guest'
  const needsAt = (guestId: string) => {
    const guest = people[guestId]
    return guest ? needs(guest) : []
  }
  const pending = data.guests.filter((guest) => guest.rsvp === 'pending').length

  const full = next === undefined
  // A full table has nobody to add, so it opens on who sits there.
  const view = finalised ? 'seats' : (chosenView ?? (full ? 'seats' : 'guests'))
  const elsewhere = data.plan.tables.find((each) => {
    const seats = data.plan.rules.tableTypes.find((kind) => kind.id === each.tableTypeId)?.seats ?? 0
    return each.id !== tableId && each.seats.length < seats
  })

  return (
    <View style={[styles.fill, { backgroundColor: theme.background }]}>
      <Stack.Screen options={{ title: table.label }} />
      <StaleNotice loaded={loaded} />
      {!finalised && (
        <View style={styles.tabs}>
          <Tabs
            options={{ guests: `Add guests (${waiting.length})`, seats: `At this table (${table.seats.length})` }}
            value={view}
            onChange={setChosenView}
          />
        </View>
      )}
      {view === 'guests' ? (
        <FlatList
          testID="waiting-list"
          contentContainerStyle={styles.list}
          data={full ? [] : shown}
          keyExtractor={(guest) => guest.id}
          renderItem={({ item }) => <GuestRow guest={item} onPress={seat} busy={saving === item.id} disabled={saving !== undefined} />}
          keyboardShouldPersistTaps="handled"
          // An element, not a component, so that typing in the search keeps its focus.
          ListHeaderComponent={
            <View style={styles.header}>
              {pending > 0 && (
                <Txt tone="mutedText" size={14}>
                  {pending === 1 ? '1 guest hasn’t' : `${pending} guests haven’t`} replied yet. Guests can have a seat once
                  they’re coming.
                </Txt>
              )}
              {!full && waiting.length > 8 && <Field label="Search" value={search} onChangeText={setSearch} autoCorrect={false} />}
            </View>
          }
          ListEmptyComponent={
            full ? undefined : (
              <Txt>{waiting.length === 0 ? 'Everyone who is coming has a seat.' : 'Nobody without a seat has that name.'}</Txt>
            )
          }
        />
      ) : (
        <ScrollView contentContainerStyle={[styles.list, finalised && { paddingBottom: bottom + 24 }]}>
          <Txt tone="mutedText">
            {type.name}, {type.seats} seats
          </Txt>
          {numbers.map((number) => {
            const guestId = sitting[number]
            if (guestId) {
              return (
                <View key={number} style={[styles.seat, { borderColor: theme.line, backgroundColor: theme.surface }]}>
                  <View style={styles.sitting}>
                    <Txt>
                      {number}. {nameOf(guestId)}
                    </Txt>
                    {needsAt(guestId).map((line) => (
                      <Txt key={line} size={14}>
                        {line}
                      </Txt>
                    ))}
                  </View>
                  {!finalised && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Take ${nameOf(guestId)} off seat ${number}`}
                      disabled={saving !== undefined}
                      onPress={() => change(guestId, { tableId, seatNumber: number }, null)}
                      style={styles.remove}
                    >
                      <Txt tone="primaryText" bold size={14}>
                        Remove
                      </Txt>
                    </Pressable>
                  )}
                </View>
              )
            }
            if (finalised) return <Txt key={number} tone="mutedText">{number}. Empty</Txt>
            return (
              <Pressable
                key={number}
                accessibilityRole="button"
                accessibilityLabel={`Choose a guest for seat ${number}`}
                onPress={() => {
                  setChosen(number)
                  setChosenView('guests')
                }}
                style={[styles.seat, styles.empty, { borderColor: theme.control }]}
              >
                <Txt tone="mutedText" style={styles.name}>
                  {number}. Empty
                </Txt>
                <Txt tone="primaryText" bold size={14}>
                  Choose guest
                </Txt>
              </Pressable>
            )
          })}
        </ScrollView>
      )}
      {/* Stays in view, however far the list is scrolled. */}
      {!finalised && (
        <View style={[styles.status, { borderColor: theme.line, backgroundColor: theme.surface, paddingBottom: bottom + 10 }]}>
          {error && <ErrorText>{error}</ErrorText>}
          <Txt>
            {table.seats.length} of {type.seats} seats taken.{' '}
            {full ? 'This table is full.' : view === 'guests' && waiting.length > 0 && `Tap a guest for seat ${next}.`}
          </Txt>
          {full && waiting.length > 0 && elsewhere && (
            <Button
              label={`Next: ${elsewhere.label}`}
              onPress={() => router.replace({ pathname: '/tables/[id]', params: { id: elsewhere.id } })}
            />
          )}
        </View>
      )}
    </View>
  )
}

function GuestRow({
  guest,
  onPress,
  busy,
  disabled,
}: {
  guest: Guest
  onPress: (id: string) => void
  busy: boolean
  disabled: boolean
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Seat ${guest.name}, ${guest.household}`}
      accessibilityState={{ busy, disabled }}
      disabled={disabled}
      onPress={() => onPress(guest.id)}
      style={({ pressed }) => [styles.guest, { backgroundColor: theme.surface, borderColor: theme.line }, (pressed || busy) && styles.pressed]}
    >
      <Txt bold>{guest.name}</Txt>
      {guest.household !== guest.name && (
        <Txt tone="mutedText" size={14}>
          {guest.household}
        </Txt>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: 'row', paddingHorizontal: 12, paddingBottom: 6 },
  list: { gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  header: { gap: 8 },
  seat: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderWidth: 1, borderRadius: 14 },
  empty: { borderStyle: 'dashed' },
  name: { flex: 1 },
  sitting: { flex: 1, paddingVertical: 8 },
  status: { gap: 8, paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1 },
  remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  guest: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1, borderRadius: 14 },
  pressed: { opacity: 0.6 },
})
