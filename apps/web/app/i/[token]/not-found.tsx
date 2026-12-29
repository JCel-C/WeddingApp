import { Screen } from '../../ui'

/**
 * The same for every link that doesn't work, so it gives nothing away. It has no
 * logo, because Next.js sends this page along with every venue's guest page.
 */
export default function LinkNotFound() {
  return (
    <Screen title="This link doesn’t work" logo={false}>
      <p>Check that you opened the whole link, or ask the couple to send you a new one.</p>
    </Screen>
  )
}
