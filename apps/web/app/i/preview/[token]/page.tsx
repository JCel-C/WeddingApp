import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { invitedToSchema } from '@repo/core'
import { findPreview } from '../../../../lib/guest-links'
import { Invitation } from '../../invitation'

export const metadata: Metadata = {
  title: 'Preview of your invitation',
  icons: [],
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

/** What the couple's guests see, without any guest in it. The link works for an hour. */
export default async function PreviewPage({ params, searchParams }: PageProps<'/i/preview/[token]'>) {
  const asked = invitedToSchema.safeParse((await searchParams).for)
  const wedding = await findPreview((await params).token, asked.success ? asked.data : 'both')
  if (!wedding) notFound()
  return (
    <main>
      <Invitation {...wedding} guests={['guest']} calendar={null} doors>
        <h2 className="text-center text-3xl text-primary-text">This is a preview</h2>
        <p className="text-center">Your guests reply here. Each household sees its own names and dishes.</p>
      </Invitation>
    </main>
  )
}
