import { layoutProblems } from '@repo/core'
import { useRouter } from 'expo-router'
import { useCallback, useMemo } from 'react'
import { readPlan } from '../../lib/data'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { PlanCanvas } from '../../plan-canvas'
import { PlanPage } from '../../plan-page'
import { Button, Card, ErrorText, Heading, Page, StaleNotice, Txt, Waiting } from '../../ui'

export default function PlanScreen() {
  const router = useRouter()
  const { id, venueId, finalised } = useWedding().wedding
  const loaded = useLoad(useCallback(() => readPlan({ id, venueId }), [id, venueId]), { live: true })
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
  return (
    <PlanPage plan={<PlanCanvas rules={plan.rules} tables={tables} problems={problemKeys} onPress={open} />}>
      <StaleNotice loaded={loaded} />
      {problems.length > 0 && (
        <Card>
          <Txt bold>Your venue changed something, so this plan needs fixing</Txt>
          {problems.map(({ message }) => (
            <ErrorText key={message}>{message}</ErrorText>
          ))}
        </Card>
      )}
      {tables.length === 0 && <Txt>No tables yet.</Txt>}
      {tables.length > 0 && <Txt>{finalised ? 'Tap a table to see who sits there.' : 'Tap a table to seat guests.'}</Txt>}
      {tables.map((table) => (
        <Button
          key={table.key}
          label={`${table.label}: ${table.seats.length} of ${table.ofSeats} seats taken`}
          onPress={() => open(table.key)}
          quiet
        />
      ))}
      {!finalised && <Button label="Arrange tables" onPress={() => router.push('/arrange')} />}
    </PlanPage>
  )
}
