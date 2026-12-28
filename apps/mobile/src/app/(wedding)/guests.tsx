import { dietaryNeedLabels } from '@repo/core'
import { useRouter } from 'expo-router'
import { memo, useCallback, useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { readHouseholds, readMenu, type HouseholdRow } from '../../lib/data'
import { useTheme } from '../../lib/theme'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { rsvpLabels } from '../../rsvp'
import { Button, Field, StaleNotice, Txt, Waiting } from '../../ui'

export default function GuestsScreen() {
  const theme = useTheme()
  const router = useRouter()
  const { id, menuId } = useWedding().wedding
  const loaded = useLoad(
    useCallback(async () => {
      const [households, menu] = await Promise.all([readHouseholds(id), readMenu({ id, menuId })])
      const dishes = menu.courses.flatMap((course) => course.menu_items.map((dish) => ({ course: course.id, ...dish })))
      // Each guest's dishes by name, in the order they are served.
      return households.map((household) => ({
        ...household,
        guests: household.guests.map((guest) => ({
          ...guest,
          dishes: dishes.filter((dish) => guest.meals[dish.course] === dish.id).map((dish) => dish.name),
        })),
      }))
    }, [id, menuId]),
    { live: true },
  )
  const [search, setSearch] = useState('')
  const [pulling, setPulling] = useState(false)
  const bottom = useSafeAreaInsets().bottom

  const open = useCallback(
    (householdId: string) => router.push({ pathname: '/households/[id]', params: { id: householdId } }),
    [router],
  )
  const households = loaded.data
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase()
    return (households ?? []).filter(({ name, guests }) =>
      [name, ...guests.map((guest) => guest.name)].some((text) => text.toLowerCase().includes(words)),
    )
  }, [households, search])

  if (!households) return <Waiting loaded={loaded} what="your guests" />
  const total = households.reduce((sum, household) => sum + household.guests.length, 0)

  async function pull() {
    setPulling(true)
    await loaded.refresh()
    setPulling(false)
  }

  return (
    <FlatList
      testID="guest-list"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.list, { paddingBottom: bottom + 24 }]}
      data={shown}
      keyExtractor={(household) => household.id}
      renderItem={({ item }) => <HouseholdCard household={item} onOpen={open} />}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} tintColor={theme.primaryText} />}
      // An element, not a component, so that typing in the search keeps its focus.
      ListHeaderComponent={
        <View style={styles.header}>
          <StaleNotice loaded={loaded} />
          <Button label="Paste a list" onPress={() => router.push('/import')} />
          <Button
            label="Add a household"
            onPress={() => router.push({ pathname: '/households/[id]', params: { id: 'new' } })}
            quiet
          />
          {total > 0 && (
            <>
              <Field label="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
              <Txt tone="mutedText">
                {total === 1 ? '1 guest' : `${total} guests`} in{' '}
                {households.length === 1 ? '1 household' : `${households.length} households`}
              </Txt>
            </>
          )}
        </View>
      }
      ListEmptyComponent={
        <Txt>{total === 0 ? 'No guests yet. Paste a list, or add one household at a time.' : 'No guest has that name.'}</Txt>
      }
    />
  )
}

/** What the kitchen has to know. Allergies are shown exactly as they were written. */
function needs(guest: HouseholdWithDishes['guests'][number]): string[] {
  return [
    guest.dishes.join(' · '),
    guest.dietaryTags.map((tag) => dietaryNeedLabels[tag]).join(' · '),
    guest.allergyText.trim() && `Allergies: ${guest.allergyText}`,
  ].filter((line) => line !== '')
}

const describeGuest = (guest: HouseholdWithDishes['guests'][number]) =>
  [guest.name, rsvpLabels[guest.rsvp], ...needs(guest)].join(', ')

type HouseholdWithDishes = Omit<HouseholdRow, 'guests'> & {
  guests: (HouseholdRow['guests'][number] & { dishes: string[] })[]
}

/** Memoised, so a long list redraws only the rows that changed. */
const HouseholdCard = memo(function HouseholdCard({
  household,
  onOpen,
}: {
  household: HouseholdWithDishes
  onOpen: (id: string) => void
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${household.name}. ${household.guests.map((guest) => describeGuest(guest)).join('. ')}`}
      onPress={() => onOpen(household.id)}
      style={({ pressed }) => [styles.household, { backgroundColor: theme.surface }, pressed && styles.pressed]}
    >
      <Txt bold>{household.name}</Txt>
      {household.guests.map((guest) => (
        <View key={guest.id}>
          <View style={styles.guest}>
            <Txt style={styles.name}>
              {guest.name}
              {guest.ageGroup === 'child' && ' (child)'}
            </Txt>
            <Txt tone="mutedText" size={14}>
              {rsvpLabels[guest.rsvp]}
            </Txt>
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
  list: { gap: 12, padding: 20 },
  header: { gap: 12 },
  household: { gap: 6, padding: 16, borderRadius: 12 },
  pressed: { opacity: 0.8 },
  guest: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  name: { flex: 1 },
})
