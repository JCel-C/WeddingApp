import { dietaryTagLabels, type DietaryTag } from '@repo/core'
import { useCallback, useState } from 'react'
import { Platform, StyleSheet, Switch, View } from 'react-native'
import { readMenu } from '../../lib/data'
import { callApi } from '../../lib/requests'
import { useTheme } from '../../lib/theme'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { Card, Confirm, ErrorText, Heading, Page, StaleNotice, Txt, Waiting } from '../../ui'

export default function DishesScreen() {
  const theme = useTheme()
  const { id, menuId } = useWedding().wedding
  const loaded = useLoad(useCallback(() => readMenu({ id, menuId }), [id, menuId]))
  const [saving, setSaving] = useState<string>()
  const [problem, setProblem] = useState<{ itemId: string; message: string }>()
  /** A dish that guests chose, waiting for the couple to confirm. */
  const [asking, setAsking] = useState<{ itemId: string; guests: number }>()

  if (!loaded.data) return <Waiting loaded={loaded} what="your menu" />
  const { courses, offered } = loaded.data

  async function offer(itemId: string, isOffered: boolean, confirmedGuests?: number) {
    setSaving(itemId)
    setProblem(undefined)
    const result = await callApi('PUT', `/weddings/${id}/dishes`, { itemId, offered: isOffered, confirmedGuests })
    if (result.ok) {
      setAsking(undefined)
      await loaded.refresh()
    } else if (result.confirmGuests) {
      setAsking({ itemId, guests: result.confirmGuests })
    } else {
      setProblem({ itemId, message: result.message })
    }
    setSaving(undefined)
  }

  return (
    <Page>
      <StaleNotice loaded={loaded} />
      {courses.length === 0 ? (
        <Card>
          <Heading>No menu yet</Heading>
          <Txt>Your venue hasn’t set a menu for your wedding. Ask them to add one.</Txt>
        </Card>
      ) : (
        <Txt>
          Switch on the dishes your guests can choose from. Tags describe the recipe. They don’t promise that a dish is
          safe for someone with an allergy.
        </Txt>
      )}
      {courses.map((course) => (
        <Card key={course.id}>
          <Heading>{course.name}</Heading>
          {course.menu_items.map((item) => {
            const isOffered = offered.includes(item.id)
            return (
              <View key={item.id} style={styles.dish}>
                <View style={styles.row}>
                  <View style={styles.words}>
                    <Txt bold>{item.name}</Txt>
                    {item.description !== '' && <Txt>{item.description}</Txt>}
                    {item.dietary_tags.length > 0 && (
                      <Txt tone="mutedText" size={14}>
                        {item.dietary_tags.map((tag) => dietaryTagLabels[tag as DietaryTag] ?? tag).join(' · ')}
                      </Txt>
                    )}
                  </View>
                  <Switch
                    accessibilityLabel={`Offer ${item.name}`}
                    value={isOffered}
                    disabled={saving !== undefined}
                    onValueChange={(next) => offer(item.id, next)}
                    trackColor={{ true: theme.primary, false: theme.mutedText }}
                    thumbColor={theme.surface}
                    {...onWeb(theme.surface)}
                  />
                </View>
                {problem?.itemId === item.id && <ErrorText>{problem.message}</ErrorText>}
                {asking?.itemId === item.id && (
                  <Confirm
                    message={
                      asking.guests === 1
                        ? `1 guest has chosen ${item.name}. They’ll need to choose again.`
                        : `${asking.guests} guests have chosen ${item.name}. They’ll need to choose again.`
                    }
                    action="Stop offering it"
                    busy={saving === item.id}
                    onConfirm={() => offer(item.id, false, asking.guests)}
                    onCancel={() => setAsking(undefined)}
                  />
                )}
              </View>
            )
          })}
        </Card>
      ))}
    </Page>
  )
}

/** A browser has its own name for the colour of a switch that is on. */
const onWeb = (colour: string): object => (Platform.OS === 'web' ? { activeThumbColor: colour } : {})

const styles = StyleSheet.create({
  dish: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  words: { flex: 1, gap: 2 },
})
