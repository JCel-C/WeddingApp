import type { IconName } from '@repo/brand'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Icon } from '../../icon-mark'

/** The top of every console page: where you are, what it is for, and its main action. */
export function PageHead(props: {
  title: string
  /** The page this one belongs to. */
  back?: { href: string; label: string }
  action?: ReactNode
  /** One or two sentences under the title. */
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      {props.back && (
        <Link
          href={props.back.href}
          className="-ml-1.5 inline-flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-muted hover:text-text"
        >
          <Icon name="back" className="size-4" />
          {props.back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 max-w-2xl flex-col gap-1.5">
          <h1 className="text-2xl break-words sm:text-3xl">{props.title}</h1>
          {props.children && <div className="text-muted">{props.children}</div>}
        </div>
        {props.action}
      </div>
    </div>
  )
}

/** Looks like a button, and goes to a page. */
export function LinkButton({
  href,
  icon,
  quiet = false,
  children,
}: {
  href: string
  icon?: IconName
  quiet?: boolean
  children: ReactNode
}) {
  const look = quiet
    ? 'min-h-11 border border-control bg-surface px-4 text-sm hover:border-primary hover:bg-tint'
    : 'min-h-12 bg-primary px-5 text-on-primary shadow-card hover:opacity-90'
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-2 self-start rounded-xl py-2 font-semibold transition ${look}`}
    >
      {icon && <Icon name={icon} className="size-4.5" />}
      {children}
    </Link>
  )
}

/** One part of a page, with its own title. */
export function Panel(props: { title: string; icon?: IconName; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {props.icon && (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-primary-text">
              <Icon name={props.icon} />
            </span>
          )}
          <h2 className="min-w-0 text-lg font-semibold break-words">{props.title}</h2>
        </div>
        {props.action}
      </div>
      {props.children}
    </section>
  )
}

/** A short state, such as "Paid in full". The words always say it, never only the colour. */
export function Pill({ tone = 'plain', children }: { tone?: 'plain' | 'strong' | 'alarm'; children: ReactNode }) {
  const look = {
    plain: 'bg-tint text-text',
    strong: 'bg-primary text-on-primary',
    alarm: 'border border-error text-error',
  }[tone]
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${look}`}>
      {children}
    </span>
  )
}

/** Numbers beside each other, each with its name. */
export function Figures({ rows }: { rows: { label: string; value: ReactNode; alarm?: boolean }[] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-3">
      {rows.map(({ label, value, alarm }) => (
        <div key={label} className="flex flex-col-reverse justify-end rounded-xl bg-background px-4 py-3">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className={`text-xl font-semibold tabular-nums ${alarm ? 'text-error' : ''}`}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The day as on a calendar. The full date is always in words beside it. */
export function DayMark({ date }: { date: string }) {
  const day = new Date(`${date}T00:00:00Z`)
  return (
    <span
      aria-hidden
      className="flex size-13 shrink-0 flex-col items-center justify-center rounded-xl bg-tint text-primary-text"
    >
      <span className="text-lg leading-none font-semibold">{day.getUTCDate()}</span>
      <span className="mt-1 text-xs leading-none uppercase">
        {day.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}
      </span>
    </span>
  )
}
