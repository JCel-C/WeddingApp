import { supplyColumns, toSupply } from '@repo/core'
import { notFound } from 'next/navigation'
import { venuePage } from '../../../../../lib/venue-page'
import { DeleteButton } from '../../save'
import { SupplyForm } from '../../supply-form'

export default async function SupplyPage({ params }: PageProps<'/venue/[slug]/supplies/[id]'>) {
  const { slug, id } = await params
  const { client, venue } = await venuePage(slug, 'setup')
  const list = `/venue/${slug}/supplies`
  const url = `/api/venues/${venue.id}/supplies`
  if (id === 'new') {
    return (
      <>
        <h1 className="text-2xl break-words">Add supply</h1>
        <SupplyForm url={url} then={list} />
      </>
    )
  }

  const { data } = await client.from('supply_items').select(supplyColumns).eq('venue_id', venue.id).eq('id', id).maybeSingle()
  if (!data) notFound()
  return (
    <>
      <h1 className="text-2xl break-words">{data.name}</h1>
      <p>Weddings that already have this keep their own copy, so change it there too if you need to.</p>
      <SupplyForm url={url} supply={toSupply(data)} then={list} />
      <DeleteButton url={`${url}/${data.id}`} label="Delete supply" then={list} />
    </>
  )
}
