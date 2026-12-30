import type { IconName } from '@repo/brand'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Icon } from '../../icon-mark'
import { LinkButton, PageHead } from './console'

interface Row {
  id: string
  name: string
  detail: string
  /** In place of the list's icon. */
  mark?: ReactNode
  /** Short states, at the end of the row. */
  states?: ReactNode
}

/** A titled list of records, each opening its own page. */
export function ListPage(props: { title: string; about: string; intro: string; add: string; base: string; icon: IconName; rows: Row[] }) {
  return (
    <>
      <PageHead
        title={props.title}
        action={
          <LinkButton href={`${props.base}/new`} icon="add">
            {props.add}
          </LinkButton>
        }
      >
        {props.about}
      </PageHead>
      {props.rows.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-control px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-tint text-primary-text">
            <Icon name={props.icon} className="size-6" />
          </span>
          <p className="max-w-md">{props.intro}</p>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          {props.rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`${props.base}/${row.id}`}
                className="group flex items-center gap-4 p-4 transition-colors hover:bg-tint focus-visible:-outline-offset-2 sm:px-6"
              >
                {row.mark ?? (
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-tint text-primary-text">
                    <Icon name={props.icon} />
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-2">
                  <span className="min-w-0">
                    <span className="block font-semibold break-words group-hover:underline">{row.name}</span>
                    <span className="block text-sm text-muted">{row.detail}</span>
                  </span>
                  {row.states && <span className="flex flex-wrap gap-2">{row.states}</span>}
                </span>
                <Icon name="next" className="size-4.5 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
