import type { Seat } from '@repo/core'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { readGuestNames, readPlan } from '../../../lib/data'
import { callApi } from '../../../lib/requests'
import { useTheme } from '../../../lib/theme'
import { useLoad } from '../../../lib/use-load'
import { useWedding } from '../../../lib/wedding'
import { Button, Card, ErrorText, Field, Heading, Page, StaleNotice, Txt, Waiting } from '../../../ui'

type Guest = Awaited<ReturnType<typeof readGuestNames>>[number]

/** Who sits at one table, and everyone who still needs a seat. */
export default function TableScreen() {
  const { id: tableId } = useLocalSearchParams<{ id: string }>()
  const theme = useTheme()
  const router = useRouter()
  const bottom = useSafeAreaInsets().bottom
  const { id, venueId, finalised } = useWedding().wedding
  const loaded = useLoad(
    useCallback(async () => {
      const [plan, guests] = await Promise.all([readPlan({ id, venueId }), readGuestNames(id)])
      return { plan, guests }
    }, [id, venueId]),
    { live: true },
  )
  const { refresh, data } = loaded
  const [chosen, setChosen] = useState<number>()
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState<string>()
  const [error, setError] = useState<string>()

  const { table, type, sitting, names, waiting } = useMemo(() => {
    const here = data?.plan.tables.find((each) => each.id === tableId)
    const seated = new Set(data?.plan.tables.flatMap((each) => each.seats.map((seat) => seat.guestId)))
    return {
      table: here,
      type: data?.plan.rules.tableTypes.find((each) => each.id === here?.tableTypeId),
      /** Who is in each seat. */
      sitting: Object.fromEntries(here?.seats.map((seat) => [seat.seatNumber, seat.guestId]) ?? []) as Record<number, string | undefined>,
      names: Object.fromEntries(data?.guests.map((guest) => [guest.id, guest.name]) ?? []) as Record<string, string | undefined>,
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
  const nameOf = (guestId: string) => names[guestId] ?? 'A guest'
  const pending = data.guests.filter((guest) => guest.rsvp === 'pending').length

  return (
    <View style={[styles.fill, { backgroundColor: theme.background }]}>
      <FlatList
        testID="waiting-list"
        contentContainerStyle={[styles.list, { paddingBottom: finalised ? bottom + 24 : 24 }]}
        data={finalised || next === undefined ? [] : shown}
        keyExtractor={(guest) => guest.id}
        renderItem={({ item }) => <GuestRow guest={item} onPress={seat} busy={saving === item.id} disabled={saving !== undefined} />}
        keyboardShouldPersistTaps="handled"
        // An element, not a component, so that typing in the search keeps its focus.
        ListHeaderComponent={
          <View style={styles.header}>
            <StaleNotice loaded={loaded} />
            <Heading>{table.label}</Heading>
            <Txt>
              {type.name}, {type.seats} seats
            </Txt>
            <Card>
              {numbers.map((number) => {
                const guestId = sitting[number]
                if (guestId) {
                  return (
                    <View key={number} style={styles.seat}>
                      <Txt style={styles.name}>
                        {number}. {nameOf(guestId)}
                      </Txt>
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
                    accessibilityRole="radio"
                    accessibilityLabel={`Seat ${number}, empty`}
                    accessibilityState={{ checked: number === next }}
                    aria-checked={number === next}
                    onPress={() => setChosen(number)}
                    style={[styles.seat, styles.empty, { borderColor: number === next ? theme.primary : theme.mutedText }]}
                  >
                    <Txt tone={number === next ? 'text' : 'mutedText'} bold={number === next}>
                      {number}. {number === next ? 'Next guest sits here' : 'Empty'}
                    </Txt>
                  </Pressable>
                )
              })}
            </Card>
            {!finalised && next !== undefined && (
              <>
                <Heading>Without a seat ({waiting.length})</Heading>
                {waiting.length > 0 && <Txt>Tap a guest to give them seat {next}.</Txt>}
                {pending > 0 && (
                  <Txt tone="mutedText" size={14}>
                    {pending === 1 ? '1 guest hasn’t' : `${pending} guests haven’t`} replied yet. Guests can have a seat once
                    they’re coming.
                  </Txt>
                )}
                {waiting.length > 8 && <Field label="Search" value={search} onChangeText={setSearch} autoCorrect={false} />}
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          finalised || next === undefined ? undefined : (
            <Txt>{waiting.length === 0 ? 'Everyone who is coming has a seat.' : 'Nobody without a seat has that name.'}</Txt>
          )
        }
      />
      {/* Stays in view, however far the list is scrolled. */}
      {!finalised && (
        <View style={[styles.status, { borderColor: theme.mutedText, paddingBottom: bottom + 12 }]}>
          {error && <ErrorText>{error}</ErrorText>}
          <Txt>
            {table.seats.length} of {type.seats} seats taken. {next === undefined ? 'This table is full.' : `Seat ${next} is next.`}
          </Txt>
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
      style={({ pressed }) => [styles.guest, { backgroundColor: theme.surface }, (pressed || busy) && styles.pressed]}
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
  list: { gap: 8, padding: 20 },
  header: { gap: 12, paddingBottom: 4 },
  seat: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  empty: { paddingHorizontal: 12, borderWidth: 1, borderRadius: 8 },
  name: { flex: 1 },
  status: { gap: 4, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  guest: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  pressed: { opacity: 0.6 },
})
