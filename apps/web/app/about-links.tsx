import { feedbackLink } from '@repo/core'
import Link from 'next/link'

/** Links to the privacy notice and, where an address is set, to send feedback. */
export function AboutLinks({ from, privacy = '/privacy' }: { from: 'venue' | 'couple' | 'guest'; privacy?: string }) {
  const address = process.env.NEXT_PUBLIC_FEEDBACK_EMAIL
  return (
    <footer className="flex flex-wrap gap-x-6 text-sm print:hidden">
      <Link href={privacy} className="py-3 underline">
        Privacy
      </Link>
      {address && (
        <a href={feedbackLink(address, from)} className="py-3 underline">
          Send feedback
        </a>
      )}
    </footer>
  )
}
