import { mmToMetres, printScale, tablesToSet } from '@repo/core'
import { RoomPlan } from '../../../../../rooms/[id]/room-plan'
import { readVersion } from '../read-version'
import { cell, heading, Sheet } from '../sheet'

/** What is left of an A4 page after its margins, the heading, and labels that reach past a wall. */
const paper = { widthMm: 176, lengthMm: 190 }

export default async function SetupSheet({ params }: PageProps<'/venue/[slug]/weddings/[id]/versions/[number]/setup'>) {
  const version = await readVersion(await params)
  const { room } = version.snapshot.rules
  const { tables, types } = tablesToSet(version.snapshot)
  return (
    <Sheet title="Setup sheet" version={version}>
      {room && (
        <div className="break-inside-avoid">
          <RoomPlan {...room} tables={tables} scale={printScale(room, paper)} />
        </div>
      )}
      <h2 className={heading}>Tables needed</h2>
      <table className="w-full table-fixed border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className={cell}>Kind</th>
            <th scope="col" className={cell}>Size</th>
            <th scope="col" className={cell}>Seats each</th>
            <th scope="col" className={cell}>Tables needed</th>
          </tr>
        </thead>
        <tbody>
          {types.map((type) => (
            <tr key={type.id} className="break-inside-avoid">
              <td className={cell}>{type.name}</td>
              <td className={cell}>
                {type.shape === 'round'
                  ? `Round, ${mmToMetres(type.widthMm)} m`
                  : `${mmToMetres(type.widthMm)} m by ${mmToMetres(type.lengthMm)} m`}
              </td>
              <td className={cell}>{type.seats}</td>
              <td className={cell}>{type.needed}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 className={heading}>Each table</h2>
      <table className="w-full table-fixed border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className={cell}>Table</th>
            <th scope="col" className={cell}>Kind</th>
            <th scope="col" className={cell}>Guests</th>
            <th scope="col" className={cell}>Middle, from the left and top walls</th>
            <th scope="col" className={`${cell} w-[12%]`}>Turned</th>
          </tr>
        </thead>
        <tbody>
          {tables.map((table) => (
            <tr key={table.id} className="break-inside-avoid">
              <td className={cell}>{table.label}</td>
              <td className={cell}>{table.type.name}</td>
              <td className={cell}>
                {table.seated.total} of {table.type.seats} seats
                {table.seated.children > 0 && `, ${table.seated.children} for children`}
              </td>
              <td className={cell}>
                {mmToMetres(table.xMm)} m, {mmToMetres(table.yMm)} m
              </td>
              <td className={cell}>{table.rotationDegrees}°</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  )
}
