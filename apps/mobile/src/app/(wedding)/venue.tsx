import type { IconName } from '@repo/brand'
import { hasVenueDetails, mapLink, venueContacts, venueParts } from '@repo/core'
import { useCallback, useState } from 'react'
import { Image, Linking, StyleSheet, View } from 'react-native'
import { readVenueDetails } from '../../lib/data'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { Button, Card, ErrorText, Heading, Page, Row, StaleNotice, Txt, Waiting } from '../../ui'

const contactIcons: Record<string, IconName> = { Phone: 'phone', Email: 'mail', Website: 'website' }

/** What the venue published about itself. Guests see the same on their invitation. */
export default function VenueScreen() {
  const { wedding } = useWedding()
  const { venueId } = wedding
  const loaded = useLoad(useCallback(() => readVenueDetails(venueId), [venueId]), { live: true })
  const [failed, setFailed] = useState(false)
  if (!loaded.data) return <Waiting loaded={loaded} what="your venue" />
  const details = loaded.data

  function open(link: string) {
    setFailed(false)
    Linking.openURL(link).catch(() => setFailed(true))
  }

  return (
    <Page>
      {wedding.cover && <Image source={{ uri: wedding.cover }} style={styles.cover} accessibilityIgnoresInvertColors />}
      <Heading large>{wedding.venueName}</Heading>
      <StaleNotice loaded={loaded} />
      {!hasVenueDetails(details) && <Txt>Your venue hasn’t added its details yet.</Txt>}
      {details.about !== '' && <Txt>{details.about}</Txt>}
      {details.address !== '' && (
        <Card>
          <Heading>Address</Heading>
          <Txt>{details.address}</Txt>
          <Button label="Open in Maps" onPress={() => open(mapLink(details.address))} quiet />
        </Card>
      )}
      {venueContacts(details).length > 0 && (
        <Card>
          <Heading>Contact</Heading>
          <View>
            {venueContacts(details).map(({ label, text, href }, index, all) => (
              <Row key={label} icon={contactIcons[label] ?? 'message'} label={`${label}: ${text}`} onPress={() => open(href)} last={index === all.length - 1} />
            ))}
          </View>
        </Card>
      )}
      {failed && <ErrorText>That didn’t open on this phone.</ErrorText>}
      {venueParts(details).map(({ title, text }) => (
        <Card key={title}>
          <Heading>{title}</Heading>
          <Txt>{text}</Txt>
        </Card>
      ))}
      {hasVenueDetails(details) && (
        <Txt size={14} tone="mutedText">
          Your guests see this on their invitation too. Ask your venue if something is wrong.
        </Txt>
      )}
    </Page>
  )
}

const styles = StyleSheet.create({ cover: { width: '100%', height: 190, borderRadius: 24 } })
