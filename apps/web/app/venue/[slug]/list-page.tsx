import Link from 'next/link'

interface Row {
  id: string
  name: string
  detail: string
}

/** A titled list of records, each opening its own page. */
export function ListPage(props: { title: string; intro: string; add: string; base: string; rows: Row[] }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{props.title}</h1>
        <Link href={`${props.base}/new`} className="rounded-lg bg-primary px-4 py-3 font-medium text-on-primary">
          {props.add}
        </Link>
      </div>
      {props.rows.length === 0 ? (
        <p>{props.intro}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {props.rows.map((row) => (
            <li key={row.id}>
              <Link href={`${props.base}/${row.id}`} className="block rounded-lg bg-surface p-4">
                <span className="font-medium underline">{row.name}</span>
                <span className="block text-sm text-muted">{row.detail}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
