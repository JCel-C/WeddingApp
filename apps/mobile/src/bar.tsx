import type { IconName } from '@repo/brand'
import { usePathname, useRouter, type Href } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from './icon'
import { useTheme } from './lib/theme'
import { Txt } from './ui'

const parts: { label: string; href: Href & string; icon: IconName }[] = [
  { label: 'Home', href: '/', icon: 'home' },
  { label: 'Guests', href: '/guests', icon: 'people' },
  { label: 'Room plan', href: '/plan', icon: 'plan' },
  { label: 'Invitation', href: '/invitation', icon: 'mail' },
  { label: 'Costs', href: '/costs', icon: 'money' },
]

/** The room plan needs the whole screen, so it has a way back and no bar. */
export const hasBar = (path: string) => path !== '/plan' && parts.some(({ href }) => href === path)

/** The main parts, always within reach of a thumb. */
export function Bar() {
  const theme = useTheme()
  const router = useRouter()
  const path = usePathname()
  const { bottom } = useSafeAreaInsets()

  function open(href: Href & string) {
    if (href === path) return
    // Home stays underneath, so going back always leads there.
    if (href === '/') router.dismissTo('/')
    else if (path === '/' || href === '/plan') router.push(href)
    else router.replace(href)
  }

  return (
    <View role="navigation" accessibilityLabel="Main" style={[styles.bar, { backgroundColor: theme.surface, borderColor: theme.line, paddingBottom: bottom + 6 }]}>
      {parts.map(({ label, href, icon }) => {
        const here = href === path
        return (
          <Pressable
            key={href}
            accessibilityRole="link"
            accessibilityLabel={label}
            accessibilityState={{ selected: here }}
            aria-current={here ? 'page' : undefined}
            onPress={() => open(href)}
            style={({ pressed }) => [styles.part, pressed && styles.pressed]}
          >
            <View style={[styles.mark, here && { backgroundColor: theme.tint }]}>
              <Icon name={icon} colour={here ? theme.primaryText : theme.mutedText} />
            </View>
            <Txt size={11} bold={here} tone={here ? 'primaryText' : 'mutedText'} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {label}
            </Txt>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingTop: 6, paddingHorizontal: 6, borderTopWidth: 1 },
  part: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', gap: 2 },
  mark: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 16 },
  pressed: { opacity: 0.6 },
})
