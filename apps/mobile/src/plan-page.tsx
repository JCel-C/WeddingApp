import type { ReactNode } from 'react'
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTheme } from './lib/theme'

/** One view that fills the screen, above a short footer that never scrolls away. */
export function PlanPage({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const theme = useTheme()
  return (
    <SafeAreaView edges={['bottom']} style={[styles.fill, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill} keyboardVerticalOffset={90}>
        <View style={styles.fill}>{children}</View>
        {footer && <View style={[styles.footer, { borderColor: theme.line, backgroundColor: theme.surface }]}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

/** The list that can stand in for the plan, with the same row of tabs above it. */
export function PlanList({ toolbar, children }: { toolbar: ReactNode; children: ReactNode }) {
  return (
    <>
      <View style={styles.toolbar}>{toolbar}</View>
      <ScrollView testID="plan-list" contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  toolbar: { flexDirection: 'row', paddingHorizontal: 12, paddingBottom: 6 },
  content: { gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  footer: { gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1 },
})
