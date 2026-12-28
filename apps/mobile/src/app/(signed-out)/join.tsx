import { useRouter } from 'expo-router'
import { JoinForm } from '../../join-form'
import { Button, Heading, Page } from '../../ui'

export default function JoinScreen() {
  const router = useRouter()
  const back = () => router.dismissTo('/sign-in')
  return (
    <Page centred top>
      <Heading large>Accept your invitation</Heading>
      <JoinForm onSignInFailed={back} />
      <Button label="Go back" onPress={back} quiet />
    </Page>
  )
}
