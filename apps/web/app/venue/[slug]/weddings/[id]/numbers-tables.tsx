import type { FinalNumbers, PeopleCount } from '@repo/core'
import type { ReactNode } from 'react'

const cell = 'border-b border-line px-2 py-2 tabular-nums print:py-1'

function Row({ name, count, strong }: { name: ReactNode; count: PeopleCount; strong?: boolean }) {
  return (
    <tr className={strong ? 'break-inside-avoid font-semibold' : 'break-inside-avoid'}>
      <th scope="row" className={`${cell} text-left font-[inherit] [overflow-wrap:anywhere]`}>
        {name}
      </th>
      <td className={`${cell} text-right`}>{count.adults}</td>
      <td className={`${cell} text-right`}>{count.children}</td>
      <td className={`${cell} text-right`}>{count.total}</td>
    </tr>
  )
}

function CountTable({ title, children }: { title: string; children: ReactNode }) {
  return (
    <table className="w-full border-collapse print:mb-4">
      <thead className="text-sm">
        <tr>
          <th scope="col" className={`${cell} w-full text-left text-base [overflow-wrap:anywhere]`}>
            {title}
          </th>
          <th scope="col" className={`${cell} text-right`}>Adults</th>
          <th scope="col" className={`${cell} text-right`}>Children</th>
          <th scope="col" className={`${cell} text-right`}>Total</th>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}

/** Totals per dish and course, and dietary counts. */
export function NumbersTables({ numbers }: { numbers: FinalNumbers }) {
  const { coming, ceremony, hasParts, courses, needs, allergies } = numbers
  return (
    <div className="flex flex-col gap-4 print:block">
      <CountTable title="Guests">
        {hasParts && <Row name="At the ceremony" count={ceremony} />}
        <Row name={hasParts ? 'At the reception' : 'Coming'} count={coming} strong />
      </CountTable>
      {courses.map((course) => (
        <CountTable key={course.id} title={course.name}>
          {course.dishes.map((dish) => (
            <Row key={dish.id} name={dish.name} count={dish} />
          ))}
          {course.missing > 0 && (
            <Row
              name="No choice yet"
              count={{
                adults: coming.adults - course.chosen.adults,
                children: coming.children - course.chosen.children,
                total: course.missing,
              }}
            />
          )}
          <Row name={`Total for ${course.name}`} count={coming} strong />
        </CountTable>
      ))}
      <CountTable title="Dietary needs">
        {needs.map(({ label, ...count }) => (
          <Row key={label} name={label} count={count} />
        ))}
        <Row name="Guests with allergies" count={allergies} />
      </CountTable>
    </div>
  )
}
