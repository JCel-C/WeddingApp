import { finalNumbers, guestsWithNeeds } from '@repo/core'
import { NumbersTables } from '../../../numbers-tables'
import { readVersion } from '../read-version'
import { cell, heading, Sheet } from '../sheet'

export default async function KitchenSheet({ params }: PageProps<'/venue/[slug]/weddings/[id]/versions/[number]/kitchen'>) {
  const version = await readVersion(await params)
  const guests = guestsWithNeeds(version.snapshot)
  return (
    <Sheet title="Kitchen sheet" version={version}>
      <NumbersTables numbers={finalNumbers(version.snapshot)} />
      <h2 className={heading}>Guests with a dietary need or allergy ({guests.length})</h2>
      {guests.length === 0 ? (
        <p>No guest gave a dietary need or an allergy.</p>
      ) : (
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-xl table-fixed border-collapse text-sm print:min-w-0">
            <thead>
              <tr>
                <th scope="col" className={`${cell} w-[17%]`}>Table</th>
                <th scope="col" className={`${cell} w-[7%]`}>Seat</th>
                <th scope="col" className={`${cell} w-[18%]`}>Guest</th>
                <th scope="col" className={`${cell} w-[16%]`}>Dishes</th>
                <th scope="col" className={`${cell} w-[14%]`}>Needs</th>
                <th scope="col" className={cell}>Allergies, in the guest’s own words</th>
              </tr>
            </thead>
            <tbody>
              {guests.map((guest) => (
                <tr key={guest.id} className="break-inside-avoid">
                  <td className={cell}>{guest.table}</td>
                  <td className={cell}>{guest.seat}</td>
                  <td className={cell}>
                    {guest.name}
                    {guest.ageGroup === 'child' && ' (child)'}
                  </td>
                  <td className={cell}>{guest.dishes.join(', ')}</td>
                  <td className={cell}>{guest.needs.join(', ')}</td>
                  <td className={`${cell} font-bold whitespace-pre-wrap`}>{guest.allergyText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Sheet>
  )
}
