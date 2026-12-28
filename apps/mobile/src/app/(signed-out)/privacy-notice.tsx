import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { PrivacyPage } from '../../privacy-page'
import { Button } from '../../ui'

/** Before signing in there is no header, so this brings its own way back. */
export default function SignedOutPrivacyScreen() {
  const router = useRouter()
  return (
    <View style={{ flex: 1 }}>
      <PrivacyPage top />
      <Button label="Back" onPress={() => router.back()} />
    </View>
  )
}
