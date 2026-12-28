import { Screen } from '../../ui'

/** The same for every link that doesn't work, so it gives nothing away. */
export default function LinkNotFound() {
  return (
    <Screen title="This link doesn’t work">
      <p>Check that you opened the whole link, or ask the couple to send you a new one.</p>
    </Screen>
  )
}
