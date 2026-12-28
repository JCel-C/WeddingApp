import { privacyNotice } from '@repo/core'
import { StyleSheet, View } from 'react-native'
import { Heading, Page, Txt } from './ui'

export function PrivacyPage({ top = false }: { top?: boolean }) {
  return (
    <Page top={top}>
      <Heading large>{privacyNotice.title}</Heading>
      <Txt bold>{privacyNotice.draft}</Txt>
      {privacyNotice.sections.map(({ heading, text }) => (
        <View key={heading} style={styles.section}>
          <Heading>{heading}</Heading>
          {text.map((paragraph) => (
            <Txt key={paragraph}>{paragraph}</Txt>
          ))}
        </View>
      ))}
    </Page>
  )
}

const styles = StyleSheet.create({ section: { gap: 8 } })
