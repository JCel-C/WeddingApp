import { findSpace, layoutProblems, mmToMetres, nextTableLabel, saveLayoutSchema, type LayoutProblem, type Plan } from '@repo/core'
import { usePreventRemove, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { readPlan } from '../../lib/data'
import { callApi } from '../../lib/requests'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { PlanCanvas, type PlanTable } from '../../plan-canvas'
import { PlanList, PlanPage } from '../../plan-page'
import { Button, Card, Choice, Confirm, ErrorText, Field, Heading, Tabs, Txt, Waiting } from '../../ui'

export default function ArrangeScreen() {
  const { id, venueId } = useWedding().wedding
  const loaded = useLoad(useCallback(() => readPlan({ id, venueId }), [id, venueId]))
  if (!loaded.data) return <Waiting loaded={loaded} what="your room plan" />
  // The editor keeps what it started with, so a refresh never replaces changes.
  return <Editor plan={loaded.data} />
}

const steps = { '100': '10 cm', '500': '50 cm', '2000': '2 m' }

function Editor({ plan }: { plan: Plan }) {
  const router = useRouter()
  const weddingId = useWedding().wedding.id
  const [{ version, rules, tables: savedTables }] = useState(plan)
  const [tables, setTables] = useState<PlanTable[]>(() => savedTables.map(({ seats: _, ...table }) => ({ ...table, key: table.id })))
  const [nextKey, setNextKey] = useState(0)
  const [selected, setSelected] = useState<string>()
  const [view, setView] = useState<'plan' | 'list'>('plan')
  /** The problems while a table is dragged, once they differ from those of the plan itself. */
  const [dragProblems, setDragProblems] = useState<LayoutProblem[] | null>(null)
  const [step, setStep] = useState<keyof typeof steps>('500')
  const [changed, setChanged] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [unseating, setUnseating] = useState<number>()
  const [leave, setLeave] = useState<() => void>()

  const allowLeaving = usePreventRemove(changed, ({ repeat }) => setLeave(() => repeat))

  const placedProblems = useMemo(() => layoutProblems(rules, tables), [rules, tables])
  const problems = dragProblems ?? placedProblems
  // Called often, so the screen redraws only when a problem comes or goes.
  const drag = useCallback(
    (at: { key: string; xMm: number; yMm: number } | null) => {
      if (!at) return setDragProblems(null)
      const now = layoutProblems(rules, tables.map((table) => (table.key === at.key ? { ...table, ...at } : table)))
      setDragProblems((shown) => (JSON.stringify(shown ?? placedProblems) === JSON.stringify(now) ? shown : now))
    },
    [rules, tables, placedProblems],
  )
  const problemList = problems.flatMap((problem) => problem.tables.map((index) => tables[index]!.key)).sort().join()
  const problemKeys = useMemo(() => new Set(problemList.split(',')), [problemList])

  const change = useCallback((key: string, update: (table: PlanTable) => Partial<PlanTable>) => {
    setTables((all) => all.map((table) => (table.key === key ? { ...table, ...update(table) } : table)))
    setChanged(true)
  }, [])
  const move = useCallback((key: string, xMm: number, yMm: number) => change(key, () => ({ xMm, yMm })), [change])

  const room = rules.room
  const table = tables.find(({ key }) => key === selected)
  const type = rules.tableTypes.find(({ id }) => id === table?.tableTypeId)

  function add(tableTypeId: string) {
    const spot = findSpace(rules, tables, tableTypeId)
    if (!spot) return
    const key = `new-${nextKey}`
    setNextKey(nextKey + 1)
    setTables([...tables, { key, tableTypeId, label: nextTableLabel(tables), rotationDegrees: 0, ...spot }])
    setChanged(true)
  }

  function nudge(across: number, along: number) {
    if (!table || !room) return
    const limit = (value: number, most: number) => Math.min(most, Math.max(0, value))
    change(table.key, ({ xMm, yMm }) => ({
      xMm: limit(xMm + across * Number(step), room.widthMm),
      yMm: limit(yMm + along * Number(step), room.lengthMm),
    }))
  }

  const turn = (degrees: number) =>
    table && change(table.key, ({ rotationDegrees }) => ({ rotationDegrees: (rotationDegrees + degrees + 360) % 360 }))

  function remove() {
    if (!table) return
    setTables(tables.filter(({ key }) => key !== table.key))
    setSelected(undefined)
    setChanged(true)
  }

  async function save(confirmedGuests?: number) {
    const parsed = saveLayoutSchema.safeParse({ version, confirmedGuests, tables })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message)
    setBusy(true)
    setError(undefined)
    const result = await callApi('PUT', `/weddings/${weddingId}/layout`, parsed.data)
    setBusy(false)
    if (result.ok) {
      setChanged(false)
      allowLeaving()
      return router.back()
    }
    setUnseating(result.confirmGuests)
    if (result.confirmGuests === undefined) setError(result.message)
  }

  const toolbar = <Tabs options={{ plan: 'Plan', list: 'List' }} value={view} onChange={setView} />
  const name = table?.label.trim() || 'table'
  const addButtons = rules.tableTypes.map((kind) => {
    const used = tables.filter(({ tableTypeId }) => tableTypeId === kind.id).length
    return (
      <Button
        key={kind.id}
        label={`Add ${kind.name} (${used}/${kind.quantityOwned})`}
        onPress={() => add(kind.id)}
        disabled={used >= kind.quantityOwned}
        quiet
      />
    )
  })

  return (
    <PlanPage
      footer={
        <>
          {leave && (
            <Confirm
              message="Your changes to the plan aren’t saved."
              action="Leave without saving"
              onConfirm={() => {
                setChanged(false)
                leave()
              }}
              onCancel={() => setLeave(undefined)}
              cancel="Keep editing"
            />
          )}
          {unseating !== undefined && (
            <Confirm
              message={`${unseating === 1 ? '1 guest is' : `${unseating} guests are`} seated at a table you removed. They will need a new seat.`}
              action="Save anyway"
              onConfirm={() => {
                setUnseating(undefined)
                void save(unseating)
              }}
              onCancel={() => setUnseating(undefined)}
              cancel="Keep editing"
            />
          )}
          {error && <ErrorText>{error}</ErrorText>}
          {/* A fixed height, so the plan never jumps while a table is dragged. */}
          <View style={styles.footer}>
            <View style={styles.status}>
              {problems[0] ? (
                <Txt accessibilityRole="alert" tone="error" size={14} numberOfLines={3}>
                  {problems[0].message}
                </Txt>
              ) : (
                <Txt size={14}>{tables.length === 0 ? 'Add your first table.' : 'Every table fits.'}</Txt>
              )}
            </View>
            <Button label="Save plan" onPress={() => save()} busy={busy} disabled={problems.length > 0 || !changed} />
          </View>
        </>
      }
    >
      {view === 'plan' ? (
        <>
          <PlanCanvas
            rules={rules}
            tables={tables}
            selected={selected}
            problems={problemKeys}
            onPress={setSelected}
            onPressFloor={() => setSelected(undefined)}
            onMove={move}
            onDrag={drag}
            toolbar={toolbar}
          />
          {/* One row: tools for the chosen table, or else tables to add. It scrolls sideways. */}
          <ScrollView horizontal style={styles.tools} contentContainerStyle={styles.toolRow} keyboardShouldPersistTaps="handled">
            {table && type ? (
              <>
                {type.shape === 'rectangular' && (
                  <>
                    <Button label="Turn left" onPress={() => turn(-15)} quiet />
                    <Button label="Turn right" onPress={() => turn(15)} quiet />
                  </>
                )}
                <Button label="Edit" onPress={() => setView('list')} quiet />
                <Button label="Remove" onPress={remove} removes />
                <Button label="Done" onPress={() => setSelected(undefined)} quiet />
              </>
            ) : (
              addButtons
            )}
          </ScrollView>
        </>
      ) : (
        <PlanList toolbar={toolbar}>
          {table && type ? (
            <>
              <Button label="All tables" onPress={() => setSelected(undefined)} quiet />
              <Card>
                <Txt bold>
                  {type.name}, {type.seats} seats
                </Txt>
                <Txt size={14}>
                  Its middle is {mmToMetres(table.xMm)} m from the left wall and {mmToMetres(table.yMm)} m from the top wall,
                  turned {table.rotationDegrees}°.
                </Txt>
                <Field
                  label="Table name"
                  value={table.label}
                  onChangeText={(label) => change(table.key, () => ({ label }))}
                  maxLength={30}
                />
                <Choice title="Move by" label="Move by" options={steps} value={step} onChange={setStep} />
                <View style={styles.row}>
                  <Button label="Left" onPress={() => nudge(-1, 0)} quiet />
                  <Button label="Right" onPress={() => nudge(1, 0)} quiet />
                  <Button label="Up" onPress={() => nudge(0, -1)} quiet />
                  <Button label="Down" onPress={() => nudge(0, 1)} quiet />
                </View>
                {type.shape === 'rectangular' && (
                  <View style={styles.row}>
                    <Button label="Turn left 15°" onPress={() => turn(-15)} quiet />
                    <Button label="Turn right 15°" onPress={() => turn(15)} quiet />
                  </View>
                )}
                <Button label={`Remove ${name}`} onPress={remove} removes />
              </Card>
            </>
          ) : (
            <>
              {problems.length > 1 && (
                <Card>
                  <Txt bold>{problems.length} problems to fix</Txt>
                  {problems.map(({ message }) => (
                    <Txt key={message} tone="error">
                      {message}
                    </Txt>
                  ))}
                </Card>
              )}
              {rules.tableTypes.length === 0 && <Txt>Your venue hasn’t added its tables yet.</Txt>}
              {addButtons}
              {tables.length > 0 && <Heading>Tables</Heading>}
              <View style={styles.row}>
                {tables.map(({ key, label }) => (
                  <Button key={key} label={label.trim() || 'No name'} onPress={() => setSelected(key)} quiet />
                ))}
              </View>
            </>
          )}
        </PlanList>
      )}
    </PlanPage>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tools: { flexGrow: 0 },
  toolRow: { gap: 8, paddingHorizontal: 12, paddingVertical: 6 },
  footer: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 12 },
  status: { flex: 1 },
})
