import { tableReach, type LayoutRules, type LayoutTable, type TableType } from '@repo/core'
import { memo, useCallback, useEffect, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useTheme } from './lib/theme'
import { Txt } from './ui'

/** Tables land on a 5 cm grid, which is finer than a finger can aim. */
const gridMm = 50
const zoomLevels = [1, 1.5, 2.25, 3.5, 5]
/** Room for the walls, so they are never cut off. */
const edge = 10
/** The smallest area to tap, for tables that are drawn small. */
const smallestTarget = 40

export interface PlanTable extends LayoutTable {
  key: string
  /** A few characters, shown under the name. */
  note?: string
}

interface Props {
  rules: LayoutRules
  tables: PlanTable[]
  selected?: string
  /** The keys of tables that break a rule. */
  problems: ReadonlySet<string>
  onPress: (key: string) => void
  onPressFloor?: () => void
  /** Shares a row with the zoom buttons, to leave more of the screen for the plan. */
  toolbar: ReactNode
  /** Without this, tables stay where they are. */
  onMove?: (key: string, xMm: number, yMm: number) => void
  /** Called often while a table is dragged, and with null when that ends. */
  onDrag?: (at: { key: string; xMm: number; yMm: number } | null) => void
}

/**
 * The room, to scale. Screen readers skip it, so every screen that shows it
 * also has a list of the tables.
 */
export function PlanCanvas({ rules, tables, selected, problems, onPress, onPressFloor, onMove, onDrag, toolbar }: Props) {
  const theme = useTheme()
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(0)
  const room = rules.room ?? { widthMm: 1, lengthMm: 1, obstacles: [] }
  const fit = Math.min((size.width - 2 * edge) / room.widthMm, (size.height - 2 * edge) / room.lengthMm)
  // Points on the screen for each millimetre in the room.
  const scale = Math.max(0, fit) * zoomLevels[zoom]!

  // The part of the room in the middle of the view, so it stays there while zooming.
  const centreX = useSharedValue(room.widthMm / 2)
  const centreY = useSharedValue(room.lengthMm / 2)
  const startX = useSharedValue(0)
  const startY = useSharedValue(0)

  const view = { width: size.width, height: size.height, room: { x: room.widthMm, y: room.lengthMm } }
  const within = (value: number, roomMm: number, screen: number) => {
    'worklet'
    const half = (screen / 2 - edge) / scale
    return roomMm <= half * 2 ? roomMm / 2 : Math.min(roomMm - half, Math.max(half, value))
  }

  const pan = usePanGesture({
    minDistance: 4,
    onActivate: () => {
      startX.set(within(centreX.get(), view.room.x, view.width))
      startY.set(within(centreY.get(), view.room.y, view.height))
    },
    onUpdate: (event) => {
      centreX.set(within(startX.get() - event.translationX / scale, view.room.x, view.width))
      centreY.set(within(startY.get() - event.translationY / scale, view.room.y, view.height))
    },
  })
  const position = useAnimatedStyle(() => ({
    transform: [
      { translateX: view.width / 2 - within(centreX.get(), view.room.x, view.width) * scale },
      { translateY: view.height / 2 - within(centreY.get(), view.room.y, view.height) * scale },
    ],
  }))

  function changeZoom(change: number) {
    const table = tables.find(({ key }) => key === selected)
    if (table) {
      centreX.set(table.xMm)
      centreY.set(table.yMm)
    }
    setZoom((level) => Math.min(zoomLevels.length - 1, Math.max(0, level + change)))
  }

  return (
    <View style={styles.fill}>
      <View style={styles.toolbar}>
        {toolbar}
        <ZoomButton label="Zoom out" sign="−" onPress={() => changeZoom(-1)} disabled={zoom === 0} />
        <ZoomButton label="Zoom in" sign="+" onPress={() => changeZoom(1)} disabled={zoom === zoomLevels.length - 1} />
      </View>
      <View
        testID="plan"
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.fill, styles.clip]}
        onLayout={({ nativeEvent: { layout } }: LayoutChangeEvent) => setSize({ width: layout.width, height: layout.height })}
      >
        <GestureDetector gesture={pan}>
          <Pressable style={StyleSheet.absoluteFill} testID="plan-background" onPress={onPressFloor} />
        </GestureDetector>
        {scale > 0 && (
          <Animated.View
            testID="plan-room"
            pointerEvents="box-none"
            style={[styles.room, { width: room.widthMm * scale, height: room.lengthMm * scale }, position]}
          >
            <View pointerEvents="none" style={[styles.walls, { backgroundColor: theme.surface, borderColor: theme.text }]} />
            {room.obstacles.map((obstacle, index) => (
              <View
                key={index}
                pointerEvents="none"
                style={[
                  styles.obstacle,
                  {
                    left: obstacle.xMm * scale,
                    top: obstacle.yMm * scale,
                    width: obstacle.widthMm * scale,
                    height: obstacle.lengthMm * scale,
                    backgroundColor: theme.mutedText,
                  },
                ]}
              >
                <Txt
                  size={10}
                  numberOfLines={1}
                  style={[
                    styles.obstacleLabel,
                    { color: theme.surface },
                    obstacle.lengthMm * scale < 14 && [
                      styles.beside,
                      { color: theme.mutedText },
                      obstacle.yMm > room.lengthMm / 2 ? { bottom: '100%' } : { top: '100%' },
                    ],
                  ]}
                >
                  {obstacle.label}
                </Txt>
              </View>
            ))}
            {tables.map((table) => {
              const type = rules.tableTypes.find(({ id }) => id === table.tableTypeId)
              if (!type) return null
              return (
                <Table
                  key={table.key}
                  id={table.key}
                  label={table.label}
                  note={table.note}
                  xMm={table.xMm}
                  yMm={table.yMm}
                  rotation={table.rotationDegrees}
                  type={type}
                  scale={scale}
                  roomWidth={room.widthMm}
                  roomLength={room.lengthMm}
                  selected={selected === table.key}
                  bad={problems.has(table.key)}
                  onPress={onPress}
                  onMove={onMove}
                  onDrag={onDrag}
                />
              )
            })}
          </Animated.View>
        )}
      </View>
    </View>
  )
}

function ZoomButton({ label, sign, onPress, disabled }: { label: string; sign: string; onPress: () => void; disabled: boolean }) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.zoom, { backgroundColor: theme.tint }, disabled && styles.disabled]}
    >
      <Txt size={22} bold tone="primaryText">
        {sign}
      </Txt>
    </Pressable>
  )
}

interface TableProps extends Pick<Props, 'onPress' | 'onMove' | 'onDrag'> {
  id: string
  label: string
  note?: string
  xMm: number
  yMm: number
  rotation: number
  type: TableType
  scale: number
  roomWidth: number
  roomLength: number
  selected: boolean
  bad: boolean
}

/** Memoised, so dragging one table redraws only the tables it affects. */
const Table = memo(function Table({
  id, label, note, xMm, yMm, rotation, type, scale, roomWidth, roomLength, selected, bad, onPress, onMove, onDrag,
}: TableProps) {
  const theme = useTheme()
  // A drag moves these without redrawing anything else.
  const x = useSharedValue(xMm)
  const y = useSharedValue(yMm)
  const startX = useSharedValue(0)
  const startY = useSharedValue(0)
  useEffect(() => {
    x.set(xMm)
    y.set(yMm)
  }, [x, y, xMm, yMm])

  const tellDrag = useCallback((atX: number, atY: number) => onDrag?.({ key: id, xMm: atX, yMm: atY }), [onDrag, id])
  const begin = useCallback(() => onPress(id), [onPress, id])
  const finish = useCallback(
    (atX: number, atY: number) => {
      onMove?.(id, atX, atY)
      onDrag?.(null)
    },
    [onMove, onDrag, id],
  )

  const drag = usePanGesture({
    enabled: onMove !== undefined,
    minDistance: 4,
    onActivate: () => {
      startX.set(x.get())
      startY.set(y.get())
      scheduleOnRN(begin)
    },
    onUpdate: (event) => {
      const place = (start: number, moved: number, limit: number) =>
        Math.min(limit, Math.max(0, Math.round((start + moved / scale) / gridMm) * gridMm))
      const nextX = place(startX.get(), event.translationX, roomWidth)
      const nextY = place(startY.get(), event.translationY, roomLength)
      if (nextX === x.get() && nextY === y.get()) return
      x.set(nextX)
      y.set(nextY)
      scheduleOnRN(tellDrag, nextX, nextY)
    },
    onDeactivate: (event) => {
      if (event.canceled) {
        x.set(startX.get())
        y.set(startY.get())
      }
      scheduleOnRN(finish, x.get(), y.get())
    },
  })

  const reach = tableReach({ ...type, rotationDegrees: rotation })
  const width = Math.max(smallestTarget, reach.xMm * 2 * scale)
  const height = Math.max(smallestTarget, reach.yMm * 2 * scale)
  const position = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() * scale - width / 2 }, { translateY: y.get() * scale - height / 2 }],
  }))
  const colour = bad ? theme.error : selected ? theme.primary : theme.mutedText

  return (
    <GestureDetector gesture={drag}>
      <Animated.View testID={`plan-table ${label}`} style={[styles.table, { width, height, zIndex: selected ? 1 : 0 }, position]}>
        <Pressable onPress={begin} style={styles.target}>
          <View
            testID={`plan-shape ${label}`}
            style={[
              styles.shape,
              {
                width: type.widthMm * scale,
                height: type.lengthMm * scale,
                borderRadius: type.shape === 'round' ? (type.widthMm * scale) / 2 : 2,
                transform: [{ rotate: `${rotation}deg` }],
                backgroundColor: selected ? theme.primary : theme.background,
                borderColor: colour,
                borderWidth: bad ? 3 : 1.5,
                borderStyle: bad ? 'dashed' : 'solid',
              },
            ]}
          />
          <Txt size={12} bold numberOfLines={1} tone={selected ? 'onPrimary' : bad ? 'error' : 'text'}>
            {/* “Table 12” is too long for a small circle. */}
            {bad && '! '}
            {label.replace(/^table\s+(?=\S)/i, '')}
          </Txt>
          {note && <Txt size={10}>{note}</Txt>}
        </Pressable>
      </Animated.View>
    </GestureDetector>
  )
})

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
  room: { position: 'absolute', left: 0, top: 0 },
  walls: { ...StyleSheet.absoluteFill, margin: -2, borderWidth: 2 },
  obstacle: { position: 'absolute', justifyContent: 'center' },
  obstacleLabel: { textAlign: 'center' },
  // Too thin for its name, as a door often is.
  beside: { position: 'absolute', left: 0, right: 0 },
  table: { position: 'absolute', left: 0, top: 0 },
  target: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  shape: { position: 'absolute' },
  toolbar: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 6 },
  zoom: { width: 50, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  disabled: { opacity: 0.6 },
})
