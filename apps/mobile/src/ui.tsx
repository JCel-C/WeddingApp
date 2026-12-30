import type { IconName } from '@repo/brand'
import { useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Icon, IconMark } from './icon'
import { useHasBar } from './lib/bar'
import { fontStyle, titleStyle, useTheme } from './lib/theme'
import type { Loaded } from './lib/use-load'

type Tone = 'text' | 'mutedText' | 'primaryText' | 'onPrimary' | 'onAccent' | 'error'

/** All text goes through here, so it always has the venue's font. */
export function Txt({
  tone = 'text',
  size = 16,
  bold = false,
  style,
  ...props
}: TextProps & { tone?: Tone; size?: number; bold?: boolean }) {
  const theme = useTheme()
  return (
    <Text
      {...props}
      style={[{ color: theme[tone], fontSize: size }, fontStyle(theme.font, bold ? 'bold' : 'regular'), style]}
    />
  )
}

export function Heading({ children, large = false }: { children: ReactNode; large?: boolean }) {
  const { font } = useTheme()
  return (
    <Txt
      accessibilityRole="header"
      tone="primaryText"
      bold
      size={large ? 28 : 18}
      style={large && titleStyle(font, 28)}
    >
      {children}
    </Txt>
  )
}

/** A scrolling page that keeps the focused field above the keyboard. */
export function Page({
  children,
  onRefresh,
  refreshing = false,
  centred = false,
  top = false,
}: {
  children: ReactNode
  onRefresh?: () => void
  refreshing?: boolean
  centred?: boolean
  /** Leaves room for the status bar, on screens without a header. */
  top?: boolean
}) {
  const theme = useTheme()
  // The bar at the bottom already stays clear of the phone's own buttons.
  const below = useHasBar() ? [] : (['bottom'] as const)
  return (
    <SafeAreaView edges={top ? ['top', ...below] : below} style={[styles.fill, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill} keyboardVerticalOffset={top ? 0 : 90}>
        <ScrollView
          contentContainerStyle={[styles.page, centred && styles.centred]}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh && <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primaryText} />
          }
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

export function Card({ children }: { children: ReactNode }) {
  const theme = useTheme()
  return (
    <View style={[styles.card, styles.raised, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      {children}
    </View>
  )
}

/** A short state, such as "Coming". The words always say it, never only the colour. */
export function Pill({ children, strong = false }: { children: string; strong?: boolean }) {
  const theme = useTheme()
  return (
    <View style={[styles.pill, { backgroundColor: strong ? theme.tint : theme.background }]}>
      <Txt size={13} bold={strong} tone={strong ? 'primaryText' : 'mutedText'}>
        {children}
      </Txt>
    </View>
  )
}

/** A card made of rows. */
export function Rows({ children }: { children: ReactNode }) {
  return (
    <Card>
      <View style={styles.rows}>{children}</View>
    </Card>
  )
}

/** One line of a list that opens something. */
export function Row({
  label,
  icon,
  last = false,
  onPress,
}: {
  label: string
  icon: IconName
  last?: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !last && { borderBottomWidth: 1, borderColor: theme.line },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size={20} />
      <Txt style={styles.fill}>{label}</Txt>
      <Icon name="next" size={16} colour={theme.mutedText} />
    </Pressable>
  )
}

/** Opens a screen, and says how things stand there. */
export function Tile({
  icon,
  title,
  value,
  detail,
  part,
  alarm = false,
  onPress,
}: {
  icon: IconName
  title: string
  value: string
  detail?: string
  /** How much is done, from 0 to 1. */
  part?: number
  /** Marks the detail as something that went wrong. */
  alarm?: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${[title, value, detail].filter(Boolean).join('. ')}.`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        styles.raised,
        { backgroundColor: theme.surface, borderColor: theme.line },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.tileTop}>
        <IconMark name={icon} />
        <Txt size={14} tone="mutedText" bold style={styles.fill}>
          {title}
        </Txt>
      </View>
      <Txt size={18} bold tone="primaryText">
        {value}
      </Txt>
      {part !== undefined && (
        <View style={[styles.track, { backgroundColor: theme.tint }]}>
          <View style={[styles.done, { backgroundColor: theme.primaryText, width: `${part * 100}%` }]} />
        </View>
      )}
      {detail && (
        <Txt size={13} tone={alarm ? 'error' : 'mutedText'}>
          {detail}
        </Txt>
      )}
    </Pressable>
  )
}

export function Button({
  label,
  icon,
  onPress,
  busy = false,
  quiet = false,
  removes = false,
  disabled = false,
}: {
  label: string
  icon?: IconName
  onPress: () => void
  busy?: boolean
  /** For anything that isn't the screen's main action. */
  quiet?: boolean
  /** For what takes something away: no fill, in the colour of errors. */
  removes?: boolean
  disabled?: boolean
}) {
  const theme = useTheme()
  const tone = removes ? 'error' : quiet || disabled ? 'primaryText' : 'onPrimary'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        !removes && { backgroundColor: quiet || disabled ? theme.tint : theme.primary },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={theme[tone]} />
      ) : (
        <>
          {icon && <Icon name={icon} size={18} colour={theme[tone]} />}
          <Txt tone={tone} bold style={styles.centre}>
            {label}
          </Txt>
        </>
      )}
    </Pressable>
  )
}

export function Field({ label, hint, style, ...props }: TextInputProps & { label: string; hint?: string }) {
  const theme = useTheme()
  const [focused, setFocused] = useState(false)
  return (
    <View style={styles.field}>
      <Txt bold size={14}>
        {label}
      </Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.mutedText}
        {...props}
        onFocus={(event) => {
          setFocused(true)
          props.onFocus?.(event)
        }}
        onBlur={(event) => {
          setFocused(false)
          props.onBlur?.(event)
        }}
        style={[
          styles.input,
          {
            borderColor: focused ? theme.primaryText : theme.control,
            backgroundColor: theme.surface,
            color: theme.text,
          },
          fontStyle(theme.font),
          style,
        ]}
      />
      {hint && (
        <Txt tone="mutedText" size={13}>
          {hint}
        </Txt>
      )}
    </View>
  )
}

interface Options<T extends string> {
  /** Read aloud. */
  label: string
  /** Shown above the options. */
  title?: string
  options: Record<T, string>
}

/** A row of options, where one is chosen. */
export function Choice<T extends string>({
  value,
  onChange,
  ...props
}: Options<T> & { value: T | undefined; onChange: (value: T) => void }) {
  return <Chips {...props} role="radio" isChosen={(option) => option === value} onPress={onChange} />
}

/** Switches between views that each need the whole screen. */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  const theme = useTheme()
  return (
    <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: theme.tint }]}>
      {(Object.keys(options) as T[]).map((option) => {
        const chosen = option === value
        return (
          <Pressable
            key={option}
            accessibilityRole="tab"
            accessibilityLabel={options[option]}
            accessibilityState={{ selected: chosen }}
            aria-selected={chosen}
            onPress={() => onChange(option)}
            style={[styles.tab, chosen && { backgroundColor: theme.primary }]}
          >
            <Txt tone={chosen ? 'onPrimary' : 'primaryText'} bold size={14} numberOfLines={1}>
              {options[option]}
            </Txt>
          </Pressable>
        )
      })}
    </View>
  )
}

/** A row of options, where any number are chosen. */
export function Choices<T extends string>({
  values,
  onChange,
  ...props
}: Options<T> & { values: T[]; onChange: (values: T[]) => void }) {
  const toggle = (option: T) =>
    onChange(values.includes(option) ? values.filter((value) => value !== option) : [...values, option])
  return <Chips {...props} role="checkbox" isChosen={(option) => values.includes(option)} onPress={toggle} />
}

function Chips<T extends string>({
  label,
  title,
  options,
  role,
  isChosen,
  onPress,
}: Options<T> & { role: 'radio' | 'checkbox'; isChosen: (option: T) => boolean; onPress: (option: T) => void }) {
  const theme = useTheme()
  return (
    <View style={styles.field}>
      {title && (
        <Txt bold size={14}>
          {title}
        </Txt>
      )}
      <View role={role === 'radio' ? 'radiogroup' : 'group'} accessibilityLabel={label} style={styles.choices}>
        {(Object.keys(options) as T[]).map((option) => {
          const chosen = isChosen(option)
          return (
            <Pressable
              key={option}
              accessibilityRole={role}
              accessibilityLabel={options[option]}
              accessibilityState={{ checked: chosen }}
              aria-checked={chosen}
              onPress={() => onPress(option)}
              style={[
                styles.choice,
                {
                  borderColor: chosen ? theme.primary : theme.control,
                  backgroundColor: chosen ? theme.primary : theme.surface,
                },
              ]}
            >
              <Txt tone={chosen ? 'onPrimary' : 'text'} size={14} bold={chosen}>
                {options[option]}
              </Txt>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <Txt accessibilityRole="alert" tone="error">
      {children}
    </Txt>
  )
}

/** Asks before doing something that can't be undone. */
export function Confirm({
  message,
  action,
  onConfirm,
  onCancel,
  cancel = 'Go back',
  busy,
}: {
  message: string
  action: string
  onConfirm: () => void
  onCancel: () => void
  cancel?: string
  busy?: boolean
}) {
  const theme = useTheme()
  return (
    <View style={[styles.confirm, { backgroundColor: theme.surface, borderColor: theme.error }]}>
      <Txt accessibilityRole="alert">{message}</Txt>
      <Button label={action} onPress={onConfirm} busy={busy} />
      <Button label={cancel} onPress={onCancel} quiet />
    </View>
  )
}

/**
 * The loading, error and no-connection states that every screen shares.
 * Null when there is something to show.
 */
export function Waiting({ loaded, what }: { loaded: Loaded<unknown>; what: string }) {
  const theme = useTheme()
  if (loaded.data !== undefined) return null
  if (!loaded.problem) {
    return (
      <View style={[styles.waiting, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" accessibilityLabel={`Loading ${what}`} color={theme.primaryText} />
      </View>
    )
  }
  const offline = loaded.problem === 'offline'
  return (
    <View style={[styles.waiting, { backgroundColor: theme.background }]}>
      <Heading>{offline ? 'No connection' : 'Something went wrong'}</Heading>
      <ErrorText>
        {offline ? `Check your connection to see ${what}.` : `We couldn’t load ${what}. Please try again.`}
      </ErrorText>
      <Button label="Try again" onPress={loaded.refresh} busy={loaded.busy} />
    </View>
  )
}

/** Shown above older data when it couldn't be refreshed. */
export function StaleNotice({ loaded }: { loaded: Loaded<unknown> }) {
  if (loaded.data === undefined || !loaded.problem) return null
  return (
    <Card>
      <Txt accessibilityRole="alert">
        {loaded.problem === 'offline'
          ? 'No connection. This is what we last loaded.'
          : 'We couldn’t refresh this. It is what we last loaded.'}
      </Txt>
      <Button label="Try again" onPress={loaded.refresh} busy={loaded.busy} quiet />
    </Card>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centre: { textAlign: 'center', flexShrink: 1 },
  page: { gap: 16, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  centred: { flexGrow: 1, justifyContent: 'center' },
  raised: { boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04), 0 6px 18px rgba(0, 0, 0, 0.05)' },
  card: { gap: 14, padding: 18, borderWidth: 1, borderRadius: 20 },
  confirm: { gap: 12, padding: 16, borderWidth: 1, borderRadius: 16 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  rows: { marginVertical: -12 },
  row: { minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 14 },
  // At least 48 points high, so it is easy to tap.
  button: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 14,
  },
  // Two beside each other, and a last one alone fills the row.
  tile: { flexGrow: 1, flexBasis: '45%', gap: 8, padding: 14, borderWidth: 1, borderRadius: 20 },
  tileTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  done: { height: 6, borderRadius: 3 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.6 },
  field: { gap: 6 },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    borderWidth: 1.5,
    borderRadius: 14,
  },
  tabs: { flex: 1, flexDirection: 'row', gap: 2, padding: 3, borderRadius: 14 },
  tab: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: 11,
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1, borderRadius: 22 },
  waiting: { flex: 1, justifyContent: 'center', gap: 16, padding: 24 },
})
