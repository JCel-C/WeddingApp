import { icons, type IconName } from '@repo/brand'
import { StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useTheme } from './lib/theme'

/** A picture beside words that already say the same, so screen readers skip it. */
export function Icon({ name, colour, size = 22 }: { name: IconName; colour?: string; size?: number }) {
  const theme = useTheme()
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d={icons[name]} stroke={colour ?? theme.primaryText} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  )
}

/** An icon on a soft patch of the venue's colour. */
export function IconMark({ name }: { name: IconName }) {
  return (
    <View style={[styles.mark, { backgroundColor: useTheme().tint }]}>
      <Icon name={name} size={20} />
    </View>
  )
}

const styles = StyleSheet.create({
  mark: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
})
