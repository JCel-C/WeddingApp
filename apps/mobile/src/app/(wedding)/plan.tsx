import { layoutProblems } from '@repo/core'
import { useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { readPlan } from '../../lib/data'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { PlanCanvas } from '../../plan-canvas'
import { PlanList, PlanPage } from '../../plan-page'
import { Button, Card, ErrorText, Heading, Page, Row, Rows, StaleNotice, Tabs, Txt, Waiting } from '../../ui'

export default function PlanScreen() {
  const router = useRouter()
  const { id, venueId, finalised } = useWedding().wedding
  const loaded = useLoad(useCallback(() => readPlan({ id, venueId }), [id, venueId]), { live: true })
  const [view, setView] = useState<'plan' | 'list'>('plan')
  const plan = loaded.data
  const tables = useMemo(
    () =>
      plan?.tables.map((table) => {
        const seats = plan.rules.tableTypes.find((type) => type.id === table.tableTypeId)?.seats ?? 0
        return { ...table, key: table.id, note: `${table.seats.length}/${seats}`, ofSeats: seats }
      }) ?? [],
    [plan],
  )
  const problems = useMemo(() => (plan ? layoutProblems(plan.rules, plan.tables) : []), [plan])
  const problemKeys = useMemo(
    () => new Set(problems.flatMap((problem) => problem.tables.map((index) => tables[index]!.key))),
    [problems, tables],
  )
  const open = useCallback(
    (tableId: string) => router.push({ pathname: '/tables/[id]', params: { id: tableId } }),
    [router],
  )

  if (!plan) return <Waiting loaded={loaded} what="your room plan" />
  if (!plan.rules.room) {
    return (
      <Page>
        <StaleNotice loaded={loaded} />
        <Heading>No room yet</Heading>
        <Txt>Your venue hasn’t chosen your room yet. You can place tables as soon as it has.</Txt>
      </Page>
    )
  }
  const toolbar = <Tabs options={{ plan: 'Plan', list: 'List' }} value={view} onChange={setView} />
  return (
    <PlanPage
      footer={
        <View style={styles.footer}>
          <View style={styles.status}>
            {problems[0] ? (
              <ErrorText>{problems[0].message}</ErrorText>
            ) : (
              <Txt size={14}>
                {tables.length === 0 ? 'No tables yet.' : finalised ? 'Tap a table to see who sits there.' : 'Tap a table to seat guests.'}
              </Txt>
            )}
          </View>
          {!finalised && <Button label="Arrange tables" onPress={() => router.push('/arrange')} />}
        </View>
      }
    >
      <StaleNotice loaded={loaded} />
      {view === 'plan' ? (
        <PlanCanvas rules={plan.rules} tables={tables} problems={problemKeys} onPress={open} toolbar={toolbar} />
      ) : (
        <PlanList toolbar={toolbar}>
          {problems.length > 0 && (
            <Card>
              <Txt bold>Your venue changed something, so this plan needs fixing</Txt>
              {problems.map(({ message }) => (
                <Txt key={message} tone="error">
                  {message}
                </Txt>
              ))}
            </Card>
          )}
          {tables.length > 0 && (
            <Rows>
              {tables.map((table, index) => (
                <Row
                  key={table.key}
                  icon="table"
                  label={`${table.label}: ${table.seats.length} of ${table.ofSeats} seats taken`}
                  onPress={() => open(table.key)}
                  last={index === tables.length - 1}
                />
              ))}
            </Rows>
          )}
        </PlanList>
      )}
    </PlanPage>
  )
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  status: { flex: 1 },
})
