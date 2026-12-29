import { type ReactNode } from 'react'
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
  return <Text {...props} style={[{ color: theme[tone], fontSize: size }, fontStyle(theme.font, bold ? 'bold' : 'regular'), style]} />
}

export function Heading({ children, large = false }: { children: ReactNode; large?: boolean }) {
  const { font } = useTheme()
  return (
    <Txt accessibilityRole="header" tone="primaryText" bold size={large ? 30 : 20} style={large && titleStyle(font, 30)}>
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
  return (
    <SafeAreaView edges={top ? ['top', 'bottom'] : ['bottom']} style={[styles.fill, { backgroundColor: theme.background }]}>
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
  return <View style={[styles.card, { backgroundColor: useTheme().surface }]}>{children}</View>
}

/** Opens a screen, and says how things stand there. */
export function Tile({
  title,
  value,
  detail,
  part,
  alarm = false,
  onPress,
}: {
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
        { backgroundColor: theme.surface, borderColor: theme.mutedText },
        pressed && styles.pressed,
      ]}
    >
      <Txt size={14} bold>
        {title}
      </Txt>
      <Txt size={18} bold tone="primaryText">
        {value}
      </Txt>
      {part !== undefined && (
        <View style={[styles.track, { borderColor: theme.mutedText }]}>
          <View style={[styles.done, { backgroundColor: theme.primaryText, width: `${part * 100}%` }]} />
        </View>
      )}
      {detail && (
        <Txt size={14} tone={alarm ? 'error' : 'mutedText'}>
          {detail}
        </Txt>
      )}
    </Pressable>
  )
}

export function Button({
  label,
  onPress,
  busy = false,
  quiet = false,
  disabled = false,
}: {
  label: string
  onPress: () => void
  busy?: boolean
  /** For anything that isn't the screen's main action. */
  quiet?: boolean
  disabled?: boolean
}) {
  const theme = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        quiet || disabled
          ? { borderColor: theme.mutedText }
          : { borderColor: theme.primary, backgroundColor: theme.primary },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={quiet ? theme.text : theme.onPrimary} />
      ) : (
        <Txt tone={quiet || disabled ? 'text' : 'onPrimary'} bold>
          {label}
        </Txt>
      )}
    </Pressable>
  )
}

export function Field({ label, hint, style, ...props }: TextInputProps & { label: string; hint?: string }) {
  const theme = useTheme()
  return (
    <View style={styles.field}>
      <Txt bold>{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        {...props}
        style={[
          styles.input,
          { borderColor: theme.mutedText, backgroundColor: theme.surface, color: theme.text },
          fontStyle(theme.font),
          style,
        ]}
      />
      {hint && (
        <Txt tone="mutedText" size={14}>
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
    <View accessibilityRole="tablist" style={[styles.tabs, { borderColor: theme.primary }]}>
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
            <Txt tone={chosen ? 'onPrimary' : 'text'} bold size={14} numberOfLines={1}>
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
      {title && <Txt bold>{title}</Txt>}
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
                { borderColor: chosen ? theme.primary : theme.mutedText },
                chosen && { backgroundColor: theme.primary },
              ]}
            >
              <Txt tone={chosen ? 'onPrimary' : 'text'} size={14}>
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
  return (
    <Card>
      <Txt accessibilityRole="alert">{message}</Txt>
      <Button label={action} onPress={onConfirm} busy={busy} />
      <Button label={cancel} onPress={onCancel} quiet />
    </Card>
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
  page: { gap: 16, padding: 20, paddingBottom: 40 },
  centred: { flexGrow: 1, justifyContent: 'center' },
  card: { gap: 12, padding: 16, borderRadius: 12 },
  // At least 48 points high, so it is easy to tap.
  button: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  // Two beside each other, and a last one alone fills the row.
  tile: { flexGrow: 1, flexBasis: '45%', minHeight: 96, gap: 6, padding: 14, borderWidth: 1, borderRadius: 12 },
  track: { height: 8, borderWidth: 1, borderRadius: 4, overflow: 'hidden' },
  done: { height: 6 },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.6 },
  field: { gap: 4 },
  input: { minHeight: 48, padding: 12, fontSize: 16, borderWidth: 1, borderRadius: 8 },
  tabs: { flex: 1, flexDirection: 'row', borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1, borderRadius: 22 },
  waiting: { flex: 1, justifyContent: 'center', gap: 16, padding: 24 },
})
