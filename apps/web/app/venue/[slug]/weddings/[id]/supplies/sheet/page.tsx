import { formatMoment, formatPlainDate, supplyCategoryLabels, supplyStatusLabels } from '@repo/core'
import { notFound } from 'next/navigation'
import { readSupplies } from '../../../../../../../lib/supplies'
import { venuePage } from '../../../../../../../lib/venue-page'
import { cell, heading, Paper } from '../../../../paper'
import { basedOn } from '../summary'

/** For checking deliveries. It shows the list at the moment it is opened. */
export default async function SupplySheet({ params }: PageProps<'/venue/[slug]/weddings/[id]/supplies/sheet'>) {
  const { slug, id } = await params
  const { client, venue } = await venuePage(slug)
  const { data: wedding } = await client
    .from('weddings')
    .select('couple_names, wedding_date, rooms (name)')
    .eq('venue_id', venue.id)
    .eq('id', id)
    .maybeSingle()
  if (!wedding) notFound()
  const overview = await readSupplies(client, venue, { id, date: wedding.wedding_date })
  return (
    <Paper
      title={`Supply sheet: ${wedding.couple_names}`}
      back={{ href: `/venue/${slug}/weddings/${id}/supplies`, label: 'Back to supplies' }}
      head={
        <>
          <p>
            {formatPlainDate(wedding.wedding_date)}, {venue.name}
            {wedding.rooms && `, ${wedding.rooms.name}`}
          </p>
          <p>
            <strong>As it stood on {formatMoment(new Date(), venue.time_zone)}.</strong> {basedOn(overview)}
          </p>
        </>
      }
    >
      {overview.groups.map(({ category, supplies }) => (
        <section key={category}>
          <h2 className={heading}>{supplyCategoryLabels[category]}</h2>
          <table className="w-full table-fixed border-collapse text-sm">
            <thead>
              <tr>
                <th scope="col" className={`${cell} w-[28%]`}>Item</th>
                <th scope="col" className={cell}>Needed</th>
                <th scope="col" className={cell}>Ordered</th>
                <th scope="col" className={`${cell} w-[20%]`}>Supplier</th>
                <th scope="col" className={cell}>Order by</th>
                <th scope="col" className={cell}>Status</th>
              </tr>
            </thead>
            <tbody>
              {supplies.map((supply) => (
                <tr key={supply.id} className="break-inside-avoid">
                  <td className={cell}>{supply.name}</td>
                  <td className={cell}>{supply.needed}</td>
                  <td className={cell}>
                    {supply.ordered ?? 'None'}
                    {supply.short > 0 && <strong className="block">{supply.short} too few</strong>}
                  </td>
                  <td className={cell}>{supply.supplier || 'Not chosen'}</td>
                  <td className={cell}>{formatPlainDate(supply.orderBy)}</td>
                  <td className={cell}>
                    {supplyStatusLabels[supply.status]}
                    {supply.late && <strong className="block">Late</strong>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </Paper>
  )
}
