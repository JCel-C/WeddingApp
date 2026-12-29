import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { findPreview } from '../../../../lib/guest-links'
import { Invitation } from '../../invitation'

export const metadata: Metadata = {
  title: 'Preview of your invitation',
  icons: [],
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

/** What the couple's guests see, without any guest in it. The link works for an hour. */
export default async function PreviewPage({ params }: PageProps<'/i/preview/[token]'>) {
  const wedding = await findPreview((await params).token)
  if (!wedding) notFound()
  return (
    <main>
      <Invitation {...wedding} guests={['guest']} calendar={null}>
        <h2 className="text-center text-3xl text-primary-text">This is a preview</h2>
        <p className="text-center">Your guests reply here. Each household sees its own names and dishes.</p>
      </Invitation>
    </main>
  )
}
