import { useEffect, useState, type ReactNode } from 'react'
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTheme } from './lib/theme'

/** The plan stays in view at the top, and the rest scrolls below it. */
export function PlanPage({ plan, footer, children }: { plan: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const theme = useTheme()
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const listeners = [
      Keyboard.addListener('keyboardDidShow', () => setTyping(true)),
      Keyboard.addListener('keyboardDidHide', () => setTyping(false)),
    ]
    return () => listeners.forEach((listener) => listener.remove())
  }, [])

  return (
    <SafeAreaView edges={['bottom']} style={[styles.fill, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill} keyboardVerticalOffset={90}>
        {/* Makes way for the keyboard. */}
        <View style={typing ? styles.away : styles.plan}>{plan}</View>
        <ScrollView style={styles.rest} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer && !typing && <View style={[styles.footer, { borderColor: theme.mutedText }]}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  plan: { flex: 6 },
  away: { height: 0, overflow: 'hidden' },
  rest: { flex: 5 },
  content: { gap: 16, padding: 20 },
  footer: { gap: 8, paddingHorizontal: 20, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
})
